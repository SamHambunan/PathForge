<?php

namespace Tests\Feature;

use App\Enums\Track;
use App\Models\Lesson;
use App\Models\QuickCheckAttempt;
use App\Models\Roadmap;
use App\Models\User;
use App\Services\Gemini\FakeGeminiClient;
use App\Services\Gemini\GeminiClient;
use Database\Seeders\DemoLearnerSeeder;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\TestWith;
use RuntimeException;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->app->instance(GeminiClient::class, new FakeGeminiClient);
        Http::preventStrayRequests();
    }

    public function test_dashboard_requires_a_valid_bearer_token(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
        $this->withToken('invalid')->getJson('/api/dashboard')->assertUnauthorized();
    }

    public function test_empty_dashboard_has_zero_progress(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/dashboard')->assertOk()->assertExactJson([
            'progress' => ['completed' => 0, 'total' => 0, 'percentage' => 0],
            'roadmaps' => [],
            'recent_quick_checks' => [],
            'weak_topics' => [],
            'passed_lessons_count' => 0,
        ]);
    }

    public function test_completion_is_weighted_by_lesson_count_across_owned_roadmaps(): void
    {
        $learner = User::factory()->create();
        $first = $this->roadmap($learner, 'Web foundations');
        $second = $this->roadmap($learner, 'Databases');
        $empty = $this->roadmap($learner, 'Empty Roadmap');
        $this->lesson($first, 'HTTP', true);
        $this->lesson($second, 'Tables', true);
        $this->lesson($second, 'Joins');
        $this->lesson($second, 'Indexes');
        $this->lesson($second, 'Transactions');
        $this->lesson($this->roadmap(User::factory()->create(), 'Private'), 'Private Lesson', true);
        Sanctum::actingAs($learner);

        $this->getJson('/api/dashboard')->assertOk()
            ->assertJsonPath('progress', ['completed' => 2, 'total' => 5, 'percentage' => 40])
            ->assertJsonCount(3, 'roadmaps')
            ->assertJsonPath('roadmaps.0.id', $empty->id)
            ->assertJsonPath('roadmaps.0.lessons_count', 0)
            ->assertJsonPath('roadmaps.1.id', $second->id)
            ->assertJsonPath('roadmaps.1.completed_lessons_count', 1)
            ->assertJsonPath('roadmaps.1.lessons_count', 4)
            ->assertJsonPath('roadmaps.2.id', $first->id)
            ->assertJsonPath('roadmaps.2.completed_lessons_count', 1)
            ->assertJsonPath('roadmaps.2.lessons_count', 1)
            ->assertJsonPath('passed_lessons_count', 0);
    }

    public function test_recent_attempts_and_weak_topics_use_owned_lessons_and_latest_retakes(): void
    {
        $this->freezeSecond();
        $learner = User::factory()->create();
        $other = User::factory()->create();
        $roadmap = $this->roadmap($learner, 'Backend');
        $cleared = $this->lesson($roadmap, 'HTTP');
        $relapsed = $this->lesson($roadmap, 'Caching', true);
        $olderWeak = $this->lesson($this->roadmap($learner, 'Databases'), 'Joins');
        $foreign = $this->lesson($this->roadmap($other, 'Private'), 'Private Lesson');

        $this->attempt($learner, $olderWeak, 0);
        $this->attempt($learner, $cleared, 69);
        $this->attempt($learner, $relapsed, 100);
        $retakes = collect(range(1, 10))->map(fn () => $this->attempt($learner, $cleared, 70));
        $latest = $this->attempt($learner, $relapsed, 69);
        $this->attempt($other, $foreign, 50);
        $this->attempt($other, $cleared, 0);
        $this->attempt($learner, $foreign, 0);
        Sanctum::actingAs($learner);

        $response = $this->getJson('/api/dashboard')->assertOk()
            ->assertJsonCount(10, 'recent_quick_checks')
            ->assertJsonPath('recent_quick_checks.0.id', $latest->id)
            ->assertJsonPath('recent_quick_checks.0.lesson.title', 'Caching')
            ->assertJsonPath('recent_quick_checks.0.roadmap.id', $roadmap->id)
            ->assertJsonPath('recent_quick_checks.0.roadmap.title', 'Backend')
            ->assertJsonMissingPath('recent_quick_checks.0.answers')
            ->assertJsonMissingPath('recent_quick_checks.0.results')
            ->assertJsonCount(2, 'weak_topics')
            ->assertJsonPath('weak_topics.0.lesson.id', $relapsed->id)
            ->assertJsonPath('weak_topics.0.score_percent', 69)
            ->assertJsonPath('weak_topics.1.lesson.id', $olderWeak->id)
            ->assertJsonPath('passed_lessons_count', 1);

        $this->assertSame(
            [$latest->id, ...$retakes->reverse()->take(9)->pluck('id')->all()],
            array_column($response->json('recent_quick_checks'), 'id'),
        );
    }

    public function test_dashboard_preflight_allows_the_configured_frontend_origin(): void
    {
        config(['cors.allowed_origins' => ['https://pathforge.vercel.app', 'http://localhost:3000']]);
        $headers = [
            'Access-Control-Request-Method' => 'GET',
            'Access-Control-Request-Headers' => 'authorization,accept',
        ];

        $this->options('/api/dashboard', [], $headers + ['Origin' => 'https://pathforge.vercel.app'])
            ->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'https://pathforge.vercel.app');
        $this->options('/api/dashboard', [], $headers + ['Origin' => 'https://other.example'])
            ->assertHeaderMissing('Access-Control-Allow-Origin');
    }

    #[TestWith(['limit 10', 1])]
    #[TestWith(['"score_percent" < ?', 2])]
    public function test_dashboard_omits_attempts_whose_lesson_disappears_during_loading(
        string $attemptQuery,
        int $recentCount,
    ): void {
        $learner = User::factory()->create();
        $roadmap = $this->roadmap($learner, 'Backend');
        $remaining = $this->lesson($roadmap, 'Remaining Lesson');
        $deleted = $this->lesson($roadmap, 'Deleted Lesson');
        $this->attempt($learner, $remaining, 50);
        $this->attempt($learner, $deleted, 25);
        Sanctum::actingAs($learner);

        // Delete after the attempt query has read the row, before Eloquent loads its metadata.
        $interleaved = false;
        DB::listen(function (QueryExecuted $query) use ($deleted, $attemptQuery, &$interleaved): void {
            if (! $interleaved && str_contains($query->sql, 'from "quick_check_attempts"')
                && str_contains($query->sql, $attemptQuery)) {
                $interleaved = true;
                $deleted->delete();
            }
        });

        $this->getJson('/api/dashboard')->assertOk()
            ->assertJsonCount($recentCount, 'recent_quick_checks')
            ->assertJsonCount(1, 'weak_topics')
            ->assertJsonPath('weak_topics.0.lesson.id', $remaining->id);
        $this->assertTrue($interleaved);
    }

    public function test_demo_seeding_is_opt_in_and_safe_to_repeat(): void
    {
        $this->assertDatabaseMissing('users', ['email' => 'demo@pathforge.example']);
        $this->seed(DemoLearnerSeeder::class);
        $this->seed(DemoLearnerSeeder::class);
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('roadmaps', 1);
        $this->assertDatabaseCount('quick_check_attempts', 2);

        $token = $this->postJson('/api/auth/login', [
            'email' => 'demo@pathforge.example',
            'password' => 'PathforgeDemo2026!',
        ])->assertOk()->json('token');

        $this->withToken($token)->getJson('/api/dashboard')->assertOk()
            ->assertJsonPath('passed_lessons_count', 1)
            ->assertJsonCount(1, 'weak_topics')
            ->assertJsonPath('weak_topics.0.score_percent', 50);
    }

    public function test_demo_seeding_reports_an_existing_email_with_a_different_password(): void
    {
        $learner = User::factory()->create(['email' => 'demo@pathforge.example']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('demo@pathforge.example already belongs to another Learner');

        try {
            $this->seed(DemoLearnerSeeder::class);
        } finally {
            $this->assertDatabaseHas('users', ['id' => $learner->id, 'password' => $learner->password]);
            $this->assertDatabaseCount('roadmaps', 0);
        }
    }

    private function roadmap(User $learner, string $title): Roadmap
    {
        return $learner->roadmaps()->create([
            'title' => $title,
            'goal_prompt' => 'Learn '.$title,
            'track' => Track::Backend,
            'summary' => '',
        ]);
    }

    private function lesson(Roadmap $roadmap, string $title, bool $completed = false): Lesson
    {
        return $roadmap->modules()->create([
            'title' => $title.' foundations',
            'description' => '',
            'order_index' => 0,
        ])->lessons()->create([
            'title' => $title,
            'summary' => '',
            'order_index' => 0,
            'is_completed' => $completed,
        ]);
    }

    private function attempt(User $learner, Lesson $lesson, int $score): QuickCheckAttempt
    {
        return $lesson->quickCheckAttempts()->create([
            'user_id' => $learner->id,
            'score_percent' => $score,
            'correct_count' => $score,
            'total_questions' => 100,
            'answers_json' => ['q1' => 0],
            'results_json' => [['id' => 'q1', 'correct_index' => 0]],
        ]);
    }
}

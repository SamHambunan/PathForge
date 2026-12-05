<?php

namespace Tests\Feature;

use App\Enums\Track;
use App\Models\Lesson;
use App\Models\User;
use App\Services\Gemini\FakeGeminiClient;
use App\Services\Gemini\GeminiClient;
use App\Services\Gemini\GeminiException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TutorMessageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
        $this->app->instance(GeminiClient::class, new FakeGeminiClient);
    }

    public function test_persists_both_turns_and_retrieves_history_in_order_until_the_lesson_is_deleted(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonFor($learner);
        Sanctum::actingAs($learner);
        $this->freezeTime();

        $url = "/api/lessons/{$lesson->id}/tutor/messages";
        $this->getJson($url)->assertOk()->assertExactJson(['messages' => []]);

        $first = $this->postJson($url, [
            'message' => 'Could you give me an analogy?',
            'role' => 'assistant',
            'lesson_id' => 0,
            'user_id' => 0,
        ])->assertCreated()
            ->assertJsonCount(2, 'messages')
            ->assertJsonPath('messages.0.role', 'user')
            ->assertJsonPath('messages.0.content', 'Could you give me an analogy?')
            ->assertJsonPath('messages.1.role', 'assistant')
            ->assertJsonStructure(['messages' => [['id', 'role', 'content', 'created_at']]])
            ->json('messages');

        $second = $this->postJson($url, ['message' => 'Can you give me another example?'])
            ->assertCreated()->json('messages');
        $this->assertNotEmpty($first[1]['content']);
        $this->assertDatabaseCount('tutor_messages', 4);
        foreach ([...$first, ...$second] as $turn) {
            $this->assertDatabaseHas('tutor_messages', [
                'id' => $turn['id'],
                'user_id' => $learner->id,
                'lesson_id' => $lesson->id,
                'role' => $turn['role'],
                'content' => $turn['content'],
            ]);
        }

        $this->getJson($url)->assertOk()->assertExactJson(['messages' => [...$first, ...$second]]);

        $lesson->delete();
        $this->assertDatabaseCount('tutor_messages', 0);
    }

    public function test_tutor_receives_lesson_context_and_only_the_latest_ten_turns_in_order(): void
    {
        $learner = User::factory()->create();
        $otherLearner = User::factory()->create();
        $lesson = $this->createLessonFor($learner);
        $otherLesson = $this->createLessonFor($learner);
        $fake = new class extends FakeGeminiClient
        {
            public array $input = [];

            public function generateTutorMessage(string $systemInstruction, array $messages): string
            {
                $this->input = [$systemInstruction, $messages];

                return 'An **atomic** change happens all at once.';
            }
        };
        $this->app->instance(GeminiClient::class, $fake);
        Sanctum::actingAs($learner);

        $turns = [];
        for ($i = 1; $i <= 12; $i++) {
            $turns[] = ['role' => $i % 2 ? 'user' : 'assistant', 'content' => "Turn {$i}"];
        }
        foreach ($turns as $turn) {
            DB::table('tutor_messages')->insert([
                ...$turn, 'user_id' => $learner->id, 'lesson_id' => $lesson->id, 'created_at' => now(),
            ]);
        }
        DB::table('tutor_messages')->insert([
            ['role' => 'user', 'content' => 'Other Lesson', 'user_id' => $learner->id, 'lesson_id' => $otherLesson->id, 'created_at' => now()],
            ['role' => 'user', 'content' => 'Other Learner', 'user_id' => $otherLearner->id, 'lesson_id' => $lesson->id, 'created_at' => now()],
        ]);

        $url = "/api/lessons/{$lesson->id}/tutor/messages";
        $this->getJson($url)->assertOk()->assertJsonCount(12, 'messages');
        $this->postJson($url, ['message' => 'What does atomic mean?'])
            ->assertCreated()
            ->assertJsonPath('messages.1.content', 'An **atomic** change happens all at once.');

        [$instruction, $messages] = $fake->input;
        foreach ([$lesson->title, $lesson->summary, 'Describe atomicity', 'A transaction groups writes.'] as $value) {
            $this->assertStringContainsString($value, $instruction);
        }
        $this->assertStringNotContainsString('End of long explanation.', $instruction);
        $this->assertSame([
            ...array_slice($turns, -10),
            ['role' => 'user', 'content' => 'What does atomic mean?'],
        ], $messages);
    }

    public function test_upstream_failure_preserves_history_and_retry_persists_only_one_pair(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonFor($learner);
        Sanctum::actingAs($learner);

        $url = "/api/lessons/{$lesson->id}/tutor/messages";
        $original = $this->postJson($url, ['message' => 'First question'])->assertCreated()->json();
        $input = ['message' => 'Follow-up question'];
        $fake = new class extends FakeGeminiClient
        {
            public function generateTutorMessage(string $systemInstruction, array $messages): string
            {
                throw GeminiException::unavailable();
            }
        };
        $this->app->instance(GeminiClient::class, $fake);
        $this->postJson($url, $input)->assertServiceUnavailable()->assertJsonStructure(['message']);

        $fake = new class extends FakeGeminiClient
        {
            public function generateTutorMessage(string $systemInstruction, array $messages): string
            {
                return " \n ";
            }
        };
        $this->app->instance(GeminiClient::class, $fake);
        $this->postJson($url, $input)->assertStatus(502)->assertJsonStructure(['message']);
        $this->getJson($url)->assertOk()->assertExactJson($original);
        $this->assertDatabaseCount('tutor_messages', 2);

        $this->app->instance(GeminiClient::class, new FakeGeminiClient);
        $this->postJson($url, $input)->assertCreated()->assertJsonPath('messages.0.content', $input['message']);
        $this->assertDatabaseCount('tutor_messages', 4);
    }

    public function test_authentication_ownership_route_binding_and_message_validation_precede_generation(): void
    {
        $owner = User::factory()->create();
        $lesson = $this->createLessonFor($owner);
        $url = "/api/lessons/{$lesson->id}/tutor/messages";

        $fake = new class extends FakeGeminiClient
        {
            public function generateTutorMessage(string $systemInstruction, array $messages): string
            {
                throw new \LogicException('Rejected requests must never call Gemini.');
            }
        };
        $this->app->instance(GeminiClient::class, $fake);
        $this->getJson($url)->assertUnauthorized();
        $this->postJson($url, ['message' => 'Question'])->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson($url)->assertForbidden();
        $this->postJson($url, ['message' => 'Question'])->assertForbidden();
        $this->postJson($url, [])->assertForbidden();

        Sanctum::actingAs($owner);
        $this->getJson('/api/lessons/999999/tutor/messages')->assertNotFound();
        $this->postJson('/api/lessons/999999/tutor/messages', ['message' => 'Question'])->assertNotFound();
        foreach ([[], ['message' => '  '], ['message' => ['Question']], ['message' => str_repeat('x', 4001)]] as $input) {
            $this->postJson($url, $input)->assertUnprocessable()->assertJsonValidationErrors('message');
        }
        $this->assertDatabaseCount('tutor_messages', 0);
    }

    public function test_cannot_submit_a_tutor_message_until_the_lesson_has_context(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonFor($learner);
        $lesson->update(['content_json' => null]);
        Sanctum::actingAs($learner);

        $this->postJson("/api/lessons/{$lesson->id}/tutor/messages", ['message' => 'What does atomic mean?'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('lesson');
        $this->assertDatabaseCount('tutor_messages', 0);
    }

    private function createLessonFor(User $learner): Lesson
    {
        $roadmap = $learner->roadmaps()->create([
            'title' => 'Backend Engineering',
            'goal_prompt' => 'Learn reliable database writes.',
            'track' => Track::Backend,
            'summary' => 'Build resilient systems.',
        ]);
        $module = $roadmap->modules()->create([
            'title' => 'Persistence',
            'description' => 'Keep data consistent.',
            'order_index' => 0,
        ]);

        return $module->lessons()->create([
            'title' => 'Database Transactions',
            'summary' => 'Keep related changes together.',
            'order_index' => 0,
            'content_json' => [
                'objectives' => ['Describe atomicity'],
                'explanation_markdown' => 'A transaction groups writes. '.str_repeat('Example. ', 500).'End of long explanation.',
            ],
        ]);
    }
}

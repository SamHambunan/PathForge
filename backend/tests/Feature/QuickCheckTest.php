<?php

namespace Tests\Feature;

use App\Enums\Track;
use App\Models\Lesson;
use App\Models\Module;
use App\Models\QuickCheckAttempt;
use App\Models\Roadmap;
use App\Models\User;
use App\Services\Gemini\FakeGeminiClient;
use App\Services\Gemini\GeminiClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class QuickCheckTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_unauthenticated_quick_check_requests_return_401(): void
    {
        $this->postJson('/api/lessons/1/quick-check', [
            'answers' => ['q1' => 0],
        ])->assertUnauthorized();
    }

    public function test_submitting_quick_check_grades_deterministically_without_gemini_and_returns_explanations(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        // Hydrate the Lesson first and confirm answer keys remain stripped.
        $readResponse = $this->getJson('/api/lessons/'.$lesson->id)->assertOk();
        $this->assertSame(1, $fake->generateLessonCalls);
        $readResponse->assertJsonPath('lesson.is_weak_topic', false)
            ->assertJsonPath('lesson.latest_score_percent', null)
            ->assertJsonPath('lesson.latest_quick_check_attempt', null);

        foreach ($readResponse->json('lesson.content.quick_check') as $item) {
            $this->assertArrayNotHasKey('correct_index', $item);
            $this->assertArrayNotHasKey('explanation', $item);
        }

        // FakeGeminiClient quick_check answers: q1=>0, q2=>1, q3=>2, q4=>1
        $cases = [
            ['answers' => ['q1' => 0, 'q2' => 1, 'q3' => 2, 'q4' => 1], 'correct' => 4, 'score' => 100, 'passed' => true, 'weak' => false],
            ['answers' => ['q1' => 0, 'q2' => 1, 'q3' => 2, 'q4' => 0], 'correct' => 3, 'score' => 75, 'passed' => true, 'weak' => false],
            ['answers' => ['q1' => 0, 'q2' => 1, 'q3' => 0, 'q4' => 0], 'correct' => 2, 'score' => 50, 'passed' => false, 'weak' => true],
            ['answers' => ['q1' => 0, 'q2' => 0, 'q3' => 0, 'q4' => 0], 'correct' => 1, 'score' => 25, 'passed' => false, 'weak' => true],
            ['answers' => ['q1' => 3, 'q2' => 3, 'q3' => 3, 'q4' => 3], 'correct' => 0, 'score' => 0, 'passed' => false, 'weak' => true],
        ];

        foreach ($cases as $case) {
            $response = $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
                'answers' => $case['answers'],
            ])->assertCreated();

            $response->assertJsonPath('attempt.lesson_id', $lesson->id)
                ->assertJsonPath('attempt.score_percent', $case['score'])
                ->assertJsonPath('attempt.correct_count', $case['correct'])
                ->assertJsonPath('attempt.total_questions', 4)
                ->assertJsonPath('attempt.passed', $case['passed'])
                ->assertJsonPath('attempt.is_weak_topic', $case['weak'])
                ->assertJsonPath('attempt.answers', $case['answers'])
                ->assertJsonPath('lesson.is_weak_topic', $case['weak'])
                ->assertJsonPath('lesson.latest_score_percent', $case['score'])
                ->assertJsonPath('lesson.latest_quick_check_attempt.id', $response->json('attempt.id'));

            $results = $response->json('attempt.results');
            $this->assertCount(4, $results);

            $expectedCorrect = ['q1' => 0, 'q2' => 1, 'q3' => 2, 'q4' => 1];
            foreach ($results as $result) {
                $qId = $result['id'];
                $this->assertSame($case['answers'][$qId], $result['selected_index']);
                $this->assertSame($expectedCorrect[$qId], $result['correct_index']);
                $this->assertSame($case['answers'][$qId] === $expectedCorrect[$qId], $result['is_correct']);
                $this->assertNotEmpty($result['explanation']);
            }
        }

        $this->assertSame(1, $fake->generateLessonCalls);
        $this->assertDatabaseCount('quick_check_attempts', 5);

        // Verify 3-question rounding (2/3 => 67% -> WeakTopic, 1/3 => 33%).
        $threeQuestionLesson = $this->createHydratedLessonWithQuestionCount($learner, 3);
        $this->postJson('/api/lessons/'.$threeQuestionLesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 0, 'q3' => 1],
        ])->assertCreated()
            ->assertJsonPath('attempt.score_percent', 67)
            ->assertJsonPath('attempt.passed', false)
            ->assertJsonPath('attempt.is_weak_topic', true);

        $this->postJson('/api/lessons/'.$threeQuestionLesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 1],
        ])->assertCreated()
            ->assertJsonPath('attempt.score_percent', 33)
            ->assertJsonPath('attempt.passed', false)
            ->assertJsonPath('attempt.is_weak_topic', true);
    }

    public function test_auto_completion_triggers_at_exact_70_percent_boundary(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createHydratedLessonWithQuestionCount($learner, 10);

        Sanctum::actingAs($learner);

        // 6/10 = 60% -> does NOT complete Lesson.
        $sixtyAnswers = [];
        for ($i = 1; $i <= 10; $i++) {
            $sixtyAnswers["q{$i}"] = $i <= 6 ? 0 : 1;
        }

        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => $sixtyAnswers,
        ])->assertCreated()
            ->assertJsonPath('attempt.score_percent', 60)
            ->assertJsonPath('attempt.passed', false)
            ->assertJsonPath('attempt.is_weak_topic', true)
            ->assertJsonPath('lesson.is_completed', false)
            ->assertJsonPath('lesson.completed_at', null);

        $lesson->refresh();
        $this->assertFalse($lesson->is_completed);
        $this->assertNull($lesson->completed_at);

        // 7/10 = 70% -> auto-completes Lesson and clears WeakTopic.
        $seventyAnswers = [];
        for ($i = 1; $i <= 10; $i++) {
            $seventyAnswers["q{$i}"] = $i <= 7 ? 0 : 1;
        }

        $passingResponse = $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => $seventyAnswers,
        ])->assertCreated();

        $passingResponse->assertJsonPath('attempt.score_percent', 70)
            ->assertJsonPath('attempt.passed', true)
            ->assertJsonPath('attempt.is_weak_topic', false)
            ->assertJsonPath('lesson.is_completed', true)
            ->assertJsonPath('lesson.is_weak_topic', false);

        $firstCompletedAt = $passingResponse->json('lesson.completed_at');
        $this->assertNotNull($firstCompletedAt);

        $lesson->refresh();
        $this->assertTrue($lesson->is_completed);
        $this->assertNotNull($lesson->completed_at);

        // Subsequent passing retake preserves the original completed_at timestamp.
        $this->travel(5)->minutes();
        $eightyAnswers = [];
        for ($i = 1; $i <= 10; $i++) {
            $eightyAnswers["q{$i}"] = $i <= 8 ? 0 : 1;
        }

        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => $eightyAnswers,
        ])->assertCreated()
            ->assertJsonPath('attempt.score_percent', 80)
            ->assertJsonPath('lesson.is_completed', true)
            ->assertJsonPath('lesson.completed_at', $firstCompletedAt);
    }

    public function test_weak_topic_surfaces_below_70_and_clears_after_passing_retake(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);
        $roadmapId = $lesson->module->roadmap_id;

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $this->getJson('/api/lessons/'.$lesson->id)->assertOk();

        // 1st attempt: 50% (2/4) -> WeakTopic surfaces across Lesson, Roadmap, and WeakTopics endpoint.
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 0, 'q4' => 0],
        ])->assertCreated()
            ->assertJsonPath('attempt.score_percent', 50)
            ->assertJsonPath('attempt.is_weak_topic', true)
            ->assertJsonPath('lesson.is_weak_topic', true);

        $this->getJson('/api/lessons/'.$lesson->id)
            ->assertOk()
            ->assertJsonPath('lesson.is_weak_topic', true)
            ->assertJsonPath('lesson.latest_score_percent', 50)
            ->assertJsonPath('lesson.latest_quick_check_attempt.score_percent', 50);

        $this->getJson('/api/roadmaps/'.$roadmapId)
            ->assertOk()
            ->assertJsonPath('roadmap.modules.0.lessons.0.is_weak_topic', true)
            ->assertJsonPath('roadmap.modules.0.lessons.0.latest_score_percent', 50);

        $weakTopics = QuickCheckAttempt::activeWeakTopicsFor($learner);
        $this->assertCount(1, $weakTopics);
        $this->assertSame($lesson->id, $weakTopics->first()->lesson_id);
        $this->assertSame(50, $weakTopics->first()->score_percent);

        // 2nd attempt: 25% (1/4) -> WeakTopics remains deduplicated to 1 entry with latest score (25).
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 0, 'q3' => 0, 'q4' => 0],
        ])->assertCreated()
            ->assertJsonPath('attempt.score_percent', 25);

        $weakTopics = QuickCheckAttempt::activeWeakTopicsFor($learner);
        $this->assertCount(1, $weakTopics);
        $this->assertSame(25, $weakTopics->first()->score_percent);

        // 3rd attempt: 75% (3/4) -> clears WeakTopic and auto-completes Lesson.
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 2, 'q4' => 0],
        ])->assertCreated()
            ->assertJsonPath('attempt.score_percent', 75)
            ->assertJsonPath('attempt.passed', true)
            ->assertJsonPath('attempt.is_weak_topic', false)
            ->assertJsonPath('lesson.is_completed', true)
            ->assertJsonPath('lesson.is_weak_topic', false);

        $this->getJson('/api/lessons/'.$lesson->id)
            ->assertOk()
            ->assertJsonPath('lesson.is_weak_topic', false)
            ->assertJsonPath('lesson.latest_score_percent', 75)
            ->assertJsonPath('lesson.latest_quick_check_attempt.score_percent', 75);

        $this->getJson('/api/roadmaps/'.$roadmapId)
            ->assertOk()
            ->assertJsonPath('roadmap.modules.0.lessons.0.is_weak_topic', false)
            ->assertJsonPath('roadmap.modules.0.lessons.0.latest_score_percent', 75)
            ->assertJsonPath('roadmap.modules.0.lessons.0.is_completed', true);

        $this->assertCount(0, QuickCheckAttempt::activeWeakTopicsFor($learner));
        $this->assertDatabaseCount('quick_check_attempts', 3);

        // 4th attempt: later failing retake (50%) re-surfaces WeakTopic without clearing is_completed.
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 0, 'q4' => 0],
        ])->assertCreated()
            ->assertJsonPath('attempt.is_weak_topic', true)
            ->assertJsonPath('lesson.is_weak_topic', true)
            ->assertJsonPath('lesson.is_completed', true);

        $weakTopics = QuickCheckAttempt::activeWeakTopicsFor($learner);
        $this->assertCount(1, $weakTopics);
        $this->assertSame(50, $weakTopics->first()->score_percent);
    }

    public function test_submission_against_unhydrated_lesson_returns_422_without_calling_gemini(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['lesson']);

        $this->assertSame(0, $fake->generateLessonCalls);
        $this->assertDatabaseCount('quick_check_attempts', 0);

        $lesson->refresh();
        $this->assertNull($lesson->content_json);
        $this->assertFalse($lesson->is_completed);
    }

    public function test_validation_rejects_missing_extra_non_integer_and_out_of_range_answers(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);
        $this->getJson('/api/lessons/'.$lesson->id)->assertOk();

        // Missing answers wrapper
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['answers']);

        // Missing required question id (q4 omitted)
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 2],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['answers.q4']);

        // Extra unknown question id
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 2, 'q4' => 1, 'q99' => 0],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['answers.q99']);

        // Out-of-range option indices
        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => -1, 'q2' => 1, 'q3' => 2, 'q4' => 1],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['answers.q1']);

        $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 4, 'q3' => 2, 'q4' => 1],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['answers.q2']);

        // Non-integer types (string, bool, null, float)
        foreach (['0', true, null, 1.5] as $badValue) {
            $this->postJson('/api/lessons/'.$lesson->id.'/quick-check', [
                'answers' => ['q1' => $badValue, 'q2' => 1, 'q3' => 2, 'q4' => 1],
            ])->assertUnprocessable()
                ->assertJsonValidationErrors(['answers.q1']);
        }

        $this->assertDatabaseCount('quick_check_attempts', 0);
    }

    public function test_cross_learner_isolation_for_quick_check_and_weak_topics(): void
    {
        $learnerA = User::factory()->create();
        $learnerB = User::factory()->create();
        $hydratedLessonA = $this->createLessonStubFor($learnerA);
        $unhydratedLessonA = Lesson::create([
            'module_id' => $hydratedLessonA->module_id,
            'title' => 'Unhydrated Private Lesson',
            'summary' => 'Not hydrated yet.',
            'order_index' => 1,
        ]);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learnerA);
        $this->getJson('/api/lessons/'.$hydratedLessonA->id)->assertOk();
        $this->postJson('/api/lessons/'.$hydratedLessonA->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 0, 'q4' => 0],
        ])->assertCreated();

        Sanctum::actingAs($learnerB);

        // Valid and empty payloads against another Learner's Lesson must both return 403.
        $this->postJson('/api/lessons/'.$hydratedLessonA->id.'/quick-check', [
            'answers' => ['q1' => 0, 'q2' => 1, 'q3' => 2, 'q4' => 1],
        ])->assertForbidden();

        $this->postJson('/api/lessons/'.$hydratedLessonA->id.'/quick-check', [])
            ->assertForbidden();

        // Ownership must be checked before unhydrated-lesson validation.
        $this->postJson('/api/lessons/'.$unhydratedLessonA->id.'/quick-check', [
            'answers' => ['q1' => 0],
        ])->assertForbidden();

        $this->postJson('/api/lessons/999999/quick-check', [
            'answers' => ['q1' => 0],
        ])->assertNotFound();

        $this->assertCount(0, QuickCheckAttempt::activeWeakTopicsFor($learnerB));

        $this->assertDatabaseCount('quick_check_attempts', 1);
        $hydratedLessonA->refresh();
        $this->assertFalse($hydratedLessonA->is_completed);
    }

    private function createLessonStubFor(User $learner): Lesson
    {
        $roadmap = Roadmap::create([
            'user_id' => $learner->id,
            'title' => 'Resilient Backend Engineering',
            'goal_prompt' => 'Build resilient backend APIs with clear contracts and tests',
            'track' => Track::Backend,
            'summary' => 'A structured curriculum for backend engineering.',
        ]);

        $module = Module::create([
            'roadmap_id' => $roadmap->id,
            'title' => 'Core Contracts & Boundaries',
            'description' => 'Separate validation, domain logic, and persistence.',
            'order_index' => 0,
        ]);

        return Lesson::create([
            'module_id' => $module->id,
            'title' => 'Idempotent Request Handling',
            'summary' => 'Design safe retries and atomic database updates.',
            'order_index' => 0,
            'estimated_minutes' => 10,
            'content_json' => null,
            'is_completed' => false,
            'completed_at' => null,
            'generated_at' => null,
        ]);
    }

    private function createHydratedLessonWithQuestionCount(User $learner, int $questionCount): Lesson
    {
        $lesson = $this->createLessonStubFor($learner);

        $questions = [];
        for ($i = 1; $i <= $questionCount; $i++) {
            $questions[] = [
                'id' => "q{$i}",
                'question' => "Question {$i}",
                'options' => ['Option A', 'Option B', 'Option C', 'Option D'],
                'correct_index' => 0,
                'explanation' => "Option A is correct for question {$i}.",
            ];
        }

        $lesson->content_json = [
            'objectives' => ['Understand boundary checks', 'Verify deterministic grading'],
            'explanation_markdown' => "## Core Concepts\n\nDeterministic checks always produce the same output for the same inputs.",
            'mermaid_diagram' => "flowchart TD\nA[Start] --> B[End]",
            'annotated_code' => [
                'language' => 'javascript',
                'code' => "function ok() {\n  return true;\n}",
                'annotations' => [
                    ['line' => '1-3', 'note' => 'Simple deterministic function.'],
                ],
            ],
            'common_pitfalls' => [
                ['title' => 'Pitfall 1', 'explanation' => 'Avoid mutable shared state.'],
                ['title' => 'Pitfall 2', 'explanation' => 'Always validate at boundaries.'],
            ],
            'playground_exercise' => [
                'prompt' => 'Write a helper.',
                'language' => 'javascript',
                'starter_code' => "function solve() {}\n",
            ],
            'quick_check' => $questions,
        ];
        $lesson->generated_at = now();
        $lesson->save();

        return $lesson;
    }
}

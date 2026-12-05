<?php

namespace Tests\Feature;

use App\Enums\PlaygroundLanguage;
use App\Enums\Track;
use App\Models\Lesson;
use App\Models\Module;
use App\Models\PlaygroundSubmission;
use App\Models\Roadmap;
use App\Models\User;
use App\Services\Gemini\CodeReviewDraft;
use App\Services\Gemini\CodeReviewInput;
use App\Services\Gemini\FakeGeminiClient;
use App\Services\Gemini\GeminiClient;
use App\Services\Gemini\GeminiException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlaygroundTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_unauthenticated_playground_requests_return_401_json(): void
    {
        $this->getJson('/api/playground/submissions')->assertUnauthorized();
        $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log(1);',
        ])->assertUnauthorized();
    }

    public function test_learner_can_submit_javascript_code_linked_to_lesson_and_persist_structured_review(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $code = "function processOnce(key, store) {\n  if (store.has(key)) return store.get(key);\n  const value = { ok: true };\n  store.set(key, value);\n  return value;\n}";

        $response = $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => $code,
            'lesson_id' => $lesson->id,
            'execution_output' => '{"ok":true}',
            'execution_error' => null,
        ]);

        $response->assertCreated()
            ->assertJsonPath('submission.lesson_id', $lesson->id)
            ->assertJsonPath('submission.lesson.id', $lesson->id)
            ->assertJsonPath('submission.lesson.title', $lesson->title)
            ->assertJsonPath('submission.language', 'javascript')
            ->assertJsonPath('submission.language_label', 'JavaScript')
            ->assertJsonPath('submission.code', $code)
            ->assertJsonPath('submission.execution_output', '{"ok":true}')
            ->assertJsonPath('submission.execution_error', null)
            ->assertJsonStructure([
                'submission' => [
                    'id',
                    'lesson_id',
                    'lesson' => ['id', 'title'],
                    'language',
                    'language_label',
                    'code',
                    'execution_output',
                    'execution_error',
                    'created_at',
                    'review' => [
                        'overall_score',
                        'summary',
                        'correctness' => ['score', 'feedback'],
                        'readability' => ['score', 'feedback'],
                        'maintainability' => ['score', 'feedback'],
                        'bugs' => [
                            '*' => ['severity', 'line_hint', 'description', 'fix_suggestion'],
                        ],
                        'next_steps',
                    ],
                ],
            ]);

        $this->assertSame(1, $fake->reviewCodeCalls);

        $submission = PlaygroundSubmission::query()->findOrFail($response->json('submission.id'));
        $this->assertSame($learner->id, $submission->user_id);
        $this->assertSame($lesson->id, $submission->lesson_id);
        $this->assertSame(PlaygroundLanguage::JavaScript, $submission->language);
        $this->assertIsArray($submission->review_json);
        $this->assertSame(
            $response->json('submission.review.overall_score'),
            $submission->review_json['overall_score'],
        );
    }

    public function test_learner_can_submit_standalone_python_code_with_execution_error(): void
    {
        $learner = User::factory()->create();

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $code = "def divide(a, b):\n    return a / b\n\nprint(divide(10, 0))";
        $error = "Traceback (most recent call last):\nZeroDivisionError: division by zero";

        $response = $this->postJson('/api/playground/review', [
            'language' => 'python',
            'code' => $code,
            'lesson_id' => null,
            'execution_output' => null,
            'execution_error' => $error,
        ]);

        $response->assertCreated()
            ->assertJsonPath('submission.lesson_id', null)
            ->assertJsonPath('submission.lesson', null)
            ->assertJsonPath('submission.language', 'python')
            ->assertJsonPath('submission.language_label', 'Python')
            ->assertJsonPath('submission.execution_output', null)
            ->assertJsonPath('submission.execution_error', $error);

        $this->assertSame(1, $fake->reviewCodeCalls);
        $this->assertNotEmpty($response->json('submission.review.bugs'));
        $this->assertLessThan(80, $response->json('submission.review.overall_score'));
    }

    public function test_deleting_lesson_nullifies_lesson_id_on_existing_playground_submissions(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $created = $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log("ok");',
            'lesson_id' => $lesson->id,
        ])->assertCreated();

        $submissionId = $created->json('submission.id');

        $lesson->delete();

        $submission = PlaygroundSubmission::query()->findOrFail($submissionId);
        $this->assertNull($submission->lesson_id);

        $this->getJson('/api/playground/submissions')
            ->assertOk()
            ->assertJsonCount(1, 'submissions')
            ->assertJsonPath('submissions.0.id', $submissionId)
            ->assertJsonPath('submissions.0.lesson_id', null)
            ->assertJsonPath('submissions.0.lesson', null);
    }

    public function test_listing_submissions_returns_newest_first_and_filters_by_lesson_id(): void
    {
        $learner = User::factory()->create();
        $lessonA = $this->createLessonFor($learner, 'Lesson A');
        $lessonB = $this->createLessonFor($learner, 'Lesson B');

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $first = $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log("first");',
            'lesson_id' => $lessonA->id,
        ])->assertCreated()->json('submission.id');

        $second = $this->postJson('/api/playground/review', [
            'language' => 'python',
            'code' => 'print("second")',
        ])->assertCreated()->json('submission.id');

        $third = $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log("third");',
            'lesson_id' => $lessonB->id,
        ])->assertCreated()->json('submission.id');

        $allResponse = $this->getJson('/api/playground/submissions')->assertOk();
        $allResponse->assertJsonCount(3, 'submissions');
        $this->assertSame(
            [$third, $second, $first],
            array_column($allResponse->json('submissions'), 'id'),
        );

        $filteredResponse = $this->getJson('/api/playground/submissions?lesson_id='.$lessonA->id)
            ->assertOk();
        $filteredResponse->assertJsonCount(1, 'submissions')
            ->assertJsonPath('submissions.0.id', $first)
            ->assertJsonPath('submissions.0.lesson_id', $lessonA->id);
    }

    public function test_validation_rejects_invalid_language_blank_code_and_invalid_lesson_filter(): void
    {
        $learner = User::factory()->create();
        Sanctum::actingAs($learner);

        $this->postJson('/api/playground/review', [
            'language' => 'rust',
            'code' => 'fn main() {}',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['language']);

        $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => '   ',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);

        $this->postJson('/api/playground/review', [
            'language' => 'python',
            'code' => 'print(1)',
            'lesson_id' => 0,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['lesson_id']);

        $this->getJson('/api/playground/submissions?lesson_id=abc')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['lesson_id']);

        $this->getJson('/api/playground/submissions?lesson_id=0')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['lesson_id']);
    }

    public function test_gemini_invalid_structure_or_unavailable_returns_502_or_503_without_persisting_submission(): void
    {
        $learner = User::factory()->create();
        Sanctum::actingAs($learner);

        $this->app->instance(GeminiClient::class, new class extends FakeGeminiClient
        {
            public function reviewCode(CodeReviewInput $input): CodeReviewDraft
            {
                return CodeReviewDraft::fromArray(['overall_score' => 999]);
            }
        });

        $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log(1);',
        ])
            ->assertStatus(502)
            ->assertJsonStructure(['message']);

        $this->assertSame(0, PlaygroundSubmission::query()->count());

        $this->app->instance(GeminiClient::class, new class extends FakeGeminiClient
        {
            public function reviewCode(CodeReviewInput $input): CodeReviewDraft
            {
                throw GeminiException::unavailable('Upstream Gemini service unavailable.');
            }
        });

        $this->postJson('/api/playground/review', [
            'language' => 'python',
            'code' => 'print(1)',
        ])
            ->assertStatus(503)
            ->assertJsonStructure(['message']);

        $this->assertSame(0, PlaygroundSubmission::query()->count());
    }

    public function test_cross_learner_authorization_isolation_across_submit_and_list(): void
    {
        $learnerA = User::factory()->create();
        $learnerB = User::factory()->create();
        $lessonA = $this->createLessonFor($learnerA);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learnerA);
        $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log("A");',
            'lesson_id' => $lessonA->id,
        ])->assertCreated();

        $callsAfterA = $fake->reviewCodeCalls;

        Sanctum::actingAs($learnerB);

        $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log("B");',
            'lesson_id' => $lessonA->id,
        ])->assertForbidden();
        $this->assertSame($callsAfterA, $fake->reviewCodeCalls);

        $this->postJson('/api/playground/review', [
            'language' => 'javascript',
            'code' => 'console.log("B");',
            'lesson_id' => 999999,
        ])->assertNotFound();
        $this->assertSame($callsAfterA, $fake->reviewCodeCalls);

        $this->getJson('/api/playground/submissions')
            ->assertOk()
            ->assertExactJson(['submissions' => []]);

        $this->getJson('/api/playground/submissions?lesson_id='.$lessonA->id)
            ->assertForbidden();

        $this->assertSame(0, PlaygroundSubmission::query()->where('user_id', $learnerB->id)->count());
    }

    private function createLessonFor(User $learner, string $lessonTitle = 'Idempotent Request Handling'): Lesson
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
            'title' => $lessonTitle,
            'summary' => 'Design safe retries and atomic database updates.',
            'order_index' => 0,
            'estimated_minutes' => 10,
            'content_json' => [
                'playground_exercise' => [
                    'prompt' => 'Write a function that processes each key once.',
                    'language' => 'javascript',
                    'starter_code' => "function processOnce(key, store) {\n  // TODO\n}\n",
                ],
            ],
            'is_completed' => false,
            'completed_at' => null,
            'generated_at' => now(),
        ]);
    }
}

<?php

namespace Tests\Feature;

use App\Enums\Track;
use App\Models\Lesson;
use App\Models\Module;
use App\Models\Roadmap;
use App\Models\User;
use App\Services\Gemini\FakeGeminiClient;
use App\Services\Gemini\GeminiClient;
use App\Services\Gemini\GeminiException;
use App\Services\Gemini\LessonContentDraft;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LessonTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_unauthenticated_lesson_requests_return_401_json(): void
    {
        $this->getJson('/api/lessons/1')->assertUnauthorized();
        $this->patchJson('/api/lessons/1/completion', ['is_completed' => true])->assertUnauthorized();
    }

    public function test_first_open_hydrates_lesson_caches_in_db_and_second_open_skips_gemini(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $firstResponse = $this->getJson('/api/lessons/'.$lesson->id);

        $firstResponse->assertOk()
            ->assertJsonPath('lesson.id', $lesson->id)
            ->assertJsonPath('lesson.module_id', $lesson->module_id)
            ->assertJsonPath('lesson.title', $lesson->title)
            ->assertJsonPath('lesson.is_hydrated', true)
            ->assertJsonPath('lesson.is_completed', false)
            ->assertJsonPath('lesson.completed_at', null)
            ->assertJsonPath('lesson.module.id', $lesson->module_id)
            ->assertJsonPath('lesson.roadmap.track', Track::Backend->value)
            ->assertJsonStructure([
                'lesson' => [
                    'id',
                    'module_id',
                    'title',
                    'summary',
                    'order_index',
                    'estimated_minutes',
                    'is_hydrated',
                    'is_completed',
                    'completed_at',
                    'generated_at',
                    'module' => ['id', 'title', 'order_index'],
                    'roadmap' => ['id', 'title', 'track', 'track_label'],
                    'content' => [
                        'objectives',
                        'explanation_markdown',
                        'mermaid_diagram',
                        'annotated_code' => [
                            'language',
                            'code',
                            'annotations' => [
                                '*' => ['line', 'note'],
                            ],
                        ],
                        'common_pitfalls' => [
                            '*' => ['title', 'explanation'],
                        ],
                        'playground_exercise' => [
                            'prompt',
                            'language',
                            'starter_code',
                        ],
                        'quick_check' => [
                            '*' => ['id', 'question', 'options'],
                        ],
                    ],
                ],
            ]);

        $this->assertSame(1, $fake->generateLessonCalls);

        $lesson->refresh();
        $this->assertNotNull($lesson->content_json);
        $this->assertNotNull($lesson->generated_at);
        $this->assertGreaterThanOrEqual(3, count($lesson->content_json['quick_check']));
        foreach ($lesson->content_json['quick_check'] as $storedQuestion) {
            $this->assertArrayHasKey('correct_index', $storedQuestion);
            $this->assertGreaterThanOrEqual(0, $storedQuestion['correct_index']);
            $this->assertLessThanOrEqual(3, $storedQuestion['correct_index']);
            $this->assertArrayHasKey('explanation', $storedQuestion);
        }

        $secondResponse = $this->getJson('/api/lessons/'.$lesson->id);

        $secondResponse->assertOk()
            ->assertJsonPath('lesson.generated_at', $firstResponse->json('lesson.generated_at'))
            ->assertJsonPath('lesson.content', $firstResponse->json('lesson.content'));

        $this->assertSame(1, $fake->generateLessonCalls);
    }

    public function test_lesson_read_response_strips_quick_check_answer_keys_and_explanations(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $readResponse = $this->getJson('/api/lessons/'.$lesson->id)->assertOk();

        $quickCheck = $readResponse->json('lesson.content.quick_check');
        $this->assertIsArray($quickCheck);
        $this->assertGreaterThanOrEqual(3, count($quickCheck));
        $this->assertLessThanOrEqual(5, count($quickCheck));

        foreach ($quickCheck as $item) {
            $this->assertArrayHasKey('id', $item);
            $this->assertArrayHasKey('question', $item);
            $this->assertArrayHasKey('options', $item);
            $this->assertCount(4, $item['options']);
            $this->assertArrayNotHasKey('correct_index', $item);
            $this->assertArrayNotHasKey('explanation', $item);
        }

        $completionResponse = $this->patchJson('/api/lessons/'.$lesson->id.'/completion', [
            'is_completed' => true,
        ])->assertOk();

        foreach ($completionResponse->json('lesson.content.quick_check') as $item) {
            $this->assertArrayNotHasKey('correct_index', $item);
            $this->assertArrayNotHasKey('explanation', $item);
        }
    }

    public function test_learner_can_manually_toggle_lesson_completion_and_validation_rejects_bad_input(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learner);

        $completeResponse = $this->patchJson('/api/lessons/'.$lesson->id.'/completion', [
            'is_completed' => true,
        ]);

        $completeResponse->assertOk()
            ->assertJsonPath('lesson.id', $lesson->id)
            ->assertJsonPath('lesson.is_completed', true)
            ->assertJsonPath('lesson.is_hydrated', false)
            ->assertJsonPath('lesson.content', null);

        $this->assertNotNull($completeResponse->json('lesson.completed_at'));
        $this->assertSame(0, $fake->generateLessonCalls);

        $lesson->refresh();
        $this->assertTrue($lesson->is_completed);
        $this->assertNotNull($lesson->completed_at);

        $uncompleteResponse = $this->patchJson('/api/lessons/'.$lesson->id.'/completion', [
            'is_completed' => false,
        ]);

        $uncompleteResponse->assertOk()
            ->assertJsonPath('lesson.is_completed', false)
            ->assertJsonPath('lesson.completed_at', null);

        $lesson->refresh();
        $this->assertFalse($lesson->is_completed);
        $this->assertNull($lesson->completed_at);

        $this->patchJson('/api/lessons/'.$lesson->id.'/completion', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['is_completed']);

        $this->patchJson('/api/lessons/'.$lesson->id.'/completion', [
            'is_completed' => 'not-a-bool',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['is_completed']);
    }

    public function test_gemini_invalid_or_unavailable_error_returns_502_or_503_without_corrupting_stub(): void
    {
        $learner = User::factory()->create();
        $lesson = $this->createLessonStubFor($learner);
        $originalTitle = $lesson->title;
        $originalSummary = $lesson->summary;

        Sanctum::actingAs($learner);

        $this->app->instance(GeminiClient::class, new class extends FakeGeminiClient
        {
            public function generateLesson(
                string $roadmapTitle,
                Track $track,
                string $moduleTitle,
                string $lessonTitle,
                string $lessonSummary,
                ?int $estimatedMinutes = null,
            ): LessonContentDraft {
                return LessonContentDraft::fromArray(['objectives' => []]);
            }
        });

        $this->getJson('/api/lessons/'.$lesson->id)
            ->assertStatus(502)
            ->assertJsonStructure(['message']);

        $lesson->refresh();
        $this->assertNull($lesson->content_json);
        $this->assertNull($lesson->generated_at);
        $this->assertSame($originalTitle, $lesson->title);
        $this->assertSame($originalSummary, $lesson->summary);
        $this->assertFalse($lesson->is_completed);

        $this->app->instance(GeminiClient::class, new class extends FakeGeminiClient
        {
            public function generateLesson(
                string $roadmapTitle,
                Track $track,
                string $moduleTitle,
                string $lessonTitle,
                string $lessonSummary,
                ?int $estimatedMinutes = null,
            ): LessonContentDraft {
                throw GeminiException::unavailable('Upstream Gemini service unavailable.');
            }
        });

        $this->getJson('/api/lessons/'.$lesson->id)
            ->assertStatus(503)
            ->assertJsonStructure(['message']);

        $lesson->refresh();
        $this->assertNull($lesson->content_json);
        $this->assertNull($lesson->generated_at);
        $this->assertSame($originalTitle, $lesson->title);
        $this->assertSame($originalSummary, $lesson->summary);
        $this->assertFalse($lesson->is_completed);
    }

    public function test_cross_learner_isolation_enforced_across_all_lesson_endpoints(): void
    {
        $learnerA = User::factory()->create();
        $learnerB = User::factory()->create();
        $lessonA = $this->createLessonStubFor($learnerA);

        $fake = new FakeGeminiClient;
        $this->app->instance(GeminiClient::class, $fake);

        Sanctum::actingAs($learnerB);

        $this->getJson('/api/lessons/'.$lessonA->id)->assertForbidden();
        $this->assertSame(0, $fake->generateLessonCalls);

        $this->patchJson('/api/lessons/'.$lessonA->id.'/completion', [
            'is_completed' => true,
        ])->assertForbidden();

        $lessonA->refresh();
        $this->assertNull($lessonA->content_json);
        $this->assertFalse($lessonA->is_completed);
        $this->assertNull($lessonA->completed_at);

        $this->getJson('/api/lessons/999999')->assertNotFound();
        $this->patchJson('/api/lessons/999999/completion', [
            'is_completed' => true,
        ])->assertNotFound();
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
}

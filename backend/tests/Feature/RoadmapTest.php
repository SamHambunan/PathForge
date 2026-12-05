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
use App\Services\Gemini\RoadmapDraft;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoadmapTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_unauthenticated_requests_return_401_json(): void
    {
        $this->getJson('/api/roadmaps')->assertUnauthorized();
        $this->postJson('/api/roadmaps/generate', ['goal_prompt' => 'Learn backend engineering'])->assertUnauthorized();
        $this->getJson('/api/roadmaps/1')->assertUnauthorized();
    }

    public function test_learner_can_generate_roadmap_with_explicit_track(): void
    {
        $learner = User::factory()->create();
        Sanctum::actingAs($learner);

        $response = $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Master PostgreSQL indexing, query plans, and transactions',
            'track' => 'databases',
        ]);

        $response->assertCreated()
            ->assertJsonPath('roadmap.track', 'databases')
            ->assertJsonPath('roadmap.track_label', 'Databases')
            ->assertJsonPath('roadmap.goal_prompt', 'Master PostgreSQL indexing, query plans, and transactions')
            ->assertJsonStructure([
                'roadmap' => [
                    'id',
                    'title',
                    'goal_prompt',
                    'track',
                    'track_label',
                    'summary',
                    'modules_count',
                    'lessons_count',
                    'completed_lessons_count',
                    'created_at',
                    'updated_at',
                    'modules' => [
                        '*' => [
                            'id',
                            'roadmap_id',
                            'title',
                            'description',
                            'order_index',
                            'lessons' => [
                                '*' => [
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
                                ],
                            ],
                        ],
                    ],
                ],
            ]);

        $roadmapId = $response->json('roadmap.id');
        $roadmap = Roadmap::with('modules.lessons')->findOrFail($roadmapId);

        $this->assertSame($learner->id, $roadmap->user_id);
        $this->assertSame(Track::Databases, $roadmap->track);
        $this->assertGreaterThanOrEqual(3, $roadmap->modules->count());

        foreach ($roadmap->modules as $moduleIndex => $module) {
            $this->assertSame($moduleIndex, $module->order_index);
            $this->assertGreaterThanOrEqual(2, $module->lessons->count());

            foreach ($module->lessons as $lessonIndex => $lesson) {
                $this->assertSame($lessonIndex, $lesson->order_index);
                $this->assertNull($lesson->content_json);
                $this->assertFalse($lesson->is_completed);
                $this->assertNull($lesson->completed_at);
                $this->assertNull($lesson->generated_at);
            }
        }
    }

    public function test_omitting_track_infers_canonical_track_and_invalid_input_returns_422(): void
    {
        $learner = User::factory()->create();
        Sanctum::actingAs($learner);

        $inferredResponse = $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Learn PostgreSQL indexing and SQL query optimization',
        ]);

        $inferredResponse->assertCreated()
            ->assertJsonPath('roadmap.track', 'databases');

        $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Learn systems programming',
            'track' => 'not_a_real_track',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['track']);

        $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'hi',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['goal_prompt']);

        $this->assertDatabaseCount('roadmaps', 1);
    }

    public function test_learner_can_list_only_their_own_roadmaps_newest_first(): void
    {
        $learnerA = User::factory()->create();
        $learnerB = User::factory()->create();

        $first = Roadmap::create([
            'user_id' => $learnerA->id,
            'title' => 'First Roadmap',
            'goal_prompt' => 'First goal prompt',
            'track' => Track::Backend,
            'summary' => 'First summary',
        ]);
        $firstModule = Module::create([
            'roadmap_id' => $first->id,
            'title' => 'Module 1',
            'description' => 'Desc 1',
            'order_index' => 0,
        ]);
        Lesson::create([
            'module_id' => $firstModule->id,
            'title' => 'Lesson 1',
            'summary' => 'Summary 1',
            'order_index' => 0,
            'estimated_minutes' => 10,
            'is_completed' => true,
            'completed_at' => now(),
        ]);

        $second = Roadmap::create([
            'user_id' => $learnerA->id,
            'title' => 'Second Roadmap',
            'goal_prompt' => 'Second goal prompt',
            'track' => Track::DevopsCloud,
            'summary' => 'Second summary',
        ]);

        Roadmap::create([
            'user_id' => $learnerB->id,
            'title' => 'Other Learner Roadmap',
            'goal_prompt' => 'Other goal prompt',
            'track' => Track::Cybersecurity,
            'summary' => 'Other summary',
        ]);

        Sanctum::actingAs($learnerA);

        $response = $this->getJson('/api/roadmaps');

        $response->assertOk()
            ->assertJsonCount(2, 'roadmaps')
            ->assertJsonPath('roadmaps.0.id', $second->id)
            ->assertJsonPath('roadmaps.0.modules_count', 0)
            ->assertJsonPath('roadmaps.0.lessons_count', 0)
            ->assertJsonPath('roadmaps.0.completed_lessons_count', 0)
            ->assertJsonPath('roadmaps.1.id', $first->id)
            ->assertJsonPath('roadmaps.1.modules_count', 1)
            ->assertJsonPath('roadmaps.1.lessons_count', 1)
            ->assertJsonPath('roadmaps.1.completed_lessons_count', 1);
    }

    public function test_learner_can_view_own_roadmap_detail_and_is_isolated_from_others(): void
    {
        $learnerA = User::factory()->create();
        $learnerB = User::factory()->create();

        Sanctum::actingAs($learnerA);
        $generated = $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Learn automated testing and QA pipelines',
            'track' => 'software_testing_qa',
        ])->assertCreated();

        $roadmapId = $generated->json('roadmap.id');

        $this->getJson('/api/roadmaps/'.$roadmapId)
            ->assertOk()
            ->assertJsonPath('roadmap.id', $roadmapId)
            ->assertJsonPath('roadmap.track', 'software_testing_qa')
            ->assertJsonStructure([
                'roadmap' => [
                    'modules' => [
                        '*' => ['lessons'],
                    ],
                ],
            ]);

        Sanctum::actingAs($learnerB);

        $this->getJson('/api/roadmaps/'.$roadmapId)->assertForbidden();
        $this->getJson('/api/roadmaps/999999')->assertNotFound();
    }

    public function test_malformed_or_unavailable_gemini_response_rolls_back_without_partial_writes(): void
    {
        $learner = User::factory()->create();
        Sanctum::actingAs($learner);

        $this->app->instance(GeminiClient::class, new class extends FakeGeminiClient {
            public function generateRoadmap(string $goalPrompt, ?Track $preferredTrack = null): RoadmapDraft
            {
                return RoadmapDraft::fromArray([
                    'title' => 'Invalid Payload',
                    'track' => 'invalid_track',
                    'summary' => 'Missing modules',
                    'modules' => [],
                ]);
            }
        });

        $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Learn backend architecture patterns',
        ])->assertStatus(502)
            ->assertJsonStructure(['message']);

        $this->assertDatabaseCount('roadmaps', 0);
        $this->assertDatabaseCount('modules', 0);
        $this->assertDatabaseCount('lessons', 0);

        $this->app->instance(GeminiClient::class, new class extends FakeGeminiClient {
            public function generateRoadmap(string $goalPrompt, ?Track $preferredTrack = null): RoadmapDraft
            {
                throw GeminiException::unavailable('Upstream Gemini service unavailable.');
            }
        });

        $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Learn backend architecture patterns',
        ])->assertStatus(503)
            ->assertJsonStructure(['message']);

        $this->assertDatabaseCount('roadmaps', 0);
        $this->assertDatabaseCount('modules', 0);
        $this->assertDatabaseCount('lessons', 0);
    }

    public function test_deleting_roadmap_cascades_and_db_enforces_canonical_track(): void
    {
        $learner = User::factory()->create();
        Sanctum::actingAs($learner);

        $response = $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Master modern React and Next.js frontend engineering',
            'track' => 'web_development',
        ])->assertCreated();

        $roadmap = Roadmap::findOrFail($response->json('roadmap.id'));
        $this->assertGreaterThan(0, Module::count());
        $this->assertGreaterThan(0, Lesson::count());

        $roadmap->delete();

        $this->assertDatabaseCount('roadmaps', 0);
        $this->assertDatabaseCount('modules', 0);
        $this->assertDatabaseCount('lessons', 0);

        $this->expectException(QueryException::class);

        DB::table('roadmaps')->insert([
            'user_id' => $learner->id,
            'title' => 'Bad Track',
            'goal_prompt' => 'Attempt invalid enum value',
            'track' => 'not_canonical',
            'summary' => 'Should fail check constraint',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}

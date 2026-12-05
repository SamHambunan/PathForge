<?php

namespace Tests\Feature;

use App\Enums\Track;
use App\Models\Lesson;
use App\Models\Module;
use App\Models\Roadmap;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoadmapManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_unauthenticated_requests_to_roadmap_management_endpoints_return_401(): void
    {
        $this->patchJson('/api/roadmaps/1', ['title' => 'Updated'])->assertUnauthorized();
        $this->deleteJson('/api/roadmaps/1')->assertUnauthorized();

        $this->postJson('/api/roadmaps/1/modules', ['title' => 'Module'])->assertUnauthorized();
        $this->patchJson('/api/modules/1', ['title' => 'Updated'])->assertUnauthorized();
        $this->deleteJson('/api/modules/1')->assertUnauthorized();
        $this->postJson('/api/modules/1/reorder', ['direction' => 'up'])->assertUnauthorized();

        $this->postJson('/api/modules/1/lessons', ['title' => 'Lesson'])->assertUnauthorized();
        $this->patchJson('/api/lessons/1', ['title' => 'Updated'])->assertUnauthorized();
        $this->deleteJson('/api/lessons/1')->assertUnauthorized();
        $this->postJson('/api/lessons/1/reorder', ['direction' => 'down'])->assertUnauthorized();
    }

    public function test_learner_can_update_roadmap_title_and_track_and_invalid_input_returns_422(): void
    {
        $learner = User::factory()->create();
        $roadmap = Roadmap::create([
            'user_id' => $learner->id,
            'title' => 'Original Title',
            'goal_prompt' => 'Learn backend APIs',
            'track' => Track::Backend,
            'summary' => 'Backend summary',
        ]);

        Sanctum::actingAs($learner);

        $this->patchJson('/api/roadmaps/'.$roadmap->id, [
            'title' => '  Renamed Backend Path  ',
        ])->assertOk()
            ->assertJsonPath('roadmap.title', 'Renamed Backend Path')
            ->assertJsonPath('roadmap.track', 'backend')
            ->assertJsonPath('roadmap.track_label', 'Backend');

        $this->patchJson('/api/roadmaps/'.$roadmap->id, [
            'track' => 'databases',
        ])->assertOk()
            ->assertJsonPath('roadmap.title', 'Renamed Backend Path')
            ->assertJsonPath('roadmap.track', 'databases')
            ->assertJsonPath('roadmap.track_label', 'Databases');

        $this->patchJson('/api/roadmaps/'.$roadmap->id, [
            'title' => 'SQL & Storage Internals',
            'track' => 'software_architecture',
        ])->assertOk()
            ->assertJsonPath('roadmap.title', 'SQL & Storage Internals')
            ->assertJsonPath('roadmap.track', 'software_architecture')
            ->assertJsonPath('roadmap.track_label', 'Software Architecture');

        $this->assertDatabaseHas('roadmaps', [
            'id' => $roadmap->id,
            'title' => 'SQL & Storage Internals',
            'track' => 'software_architecture',
        ]);

        $this->patchJson('/api/roadmaps/'.$roadmap->id, [
            'title' => '   ',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['title']);

        $this->patchJson('/api/roadmaps/'.$roadmap->id, [
            'track' => 'invalid_track',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['track']);
    }

    public function test_learner_can_delete_roadmap_with_cascading_removal_and_multi_roadmap_listing(): void
    {
        $learner = User::factory()->create();
        Sanctum::actingAs($learner);

        $firstResponse = $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Master PostgreSQL indexing and query plans',
            'track' => 'databases',
        ])->assertCreated();

        $secondResponse = $this->postJson('/api/roadmaps/generate', [
            'goal_prompt' => 'Build clean TypeScript React interfaces',
            'track' => 'web_development',
        ])->assertCreated();

        $firstId = $firstResponse->json('roadmap.id');
        $secondId = $secondResponse->json('roadmap.id');

        $firstLessonIds = Lesson::whereHas('module', fn ($q) => $q->where('roadmap_id', $firstId))
            ->pluck('id')
            ->all();
        $this->assertNotEmpty($firstLessonIds);

        $this->getJson('/api/roadmaps')
            ->assertOk()
            ->assertJsonCount(2, 'roadmaps');

        $this->deleteJson('/api/roadmaps/'.$firstId)
            ->assertNoContent();

        $this->assertDatabaseMissing('roadmaps', ['id' => $firstId]);
        $this->assertDatabaseMissing('modules', ['roadmap_id' => $firstId]);
        $this->assertSame(0, Lesson::whereIn('id', $firstLessonIds)->count());
        $this->assertDatabaseHas('roadmaps', ['id' => $secondId]);
        $this->assertGreaterThan(0, Module::where('roadmap_id', $secondId)->count());
        $this->assertGreaterThan(0, Lesson::whereHas('module', fn ($q) => $q->where('roadmap_id', $secondId))->count());

        $this->getJson('/api/roadmaps')
            ->assertOk()
            ->assertJsonCount(1, 'roadmaps')
            ->assertJsonPath('roadmaps.0.id', $secondId);
    }

    public function test_learner_can_create_rename_and_delete_modules_with_consistent_order_index(): void
    {
        $learner = User::factory()->create();
        $roadmap = Roadmap::create([
            'user_id' => $learner->id,
            'title' => 'Modular Roadmap',
            'goal_prompt' => 'Learn modular design',
            'track' => Track::SoftwareArchitecture,
            'summary' => 'Summary',
        ]);

        Sanctum::actingAs($learner);

        $m0 = $this->postJson('/api/roadmaps/'.$roadmap->id.'/modules', [
            'title' => 'Foundations',
        ])->assertCreated()
            ->assertJsonPath('module.order_index', 0)
            ->assertJsonPath('module.description', '')
            ->assertJsonPath('module.lessons', [])
            ->json('module.id');

        $m1 = $this->postJson('/api/roadmaps/'.$roadmap->id.'/modules', [
            'title' => 'Core Patterns',
            'description' => 'Boundary and cohesion patterns',
        ])->assertCreated()
            ->assertJsonPath('module.order_index', 1)
            ->json('module.id');

        $m2 = $this->postJson('/api/roadmaps/'.$roadmap->id.'/modules', [
            'title' => 'Applied Scaling',
        ])->assertCreated()
            ->assertJsonPath('module.order_index', 2)
            ->json('module.id');

        Lesson::create([
            'module_id' => $m1,
            'title' => 'Lesson inside deleted module',
            'summary' => 'Should cascade',
            'order_index' => 0,
        ]);

        $this->patchJson('/api/modules/'.$m1, [
            'title' => '  Updated Core Patterns  ',
            'description' => 'Refined description',
        ])->assertOk()
            ->assertJsonPath('module.title', 'Updated Core Patterns')
            ->assertJsonPath('module.description', 'Refined description');

        $this->patchJson('/api/modules/'.$m1, [
            'title' => '   ',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['title']);

        $this->deleteJson('/api/modules/'.$m1)
            ->assertNoContent();

        $this->assertDatabaseMissing('modules', ['id' => $m1]);
        $this->assertDatabaseCount('lessons', 0);
        $this->assertDatabaseHas('modules', ['id' => $m0, 'order_index' => 0]);
        $this->assertDatabaseHas('modules', ['id' => $m2, 'order_index' => 1]);
    }

    public function test_learner_can_reorder_modules_up_and_down_with_boundary_checks(): void
    {
        $learner = User::factory()->create();
        $roadmap = Roadmap::create([
            'user_id' => $learner->id,
            'title' => 'Reorder Modules',
            'goal_prompt' => 'Test module reordering',
            'track' => Track::Backend,
            'summary' => 'Summary',
        ]);

        $m0 = Module::create(['roadmap_id' => $roadmap->id, 'title' => 'M0', 'description' => '', 'order_index' => 0]);
        $m1 = Module::create(['roadmap_id' => $roadmap->id, 'title' => 'M1', 'description' => '', 'order_index' => 1]);
        $m2 = Module::create(['roadmap_id' => $roadmap->id, 'title' => 'M2', 'description' => '', 'order_index' => 2]);

        Sanctum::actingAs($learner);

        $this->postJson('/api/modules/'.$m0->id.'/reorder', ['direction' => 'up'])
            ->assertOk()
            ->assertJsonPath('modules.0.id', $m0->id)
            ->assertJsonPath('modules.1.id', $m1->id)
            ->assertJsonPath('modules.2.id', $m2->id);

        $this->postJson('/api/modules/'.$m2->id.'/reorder', ['direction' => 'down'])
            ->assertOk()
            ->assertJsonPath('modules.0.id', $m0->id)
            ->assertJsonPath('modules.1.id', $m1->id)
            ->assertJsonPath('modules.2.id', $m2->id);

        $this->postJson('/api/modules/'.$m1->id.'/reorder', ['direction' => 'up'])
            ->assertOk()
            ->assertJsonPath('modules.0.id', $m1->id)
            ->assertJsonPath('modules.0.order_index', 0)
            ->assertJsonPath('modules.1.id', $m0->id)
            ->assertJsonPath('modules.1.order_index', 1)
            ->assertJsonPath('modules.2.id', $m2->id)
            ->assertJsonPath('modules.2.order_index', 2);

        $this->getJson('/api/roadmaps/'.$roadmap->id)
            ->assertOk()
            ->assertJsonPath('roadmap.modules.0.id', $m1->id)
            ->assertJsonPath('roadmap.modules.1.id', $m0->id)
            ->assertJsonPath('roadmap.modules.2.id', $m2->id);

        $this->postJson('/api/modules/'.$m1->id.'/reorder', ['direction' => 'down'])
            ->assertOk()
            ->assertJsonPath('modules.0.id', $m0->id)
            ->assertJsonPath('modules.1.id', $m1->id)
            ->assertJsonPath('modules.2.id', $m2->id);

        $this->postJson('/api/modules/'.$m1->id.'/reorder', ['direction' => 'sideways'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['direction']);
    }

    public function test_learner_can_create_edit_and_delete_lesson_stubs_with_consistent_order_index(): void
    {
        $learner = User::factory()->create();
        $roadmap = Roadmap::create([
            'user_id' => $learner->id,
            'title' => 'Lesson Editing',
            'goal_prompt' => 'Test lessons',
            'track' => Track::Databases,
            'summary' => 'Summary',
        ]);
        $moduleA = Module::create(['roadmap_id' => $roadmap->id, 'title' => 'Module A', 'description' => '', 'order_index' => 0]);
        $moduleB = Module::create(['roadmap_id' => $roadmap->id, 'title' => 'Module B', 'description' => '', 'order_index' => 1]);
        $otherLesson = Lesson::create(['module_id' => $moduleB->id, 'title' => 'Other', 'summary' => '', 'order_index' => 0]);

        Sanctum::actingAs($learner);

        $l0 = $this->postJson('/api/modules/'.$moduleA->id.'/lessons', [
            'title' => 'B-Tree Basics',
        ])->assertCreated()
            ->assertJsonPath('lesson.order_index', 0)
            ->assertJsonPath('lesson.summary', '')
            ->assertJsonPath('lesson.is_hydrated', false)
            ->assertJsonPath('lesson.is_completed', false)
            ->json('lesson.id');

        $l1 = $this->postJson('/api/modules/'.$moduleA->id.'/lessons', [
            'title' => 'Composite Indexes',
            'summary' => 'Column ordering matters',
            'estimated_minutes' => 12,
        ])->assertCreated()
            ->assertJsonPath('lesson.order_index', 1)
            ->assertJsonPath('lesson.estimated_minutes', 12)
            ->json('lesson.id');

        $l2 = $this->postJson('/api/modules/'.$moduleA->id.'/lessons', [
            'title' => 'EXPLAIN ANALYZE',
        ])->assertCreated()
            ->assertJsonPath('lesson.order_index', 2)
            ->json('lesson.id');

        $this->patchJson('/api/lessons/'.$l1, [
            'title' => '  Multi-Column Indexes  ',
            'summary' => 'Selectivity and leftmost prefix rules',
            'estimated_minutes' => 15,
        ])->assertOk()
            ->assertJsonPath('lesson.title', 'Multi-Column Indexes')
            ->assertJsonPath('lesson.summary', 'Selectivity and leftmost prefix rules')
            ->assertJsonPath('lesson.estimated_minutes', 15);

        $this->patchJson('/api/lessons/'.$l1, [
            'title' => '  ',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['title']);

        $this->patchJson('/api/lessons/'.$l1, [
            'estimated_minutes' => 0,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['estimated_minutes']);

        $this->patchJson('/api/lessons/'.$l1, [
            'estimated_minutes' => 999,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['estimated_minutes']);

        $this->deleteJson('/api/lessons/'.$l1)
            ->assertNoContent();

        $this->assertDatabaseMissing('lessons', ['id' => $l1]);
        $this->assertDatabaseHas('lessons', ['id' => $l0, 'order_index' => 0]);
        $this->assertDatabaseHas('lessons', ['id' => $l2, 'order_index' => 1]);
        $this->assertDatabaseHas('lessons', ['id' => $otherLesson->id, 'order_index' => 0]);
    }

    public function test_learner_can_reorder_lessons_up_and_down_within_module_with_boundary_checks(): void
    {
        $learner = User::factory()->create();
        $roadmap = Roadmap::create([
            'user_id' => $learner->id,
            'title' => 'Reorder Lessons',
            'goal_prompt' => 'Test lesson reordering',
            'track' => Track::WebDevelopment,
            'summary' => 'Summary',
        ]);
        $moduleA = Module::create(['roadmap_id' => $roadmap->id, 'title' => 'Module A', 'description' => '', 'order_index' => 0]);
        $moduleB = Module::create(['roadmap_id' => $roadmap->id, 'title' => 'Module B', 'description' => '', 'order_index' => 1]);

        $l0 = Lesson::create(['module_id' => $moduleA->id, 'title' => 'L0', 'summary' => '', 'order_index' => 0]);
        $l1 = Lesson::create(['module_id' => $moduleA->id, 'title' => 'L1', 'summary' => '', 'order_index' => 1]);
        $l2 = Lesson::create(['module_id' => $moduleA->id, 'title' => 'L2', 'summary' => '', 'order_index' => 2]);
        $other = Lesson::create(['module_id' => $moduleB->id, 'title' => 'Other', 'summary' => '', 'order_index' => 0]);

        Sanctum::actingAs($learner);

        $this->postJson('/api/lessons/'.$l0->id.'/reorder', ['direction' => 'up'])
            ->assertOk()
            ->assertJsonPath('lessons.0.id', $l0->id)
            ->assertJsonPath('lessons.1.id', $l1->id)
            ->assertJsonPath('lessons.2.id', $l2->id);

        $this->postJson('/api/lessons/'.$l2->id.'/reorder', ['direction' => 'down'])
            ->assertOk()
            ->assertJsonPath('lessons.0.id', $l0->id)
            ->assertJsonPath('lessons.1.id', $l1->id)
            ->assertJsonPath('lessons.2.id', $l2->id);

        $this->postJson('/api/lessons/'.$l2->id.'/reorder', ['direction' => 'up'])
            ->assertOk()
            ->assertJsonPath('lessons.0.id', $l0->id)
            ->assertJsonPath('lessons.1.id', $l2->id)
            ->assertJsonPath('lessons.2.id', $l1->id);

        $this->postJson('/api/lessons/'.$l0->id.'/reorder', ['direction' => 'down'])
            ->assertOk()
            ->assertJsonPath('lessons.0.id', $l2->id)
            ->assertJsonPath('lessons.1.id', $l0->id)
            ->assertJsonPath('lessons.2.id', $l1->id);

        $this->getJson('/api/roadmaps/'.$roadmap->id)
            ->assertOk()
            ->assertJsonPath('roadmap.modules.0.lessons.0.id', $l2->id)
            ->assertJsonPath('roadmap.modules.0.lessons.1.id', $l0->id)
            ->assertJsonPath('roadmap.modules.0.lessons.2.id', $l1->id)
            ->assertJsonPath('roadmap.modules.1.lessons.0.id', $other->id);

        $this->postJson('/api/lessons/'.$l0->id.'/reorder', ['direction' => 'left'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['direction']);
    }

    public function test_cross_learner_authorization_isolation_and_404_for_missing_resources(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();

        $roadmap = Roadmap::create([
            'user_id' => $owner->id,
            'title' => 'Private Roadmap',
            'goal_prompt' => 'Private goal',
            'track' => Track::Cybersecurity,
            'summary' => 'Private summary',
        ]);
        $module = Module::create([
            'roadmap_id' => $roadmap->id,
            'title' => 'Private Module',
            'description' => 'Secret',
            'order_index' => 0,
        ]);
        $lesson = Lesson::create([
            'module_id' => $module->id,
            'title' => 'Private Lesson',
            'summary' => 'Secret summary',
            'order_index' => 0,
        ]);

        Sanctum::actingAs($intruder);

        $this->patchJson('/api/roadmaps/'.$roadmap->id, ['title' => 'Hacked'])->assertForbidden();
        $this->deleteJson('/api/roadmaps/'.$roadmap->id)->assertForbidden();

        $this->postJson('/api/roadmaps/'.$roadmap->id.'/modules', ['title' => 'Injected'])->assertForbidden();
        $this->patchJson('/api/modules/'.$module->id, ['title' => 'Hacked'])->assertForbidden();
        $this->deleteJson('/api/modules/'.$module->id)->assertForbidden();
        $this->postJson('/api/modules/'.$module->id.'/reorder', ['direction' => 'up'])->assertForbidden();

        $this->postJson('/api/modules/'.$module->id.'/lessons', ['title' => 'Injected'])->assertForbidden();
        $this->patchJson('/api/lessons/'.$lesson->id, ['title' => 'Hacked'])->assertForbidden();
        $this->deleteJson('/api/lessons/'.$lesson->id)->assertForbidden();
        $this->postJson('/api/lessons/'.$lesson->id.'/reorder', ['direction' => 'down'])->assertForbidden();

        // Ownership must run before validation so non-owners get 403 even on invalid/empty payloads.
        $this->patchJson('/api/roadmaps/'.$roadmap->id, ['title' => ''])->assertForbidden();
        $this->postJson('/api/roadmaps/'.$roadmap->id.'/modules', [])->assertForbidden();
        $this->patchJson('/api/modules/'.$module->id, ['title' => ''])->assertForbidden();
        $this->postJson('/api/modules/'.$module->id.'/reorder', [])->assertForbidden();
        $this->postJson('/api/modules/'.$module->id.'/lessons', [])->assertForbidden();
        $this->patchJson('/api/lessons/'.$lesson->id, ['title' => ''])->assertForbidden();
        $this->postJson('/api/lessons/'.$lesson->id.'/reorder', [])->assertForbidden();

        $this->assertDatabaseHas('roadmaps', ['id' => $roadmap->id, 'title' => 'Private Roadmap']);
        $this->assertDatabaseHas('modules', ['id' => $module->id, 'title' => 'Private Module']);
        $this->assertDatabaseHas('lessons', ['id' => $lesson->id, 'title' => 'Private Lesson']);

        $this->patchJson('/api/roadmaps/999999', ['title' => 'Missing'])->assertNotFound();
        $this->deleteJson('/api/roadmaps/999999')->assertNotFound();
        $this->postJson('/api/roadmaps/999999/modules', ['title' => 'Missing'])->assertNotFound();
        $this->patchJson('/api/modules/999999', ['title' => 'Missing'])->assertNotFound();
        $this->deleteJson('/api/modules/999999')->assertNotFound();
        $this->postJson('/api/modules/999999/reorder', ['direction' => 'up'])->assertNotFound();
        $this->postJson('/api/modules/999999/lessons', ['title' => 'Missing'])->assertNotFound();
        $this->patchJson('/api/lessons/999999', ['title' => 'Missing'])->assertNotFound();
        $this->deleteJson('/api/lessons/999999')->assertNotFound();
        $this->postJson('/api/lessons/999999/reorder', ['direction' => 'down'])->assertNotFound();
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lesson\UpdateLessonCompletionRequest;
use App\Http\Requests\Roadmap\ReorderRequest;
use App\Http\Requests\Roadmap\StoreLessonRequest;
use App\Http\Requests\Roadmap\UpdateLessonRequest;
use App\Http\Resources\LessonResource;
use App\Http\Resources\LessonStubResource;
use App\Models\Lesson;
use App\Models\Module;
use App\Services\LessonHydrator;
use App\Services\RoadmapEditor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class LessonController extends Controller
{
    public function show(Lesson $lesson, LessonHydrator $hydrator): JsonResponse
    {
        Gate::authorize('view', $lesson);

        $hydrated = $hydrator->hydrateIfNeeded($lesson);

        return response()->json([
            'lesson' => new LessonResource($hydrated),
        ]);
    }

    public function updateCompletion(UpdateLessonCompletionRequest $request, Lesson $lesson): JsonResponse
    {
        Gate::authorize('update', $lesson);

        $isCompleted = $request->boolean('is_completed');

        $lesson->is_completed = $isCompleted;
        $lesson->completed_at = $isCompleted ? ($lesson->completed_at ?? now()) : null;
        $lesson->save();

        $lesson->load('module.roadmap');

        return response()->json([
            'lesson' => new LessonResource($lesson),
        ]);
    }

    public function store(StoreLessonRequest $request, Module $module, RoadmapEditor $editor): JsonResponse
    {
        $lesson = $editor->createLesson(
            module: $module,
            title: $request->validated('title'),
            summary: $request->validated('summary'),
            estimatedMinutes: $request->validated('estimated_minutes'),
        );

        return response()->json([
            'lesson' => new LessonStubResource($lesson),
        ], 201);
    }

    public function update(UpdateLessonRequest $request, Lesson $lesson): JsonResponse
    {
        $validated = $request->validated();

        if (array_key_exists('title', $validated)) {
            $lesson->title = $validated['title'];
        }

        if (array_key_exists('summary', $validated)) {
            $lesson->summary = $validated['summary'] ?? '';
        }

        if (array_key_exists('estimated_minutes', $validated)) {
            $lesson->estimated_minutes = $validated['estimated_minutes'];
        }

        if ($lesson->isDirty()) {
            $lesson->save();
        }

        return response()->json([
            'lesson' => new LessonStubResource($lesson),
        ]);
    }

    public function destroy(Lesson $lesson, RoadmapEditor $editor): Response
    {
        Gate::authorize('update', $lesson->module->roadmap);

        $editor->deleteLesson($lesson);

        return response()->noContent();
    }

    public function reorder(ReorderRequest $request, Lesson $lesson, RoadmapEditor $editor): JsonResponse
    {
        $lessons = $editor->reorderLesson(
            lesson: $lesson,
            direction: $request->validated('direction'),
        );

        return response()->json([
            'lessons' => LessonStubResource::collection($lessons),
        ]);
    }
}

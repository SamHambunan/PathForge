<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lesson\UpdateLessonCompletionRequest;
use App\Http\Resources\LessonResource;
use App\Models\Lesson;
use App\Services\LessonHydrator;
use Illuminate\Http\JsonResponse;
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
}

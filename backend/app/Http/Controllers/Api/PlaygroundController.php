<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Playground\ListPlaygroundSubmissionsRequest;
use App\Http\Requests\Playground\SubmitPlaygroundReviewRequest;
use App\Http\Resources\PlaygroundSubmissionResource;
use App\Models\Lesson;
use App\Services\PlaygroundReviewer;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class PlaygroundController extends Controller
{
    public function index(ListPlaygroundSubmissionsRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $lessonId = isset($validated['lesson_id']) ? (int) $validated['lesson_id'] : null;

        if ($lessonId !== null) {
            $lesson = Lesson::query()->with('module.roadmap')->find($lessonId);

            if ($lesson !== null) {
                Gate::authorize('view', $lesson);
            }
        }

        $submissions = $request->user()
            ->playgroundSubmissions()
            ->with('lesson:id,title')
            ->when($lessonId !== null, fn ($query) => $query->where('lesson_id', $lessonId))
            ->latest('id')
            ->limit(50)
            ->get();

        return response()->json([
            'submissions' => PlaygroundSubmissionResource::collection($submissions),
        ]);
    }

    public function review(SubmitPlaygroundReviewRequest $request, PlaygroundReviewer $reviewer): JsonResponse
    {
        $validated = $request->validated();
        $lesson = null;

        if (isset($validated['lesson_id'])) {
            $lesson = Lesson::query()->with('module.roadmap')->findOrFail((int) $validated['lesson_id']);
            Gate::authorize('view', $lesson);
        }

        $submission = $reviewer->reviewAndStore(
            learner: $request->user(),
            language: $request->language(),
            code: $validated['code'],
            lesson: $lesson,
            executionOutput: $validated['execution_output'] ?? null,
            executionError: $validated['execution_error'] ?? null,
        );

        return response()->json([
            'submission' => new PlaygroundSubmissionResource($submission),
        ], 201);
    }
}

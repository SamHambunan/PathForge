<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lesson\SubmitQuickCheckRequest;
use App\Http\Resources\LessonResource;
use App\Http\Resources\QuickCheckAttemptResource;
use App\Models\Lesson;
use App\Services\QuickCheckGrader;
use Illuminate\Http\JsonResponse;

class QuickCheckController extends Controller
{
    public function store(SubmitQuickCheckRequest $request, Lesson $lesson, QuickCheckGrader $grader): JsonResponse
    {
        $attempt = $grader->gradeAndRecord(
            learner: $request->user(),
            lesson: $lesson,
            submittedAnswers: $request->validated('answers'),
        );

        $lesson->load(['module.roadmap', 'latestQuickCheckAttempt']);

        return response()->json([
            'attempt' => new QuickCheckAttemptResource($attempt),
            'lesson' => new LessonResource($lesson),
        ], 201);
    }
}

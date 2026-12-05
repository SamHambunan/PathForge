<?php

namespace App\Services;

use App\Enums\PlaygroundLanguage;
use App\Models\Lesson;
use App\Models\PlaygroundSubmission;
use App\Models\User;
use App\Services\Gemini\CodeReviewInput;
use App\Services\Gemini\GeminiClient;

class PlaygroundReviewer
{
    public function __construct(
        private readonly GeminiClient $gemini,
    ) {}

    public function reviewAndStore(
        User $learner,
        PlaygroundLanguage $language,
        string $code,
        ?Lesson $lesson = null,
        ?string $executionOutput = null,
        ?string $executionError = null,
    ): PlaygroundSubmission {
        $exercisePrompt = is_array($lesson?->content_json)
            ? ($lesson->content_json['playground_exercise']['prompt'] ?? null)
            : null;

        // Invoke Gemini before persisting so failed/invalid AI calls never store orphaned submissions.
        $review = $this->gemini->reviewCode(new CodeReviewInput(
            language: $language,
            code: $code,
            executionOutput: $executionOutput,
            executionError: $executionError,
            lessonTitle: $lesson?->title,
            exercisePrompt: is_string($exercisePrompt) ? $exercisePrompt : null,
        ));

        $submission = PlaygroundSubmission::create([
            'user_id' => $learner->id,
            'lesson_id' => $lesson?->id,
            'language' => $language,
            'code' => $code,
            'execution_output' => $executionOutput,
            'execution_error' => $executionError,
            'review_json' => $review->toArray(),
        ]);

        return $submission->load('lesson:id,title');
    }
}

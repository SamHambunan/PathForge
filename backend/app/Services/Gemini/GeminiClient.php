<?php

namespace App\Services\Gemini;

use App\Enums\Track;

interface GeminiClient
{
    /**
     * Generate a structured Roadmap outline from a Learner's goal prompt.
     */
    public function generateRoadmap(string $goalPrompt, ?Track $preferredTrack = null): RoadmapDraft;

    /**
     * Generate structured 5-15 minute Lesson content for an unhydrated Lesson stub.
     */
    public function generateLesson(
        string $roadmapTitle,
        Track $track,
        string $moduleTitle,
        string $lessonTitle,
        string $lessonSummary,
        ?int $estimatedMinutes = null,
    ): LessonContentDraft;

    /**
     * Generate a structured CodeReview for a Learner's JavaScript or Python Playground submission.
     */
    public function reviewCode(CodeReviewInput $input): CodeReviewDraft;

    /**
     * @param  list<array{role: 'user'|'assistant', content: string}>  $messages
     */
    public function generateTutorMessage(string $systemInstruction, array $messages): string;
}

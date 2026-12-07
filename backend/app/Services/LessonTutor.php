<?php

namespace App\Services;

use App\Models\Lesson;
use App\Models\TutorMessage;
use App\Models\User;
use App\Services\Gemini\GeminiClient;
use App\Services\Gemini\GeminiException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class LessonTutor
{
    public function __construct(private readonly GeminiClient $gemini) {}

    /**
     * @return list<TutorMessage>
     */
    public function exchangeMessages(User $learner, Lesson $lesson, string $question): array
    {
        $history = $learner->tutorMessages()
            ->where('lesson_id', $lesson->id)
            ->latest('created_at')
            ->latest('id')
            ->limit(10)
            ->get(['role', 'content'])
            ->reverse()
            ->values()
            ->toArray();

        $objectives = implode("\n", $lesson->content_json['objectives'] ?? []);
        $explanation = Str::limit($lesson->content_json['explanation_markdown'] ?? '', 3000);
        $instruction = <<<PROMPT
You are Pathforge's AI Personal Tutor. Answer the learner's question using this Lesson as context.
Use concise Markdown, practical examples, and simpler analogies when helpful.

Lesson title: {$lesson->title}
Lesson summary: {$lesson->summary}
Objectives:
{$objectives}
Explanation excerpt:
{$explanation}
PROMPT;

        $tutorContent = trim($this->gemini->generateTutorMessage($instruction, [
            ...$history,
            ['role' => 'user', 'content' => $question],
        ]));

        if ($tutorContent === '') {
            throw GeminiException::invalidResponse();
        }

        return DB::transaction(function () use ($learner, $lesson, $question, $tutorContent): array {
            // Serialize writes for this Lesson so simultaneous exchanges stay paired in history.
            Lesson::query()->withoutEagerLoads()->lockForUpdate()->findOrFail($lesson->id);

            return $learner->tutorMessages()->createMany([
                ['lesson_id' => $lesson->id, 'role' => 'user', 'content' => $question],
                ['lesson_id' => $lesson->id, 'role' => 'assistant', 'content' => $tutorContent],
            ])->all();
        });
    }
}

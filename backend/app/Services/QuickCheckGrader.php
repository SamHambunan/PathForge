<?php

namespace App\Services;

use App\Models\Lesson;
use App\Models\QuickCheckAttempt;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class QuickCheckGrader
{
    /**
     * Deterministically grade a Learner's submitted QuickCheck answers and record the attempt.
     *
     * @param  array<string, int>  $submittedAnswers
     */
    public function gradeAndRecord(User $learner, Lesson $lesson, array $submittedAnswers): QuickCheckAttempt
    {
        $questions = $lesson->quickCheckQuestions();
        $totalQuestions = count($questions);
        $correctCount = 0;
        $normalizedAnswers = [];
        $results = [];

        foreach ($questions as $question) {
            $questionId = (string) $question['id'];
            $selectedIndex = (int) $submittedAnswers[$questionId];
            $correctIndex = (int) $question['correct_index'];
            $isCorrect = $selectedIndex === $correctIndex;

            if ($isCorrect) {
                $correctCount++;
            }

            $normalizedAnswers[$questionId] = $selectedIndex;
            $results[] = [
                'id' => $questionId,
                'selected_index' => $selectedIndex,
                'correct_index' => $correctIndex,
                'is_correct' => $isCorrect,
                'explanation' => (string) ($question['explanation'] ?? ''),
            ];
        }

        $scorePercent = $totalQuestions > 0
            ? (int) round(($correctCount / $totalQuestions) * 100)
            : 0;

        return DB::transaction(function () use (
            $learner,
            $lesson,
            $normalizedAnswers,
            $results,
            $scorePercent,
            $correctCount,
            $totalQuestions,
        ): QuickCheckAttempt {
            $attempt = QuickCheckAttempt::create([
                'user_id' => $learner->id,
                'lesson_id' => $lesson->id,
                'answers_json' => $normalizedAnswers,
                'results_json' => $results,
                'score_percent' => $scorePercent,
                'correct_count' => $correctCount,
                'total_questions' => $totalQuestions,
            ]);

            if ($attempt->isPassing()) {
                $lesson->markCompleted();
            }

            return $attempt;
        });
    }
}

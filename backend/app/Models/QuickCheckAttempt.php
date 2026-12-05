<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'user_id',
    'lesson_id',
    'answers_json',
    'results_json',
    'score_percent',
    'correct_count',
    'total_questions',
])]
class QuickCheckAttempt extends Model
{
    public const int PASS_THRESHOLD = 70;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'answers_json' => 'array',
            'results_json' => 'array',
            'score_percent' => 'integer',
            'correct_count' => 'integer',
            'total_questions' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }

    public function isPassing(): bool
    {
        return $this->score_percent >= self::PASS_THRESHOLD;
    }

    public function isWeakTopic(): bool
    {
        return $this->score_percent < self::PASS_THRESHOLD;
    }

    /**
     * Return active WeakTopic attempts strictly from each Lesson's latest attempt for the Learner.
     *
     * @return Collection<int, self>
     */
    public static function activeWeakTopicsFor(User $learner): Collection
    {
        // Order and group by id rather than created_at so rapid retakes within the same second remain deterministic.
        $latestAttemptIds = self::query()
            ->selectRaw('MAX(id)')
            ->where('user_id', $learner->id)
            ->groupBy('lesson_id');

        return self::query()
            ->whereIn('id', $latestAttemptIds)
            ->where('score_percent', '<', self::PASS_THRESHOLD)
            ->with(['lesson.module.roadmap'])
            ->latest('id')
            ->get();
    }
}

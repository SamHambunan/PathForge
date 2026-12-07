<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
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

    public static function forLearner(User $learner): Builder
    {
        return self::query()
            ->where('user_id', $learner->id)
            ->whereRelation('lesson.module.roadmap', 'user_id', $learner->id);
    }

    public static function latestForLearner(User $learner): Builder
    {
        // Use submission order even when retakes share the same timestamp.
        $latestAttemptIds = self::forLearner($learner)
            ->selectRaw('MAX(id)')
            ->groupBy('lesson_id');

        return self::query()->whereIn('id', $latestAttemptIds);
    }

    /**
     * Return active WeakTopic attempts strictly from each Lesson's latest attempt for the Learner.
     *
     * @return Collection<int, self>
     */
    public static function activeWeakTopicsFor(User $learner): Collection
    {
        return self::latestForLearner($learner)
            ->where('score_percent', '<', self::PASS_THRESHOLD)
            ->with(self::dashboardRelations())
            ->latest('id')
            ->get();
    }

    public static function dashboardRelations(): array
    {
        return [
            'lesson' => fn ($query) => $query->without('latestQuickCheckAttempt')->select('id', 'module_id', 'title'),
            'lesson.module:id,roadmap_id',
            'lesson.module.roadmap:id,title',
        ];
    }
}

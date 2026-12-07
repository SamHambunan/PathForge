<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'module_id',
    'title',
    'summary',
    'order_index',
    'estimated_minutes',
    'content_json',
    'is_completed',
    'completed_at',
    'generated_at',
])]
class Lesson extends Model
{
    /**
     * @var list<string>
     */
    protected $with = ['latestQuickCheckAttempt'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'order_index' => 'integer',
            'estimated_minutes' => 'integer',
            'content_json' => 'array',
            'is_completed' => 'boolean',
            'completed_at' => 'datetime',
            'generated_at' => 'datetime',
        ];
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    public function quickCheckAttempts(): HasMany
    {
        return $this->hasMany(QuickCheckAttempt::class);
    }

    public function latestQuickCheckAttempt(): HasOne
    {
        return $this->hasOne(QuickCheckAttempt::class)->latestOfMany('id');
    }

    public function playgroundSubmissions(): HasMany
    {
        return $this->hasMany(PlaygroundSubmission::class);
    }

    public function isHydrated(): bool
    {
        return $this->content_json !== null;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function quickCheckQuestions(): array
    {
        $questions = $this->content_json['quick_check'] ?? null;

        return is_array($questions) ? array_values($questions) : [];
    }

    public function markCompleted(bool $completed = true): void
    {
        $this->is_completed = $completed;
        $this->completed_at = $completed ? ($this->completed_at ?? now()) : null;
        $this->save();
    }
}

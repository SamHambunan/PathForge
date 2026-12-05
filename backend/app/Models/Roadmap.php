<?php

namespace App\Models;

use App\Enums\Track;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;

#[Fillable(['user_id', 'title', 'goal_prompt', 'track', 'summary'])]
class Roadmap extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'track' => Track::class,
        ];
    }

    public function learner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function modules(): HasMany
    {
        return $this->hasMany(Module::class)->orderBy('order_index')->orderBy('id');
    }

    public function lessons(): HasManyThrough
    {
        return $this->hasManyThrough(Lesson::class, Module::class);
    }

    /**
     * Relation count spec shared across Roadmap listing, detail, and generation responses.
     *
     * @return array<int|string, mixed>
     */
    public static function progressCounts(): array
    {
        return [
            'modules',
            'lessons',
            'lessons as completed_lessons_count' => fn ($query) => $query->where('is_completed', true),
        ];
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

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

    public function playgroundSubmissions(): HasMany
    {
        return $this->hasMany(PlaygroundSubmission::class);
    }

    public function isHydrated(): bool
    {
        return $this->content_json !== null;
    }
}

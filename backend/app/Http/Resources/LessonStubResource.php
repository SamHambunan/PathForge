<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Lesson */
class LessonStubResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $latestAttempt = $this->relationLoaded('latestQuickCheckAttempt')
            ? $this->latestQuickCheckAttempt
            : null;

        return [
            'id' => $this->id,
            'module_id' => $this->module_id,
            'title' => $this->title,
            'summary' => $this->summary,
            'order_index' => $this->order_index,
            'estimated_minutes' => $this->estimated_minutes,
            'is_hydrated' => $this->isHydrated(),
            'is_completed' => $this->is_completed,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'generated_at' => $this->generated_at?->toIso8601String(),
            'is_weak_topic' => $latestAttempt?->isWeakTopic() ?? false,
            'latest_score_percent' => $latestAttempt?->score_percent,
        ];
    }
}

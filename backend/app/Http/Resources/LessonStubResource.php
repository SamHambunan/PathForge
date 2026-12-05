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
        return [
            'id' => $this->id,
            'module_id' => $this->module_id,
            'title' => $this->title,
            'summary' => $this->summary,
            'order_index' => $this->order_index,
            'estimated_minutes' => $this->estimated_minutes,
            'is_hydrated' => $this->generated_at !== null || $this->content_json !== null,
            'is_completed' => $this->is_completed,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'generated_at' => $this->generated_at?->toIso8601String(),
        ];
    }
}

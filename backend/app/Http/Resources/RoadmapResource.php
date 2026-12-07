<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Roadmap */
class RoadmapResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'goal_prompt' => $this->goal_prompt,
            'track' => $this->track->value,
            'track_label' => $this->track->label(),
            'summary' => $this->summary,
            'modules_count' => $this->whenCounted('modules'),
            'lessons_count' => $this->whenCounted('lessons'),
            'completed_lessons_count' => $this->whenCounted('completed_lessons_count'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'modules' => ModuleResource::collection($this->whenLoaded('modules')),
        ];
    }
}

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Module */
class ModuleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'roadmap_id' => $this->roadmap_id,
            'title' => $this->title,
            'description' => $this->description,
            'order_index' => $this->order_index,
            'lessons' => LessonStubResource::collection($this->whenLoaded('lessons')),
        ];
    }
}

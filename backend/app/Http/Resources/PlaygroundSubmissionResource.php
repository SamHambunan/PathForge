<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\PlaygroundSubmission */
class PlaygroundSubmissionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'lesson_id' => $this->lesson_id,
            'lesson' => $this->whenLoaded('lesson', fn (): ?array => $this->lesson ? [
                'id' => $this->lesson->id,
                'title' => $this->lesson->title,
            ] : null),
            'language' => $this->language->value,
            'language_label' => $this->language->label(),
            'code' => $this->code,
            'execution_output' => $this->execution_output,
            'execution_error' => $this->execution_error,
            'review' => $this->review_json,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}

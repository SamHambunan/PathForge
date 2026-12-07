<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\QuickCheckAttempt */
class QuickCheckAttemptResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'lesson_id' => $this->lesson_id,
            'score_percent' => $this->score_percent,
            'correct_count' => $this->correct_count,
            'total_questions' => $this->total_questions,
            'passed' => $this->isPassing(),
            'is_weak_topic' => $this->isWeakTopic(),
            'answers' => $this->answers_json,
            'results' => $this->results_json,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Lesson */
class LessonResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...(new LessonStubResource($this->resource))->toArray($request),
            'module' => $this->whenLoaded('module', fn (): array => [
                'id' => $this->module->id,
                'title' => $this->module->title,
                'order_index' => $this->module->order_index,
            ]),
            'roadmap' => $this->when(
                $this->relationLoaded('module') && $this->module->relationLoaded('roadmap'),
                fn (): array => [
                    'id' => $this->module->roadmap->id,
                    'title' => $this->module->roadmap->title,
                    'track' => $this->module->roadmap->track->value,
                    'track_label' => $this->module->roadmap->track->label(),
                ],
            ),
            'content' => $this->redactedContent(),
            'latest_quick_check_attempt' => $this->whenLoaded(
                'latestQuickCheckAttempt',
                fn (): ?QuickCheckAttemptResource => $this->latestQuickCheckAttempt
                    ? new QuickCheckAttemptResource($this->latestQuickCheckAttempt)
                    : null,
            ),
        ];
    }

    /**
     * Strip QuickCheck answer keys and explanations before sending Lesson content to the browser.
     *
     * @return array<string, mixed>|null
     */
    private function redactedContent(): ?array
    {
        if (! is_array($this->content_json)) {
            return null;
        }

        $content = $this->content_json;

        $content['quick_check'] = array_values(array_map(
            static fn (array $item): array => [
                'id' => $item['id'],
                'question' => $item['question'],
                'options' => $item['options'],
            ],
            $this->quickCheckQuestions(),
        ));

        return $content;
    }
}

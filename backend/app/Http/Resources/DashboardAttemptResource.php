<?php

namespace App\Http\Resources;

use App\Models\QuickCheckAttempt;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin QuickCheckAttempt */
class DashboardAttemptResource extends JsonResource
{
    /** @param Collection<int, QuickCheckAttempt> $attempts */
    public static function withMetadata(Collection $attempts): AnonymousResourceCollection
    {
        // A concurrent cascade can remove a Lesson after the attempts query.
        return self::collection($attempts
            ->filter(fn (QuickCheckAttempt $attempt) => $attempt->lesson?->module?->roadmap !== null)
            ->values());
    }

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'score_percent' => $this->score_percent,
            'passed' => $this->isPassing(),
            'created_at' => $this->created_at?->toIso8601String(),
            'lesson' => $this->lesson->only('id', 'title'),
            'roadmap' => $this->lesson->module->roadmap->only('id', 'title'),
        ];
    }
}

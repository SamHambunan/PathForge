<?php

namespace App\Services\Gemini;

final readonly class LessonStubDraft
{
    public function __construct(
        public string $title,
        public string $summary,
        public int $estimatedMinutes,
    ) {}
}

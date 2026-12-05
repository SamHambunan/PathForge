<?php

namespace App\Services\Gemini;

final readonly class ModuleDraft
{
    /**
     * @param  list<LessonStubDraft>  $lessons
     */
    public function __construct(
        public string $title,
        public string $description,
        public array $lessons,
    ) {}
}

<?php

namespace App\Services\Gemini;

use App\Enums\PlaygroundLanguage;

final readonly class CodeReviewInput
{
    public function __construct(
        public PlaygroundLanguage $language,
        public string $code,
        public ?string $executionOutput = null,
        public ?string $executionError = null,
        public ?string $lessonTitle = null,
        public ?string $exercisePrompt = null,
    ) {}
}

<?php

namespace App\Services\Gemini;

use App\Enums\Track;

interface GeminiClient
{
    /**
     * Generate a structured Roadmap outline from a Learner's goal prompt.
     */
    public function generateRoadmap(string $goalPrompt, ?Track $preferredTrack = null): RoadmapDraft;
}

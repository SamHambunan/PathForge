<?php

namespace App\Services\Gemini;

use App\Enums\Track;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

final readonly class RoadmapDraft
{
    /**
     * @param  list<ModuleDraft>  $modules
     */
    public function __construct(
        public string $title,
        public Track $track,
        public string $summary,
        public array $modules,
    ) {}

    /**
     * Validate a raw Gemini roadmap array against the schema contract and hydrate typed DTOs.
     *
     * @param  array<string, mixed>  $payload
     */
    public static function fromArray(array $payload): self
    {
        $validator = Validator::make($payload, [
            'title' => ['required', 'string', 'max:255'],
            'track' => ['required', 'string', Rule::enum(Track::class)],
            'summary' => ['required', 'string', 'max:2000'],
            'modules' => ['required', 'array', 'min:3', 'max:6'],
            'modules.*.title' => ['required', 'string', 'max:255'],
            'modules.*.description' => ['required', 'string', 'max:1000'],
            'modules.*.lessons' => ['required', 'array', 'min:2', 'max:5'],
            'modules.*.lessons.*.title' => ['required', 'string', 'max:255'],
            'modules.*.lessons.*.summary' => ['required', 'string', 'max:1000'],
            'modules.*.lessons.*.estimated_minutes' => ['required', 'integer', 'min:5', 'max:15'],
        ]);

        if ($validator->fails()) {
            throw GeminiException::invalidResponse(
                'AI service returned a roadmap with an invalid structure: '.$validator->errors()->first(),
            );
        }

        $validated = $validator->validated();

        $modules = [];
        foreach ($validated['modules'] as $moduleData) {
            $lessons = [];
            foreach ($moduleData['lessons'] as $lessonData) {
                $lessons[] = new LessonStubDraft(
                    title: $lessonData['title'],
                    summary: $lessonData['summary'],
                    estimatedMinutes: (int) $lessonData['estimated_minutes'],
                );
            }

            $modules[] = new ModuleDraft(
                title: $moduleData['title'],
                description: $moduleData['description'],
                lessons: $lessons,
            );
        }

        return new self(
            title: $validated['title'],
            track: Track::from($validated['track']),
            summary: $validated['summary'],
            modules: $modules,
        );
    }
}

<?php

namespace App\Services\Gemini;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

final readonly class LessonContentDraft
{
    /**
     * @param  array<string, mixed>  $content
     */
    public function __construct(
        private array $content,
    ) {}

    /**
     * Validate a raw Gemini lesson payload against the schema contract and normalize canonical fields.
     *
     * @param  array<string, mixed>  $payload
     */
    public static function fromArray(array $payload): self
    {
        $validator = Validator::make($payload, [
            'objectives' => ['required', 'array', 'min:2', 'max:6'],
            'objectives.*' => ['required', 'string', 'min:3', 'max:300'],
            'explanation_markdown' => ['required', 'string', 'min:20', 'max:20000'],
            'mermaid_diagram' => ['required', 'string', 'min:5', 'max:5000'],
            'annotated_code' => ['required', 'array'],
            'annotated_code.language' => ['required', 'string', 'max:50'],
            'annotated_code.code' => ['required', 'string', 'min:5', 'max:10000'],
            'annotated_code.annotations' => ['required', 'array', 'min:1', 'max:12'],
            'annotated_code.annotations.*.line' => ['required', 'string', 'max:40'],
            'annotated_code.annotations.*.note' => ['required', 'string', 'max:500'],
            'common_pitfalls' => ['required', 'array', 'min:2', 'max:6'],
            'common_pitfalls.*.title' => ['required', 'string', 'max:200'],
            'common_pitfalls.*.explanation' => ['required', 'string', 'max:1000'],
            'playground_exercise' => ['required', 'array'],
            'playground_exercise.prompt' => ['required', 'string', 'max:2000'],
            'playground_exercise.language' => ['required', 'string', Rule::in(['javascript', 'python'])],
            'playground_exercise.starter_code' => ['required', 'string', 'max:8000'],
            'quick_check' => ['required', 'array', 'min:3', 'max:5'],
            'quick_check.*.id' => ['required', 'string', 'max:64', 'distinct'],
            'quick_check.*.question' => ['required', 'string', 'max:600'],
            'quick_check.*.options' => ['required', 'array', 'size:4'],
            'quick_check.*.options.*' => ['required', 'string', 'max:400'],
            'quick_check.*.correct_index' => ['required', 'integer', 'between:0,3'],
            'quick_check.*.explanation' => ['required', 'string', 'max:1000'],
        ]);

        if ($validator->fails()) {
            throw GeminiException::invalidResponse(
                'AI service returned a lesson with an invalid structure: '.$validator->errors()->first(),
            );
        }

        $validated = $validator->validated();

        return new self([
            'objectives' => array_values($validated['objectives']),
            'explanation_markdown' => $validated['explanation_markdown'],
            'mermaid_diagram' => $validated['mermaid_diagram'],
            'annotated_code' => [
                'language' => $validated['annotated_code']['language'],
                'code' => $validated['annotated_code']['code'],
                'annotations' => array_values(array_map(
                    static fn (array $item): array => [
                        'line' => $item['line'],
                        'note' => $item['note'],
                    ],
                    $validated['annotated_code']['annotations'],
                )),
            ],
            'common_pitfalls' => array_values(array_map(
                static fn (array $item): array => [
                    'title' => $item['title'],
                    'explanation' => $item['explanation'],
                ],
                $validated['common_pitfalls'],
            )),
            'playground_exercise' => [
                'prompt' => $validated['playground_exercise']['prompt'],
                'language' => $validated['playground_exercise']['language'],
                'starter_code' => $validated['playground_exercise']['starter_code'],
            ],
            'quick_check' => array_values(array_map(
                static fn (array $item): array => [
                    'id' => $item['id'],
                    'question' => $item['question'],
                    'options' => array_values($item['options']),
                    'correct_index' => (int) $item['correct_index'],
                    'explanation' => $item['explanation'],
                ],
                $validated['quick_check'],
            )),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return $this->content;
    }
}

<?php

namespace App\Services\Gemini;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

final readonly class CodeReviewDraft
{
    /**
     * @var array<int, string>
     */
    public const BUG_SEVERITIES = ['low', 'medium', 'high', 'critical'];

    /**
     * @param  array<string, mixed>  $review
     */
    public function __construct(
        private array $review,
    ) {}

    /**
     * Validate a raw Gemini CodeReview payload against the schema contract and normalize canonical fields.
     *
     * @param  array<string, mixed>  $payload
     */
    public static function fromArray(array $payload): self
    {
        $validator = Validator::make($payload, [
            'overall_score' => ['required', 'integer', 'between:0,100'],
            'summary' => ['required', 'string', 'min:5', 'max:2000'],
            'correctness' => ['required', 'array'],
            'correctness.score' => ['required', 'integer', 'between:0,100'],
            'correctness.feedback' => ['required', 'string', 'min:3', 'max:1500'],
            'readability' => ['required', 'array'],
            'readability.score' => ['required', 'integer', 'between:0,100'],
            'readability.feedback' => ['required', 'string', 'min:3', 'max:1500'],
            'maintainability' => ['required', 'array'],
            'maintainability.score' => ['required', 'integer', 'between:0,100'],
            'maintainability.feedback' => ['required', 'string', 'min:3', 'max:1500'],
            'bugs' => ['present', 'array', 'max:20'],
            'bugs.*.severity' => ['required', 'string', Rule::in(self::BUG_SEVERITIES)],
            'bugs.*.line_hint' => ['nullable', 'string', 'max:60'],
            'bugs.*.description' => ['required', 'string', 'min:3', 'max:1000'],
            'bugs.*.fix_suggestion' => ['required', 'string', 'min:3', 'max:1000'],
            'next_steps' => ['required', 'array', 'min:1', 'max:8'],
            'next_steps.*' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        if ($validator->fails()) {
            throw GeminiException::invalidResponse(
                'AI service returned a CodeReview with an invalid structure: '.$validator->errors()->first(),
            );
        }

        $validated = $validator->validated();

        return new self([
            'overall_score' => (int) $validated['overall_score'],
            'summary' => $validated['summary'],
            'correctness' => self::normalizeDimension($validated['correctness']),
            'readability' => self::normalizeDimension($validated['readability']),
            'maintainability' => self::normalizeDimension($validated['maintainability']),
            'bugs' => array_values(array_map(
                static fn (array $bug): array => [
                    'severity' => $bug['severity'],
                    'line_hint' => (string) ($bug['line_hint'] ?? ''),
                    'description' => $bug['description'],
                    'fix_suggestion' => $bug['fix_suggestion'],
                ],
                $validated['bugs'],
            )),
            'next_steps' => array_values($validated['next_steps']),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return $this->review;
    }

    /**
     * @param  array{score: int|string, feedback: string}  $dimension
     * @return array{score: int, feedback: string}
     */
    private static function normalizeDimension(array $dimension): array
    {
        return [
            'score' => (int) $dimension['score'],
            'feedback' => $dimension['feedback'],
        ];
    }
}

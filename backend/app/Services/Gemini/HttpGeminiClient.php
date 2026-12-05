<?php

namespace App\Services\Gemini;

use App\Enums\Track;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use JsonException;

class HttpGeminiClient implements GeminiClient
{
    public function __construct(
        private readonly string $apiKey,
        private readonly string $model = 'gemini-2.5-flash',
        private readonly string $baseUrl = 'https://generativelanguage.googleapis.com/v1beta',
        private readonly int $timeout = 30,
    ) {}

    public function generateRoadmap(string $goalPrompt, ?Track $preferredTrack = null): RoadmapDraft
    {
        $trackLine = $preferredTrack
            ? "Use the canonical track `{$preferredTrack->value}` ({$preferredTrack->label()})."
            : 'Classify the roadmap under the best-fitting canonical track from: '.implode(', ', Track::values()).'.';

        $systemInstruction = <<<PROMPT
You are Pathforge, a senior software engineering curriculum architect.
Turn the learner's goal into a practical multi-phase curriculum with 3 to 6 Modules, each containing 2 to 5 bite-sized Lesson stubs (estimated_minutes between 5 and 15).
{$trackLine}
Keep titles crisp, summaries concrete, and avoid marketing fluff.
PROMPT;

        $responseSchema = [
            'type' => 'OBJECT',
            'required' => ['title', 'track', 'summary', 'modules'],
            'properties' => [
                'title' => ['type' => 'STRING'],
                'track' => ['type' => 'STRING', 'enum' => Track::values()],
                'summary' => ['type' => 'STRING'],
                'modules' => [
                    'type' => 'ARRAY',
                    'items' => [
                        'type' => 'OBJECT',
                        'required' => ['title', 'description', 'lessons'],
                        'properties' => [
                            'title' => ['type' => 'STRING'],
                            'description' => ['type' => 'STRING'],
                            'lessons' => [
                                'type' => 'ARRAY',
                                'items' => [
                                    'type' => 'OBJECT',
                                    'required' => ['title', 'summary', 'estimated_minutes'],
                                    'properties' => [
                                        'title' => ['type' => 'STRING'],
                                        'summary' => ['type' => 'STRING'],
                                        'estimated_minutes' => ['type' => 'INTEGER'],
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
            ],
        ];

        return $this->requestJson(
            systemInstruction: $systemInstruction,
            learnerPrompt: "Learner goal: {$goalPrompt}",
            responseSchema: $responseSchema,
            hydrator: static fn (array $decoded): RoadmapDraft => RoadmapDraft::fromArray($decoded),
        );
    }

    public function generateLesson(
        string $roadmapTitle,
        Track $track,
        string $moduleTitle,
        string $lessonTitle,
        string $lessonSummary,
        ?int $estimatedMinutes = null,
    ): LessonContentDraft {
        $minutes = $estimatedMinutes ?? 10;

        $systemInstruction = <<<PROMPT
You are Pathforge, a senior software engineering instructor writing a focused {$minutes}-minute bite-sized Lesson.
Return clear, accurate technical instruction without fluff:
- 2 to 6 concrete learning objectives.
- `explanation_markdown`: structured step-by-step Markdown (headings, short paragraphs, bullet lists, inline/fenced code; never raw HTML).
- `mermaid_diagram`: valid Mermaid `flowchart TD` or `sequenceDiagram` syntax (quote node labels containing parentheses or punctuation, no HTML tags).
- `annotated_code`: concise working example with line-referenced annotations (`line` as a string such as "1" or "4-6").
- `common_pitfalls`: 2 to 6 realistic engineering mistakes and why they happen.
- `playground_exercise`: hands-on coding exercise in `javascript` or `python` with runnable `starter_code`.
- `quick_check`: 3 to 5 multiple-choice questions (`id`, `question`, exactly 4 `options`, `correct_index` 0..3, and a concise `explanation`).
PROMPT;

        $responseSchema = [
            'type' => 'OBJECT',
            'required' => [
                'objectives',
                'explanation_markdown',
                'mermaid_diagram',
                'annotated_code',
                'common_pitfalls',
                'playground_exercise',
                'quick_check',
            ],
            'properties' => [
                'objectives' => [
                    'type' => 'ARRAY',
                    'items' => ['type' => 'STRING'],
                ],
                'explanation_markdown' => ['type' => 'STRING'],
                'mermaid_diagram' => ['type' => 'STRING'],
                'annotated_code' => [
                    'type' => 'OBJECT',
                    'required' => ['language', 'code', 'annotations'],
                    'properties' => [
                        'language' => ['type' => 'STRING'],
                        'code' => ['type' => 'STRING'],
                        'annotations' => [
                            'type' => 'ARRAY',
                            'items' => [
                                'type' => 'OBJECT',
                                'required' => ['line', 'note'],
                                'properties' => [
                                    'line' => ['type' => 'STRING'],
                                    'note' => ['type' => 'STRING'],
                                ],
                            ],
                        ],
                    ],
                ],
                'common_pitfalls' => [
                    'type' => 'ARRAY',
                    'items' => [
                        'type' => 'OBJECT',
                        'required' => ['title', 'explanation'],
                        'properties' => [
                            'title' => ['type' => 'STRING'],
                            'explanation' => ['type' => 'STRING'],
                        ],
                    ],
                ],
                'playground_exercise' => [
                    'type' => 'OBJECT',
                    'required' => ['prompt', 'language', 'starter_code'],
                    'properties' => [
                        'prompt' => ['type' => 'STRING'],
                        'language' => ['type' => 'STRING', 'enum' => ['javascript', 'python']],
                        'starter_code' => ['type' => 'STRING'],
                    ],
                ],
                'quick_check' => [
                    'type' => 'ARRAY',
                    'items' => [
                        'type' => 'OBJECT',
                        'required' => ['id', 'question', 'options', 'correct_index', 'explanation'],
                        'properties' => [
                            'id' => ['type' => 'STRING'],
                            'question' => ['type' => 'STRING'],
                            'options' => [
                                'type' => 'ARRAY',
                                'items' => ['type' => 'STRING'],
                            ],
                            'correct_index' => ['type' => 'INTEGER'],
                            'explanation' => ['type' => 'STRING'],
                        ],
                    ],
                ],
            ],
        ];

        $learnerPrompt = implode("\n", [
            "Roadmap: {$roadmapTitle}",
            "Track: {$track->label()} ({$track->value})",
            "Module: {$moduleTitle}",
            "Lesson Title: {$lessonTitle}",
            "Lesson Summary: {$lessonSummary}",
            "Target Duration: {$minutes} minutes",
        ]);

        return $this->requestJson(
            systemInstruction: $systemInstruction,
            learnerPrompt: $learnerPrompt,
            responseSchema: $responseSchema,
            hydrator: static fn (array $decoded): LessonContentDraft => LessonContentDraft::fromArray($decoded),
        );
    }

    public function reviewCode(CodeReviewInput $input): CodeReviewDraft
    {
        $systemInstruction = <<<'PROMPT'
You are Pathforge, a pragmatic senior software engineer conducting a structured CodeReview.
Evaluate the learner's code and browser execution output honestly and concisely:
- Score overall_score, correctness, readability, and maintainability from 0 to 100.
- List concrete bugs or edge-case risks in `bugs` (return an empty array `[]` when no bugs are found).
- Use `severity` values strictly from: `low`, `medium`, `high`, `critical`.
- Provide 1 to 5 specific, actionable `next_steps`.
PROMPT;

        $dimensionSchema = [
            'type' => 'OBJECT',
            'required' => ['score', 'feedback'],
            'properties' => [
                'score' => ['type' => 'INTEGER'],
                'feedback' => ['type' => 'STRING'],
            ],
        ];

        $responseSchema = [
            'type' => 'OBJECT',
            'required' => [
                'overall_score',
                'summary',
                'correctness',
                'readability',
                'maintainability',
                'bugs',
                'next_steps',
            ],
            'properties' => [
                'overall_score' => ['type' => 'INTEGER'],
                'summary' => ['type' => 'STRING'],
                'correctness' => $dimensionSchema,
                'readability' => $dimensionSchema,
                'maintainability' => $dimensionSchema,
                'bugs' => [
                    'type' => 'ARRAY',
                    'items' => [
                        'type' => 'OBJECT',
                        'required' => ['severity', 'line_hint', 'description', 'fix_suggestion'],
                        'properties' => [
                            'severity' => ['type' => 'STRING', 'enum' => CodeReviewDraft::BUG_SEVERITIES],
                            'line_hint' => ['type' => 'STRING'],
                            'description' => ['type' => 'STRING'],
                            'fix_suggestion' => ['type' => 'STRING'],
                        ],
                    ],
                ],
                'next_steps' => [
                    'type' => 'ARRAY',
                    'items' => ['type' => 'STRING'],
                ],
            ],
        ];

        $promptSections = [
            "Language: {$input->language->label()} ({$input->language->value})",
        ];

        if ($input->lessonTitle !== null && trim($input->lessonTitle) !== '') {
            $promptSections[] = "Lesson: {$input->lessonTitle}";
        }

        if ($input->exercisePrompt !== null && trim($input->exercisePrompt) !== '') {
            $promptSections[] = "Exercise Prompt: {$input->exercisePrompt}";
        }

        $promptSections[] = "Code:\n```{$input->language->value}\n{$input->code}\n```";
        $promptSections[] = 'Captured Output: '.($input->executionOutput !== null && $input->executionOutput !== '' ? $input->executionOutput : '(none)');
        $promptSections[] = 'Captured Error: '.($input->executionError !== null && $input->executionError !== '' ? $input->executionError : '(none)');

        return $this->requestJson(
            systemInstruction: $systemInstruction,
            learnerPrompt: implode("\n\n", $promptSections),
            responseSchema: $responseSchema,
            hydrator: static fn (array $decoded): CodeReviewDraft => CodeReviewDraft::fromArray($decoded),
        );
    }

    public function generateTutorMessage(string $systemInstruction, array $messages): string
    {
        return $this->requestContent([
            'systemInstruction' => ['parts' => [['text' => $systemInstruction]]],
            'contents' => array_map(static fn (array $message): array => [
                'role' => $message['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $message['content']]],
            ], $messages),
        ], trim(...));
    }

    /**
     * @template T
     *
     * @param  array<string, mixed>  $responseSchema
     * @param  callable(array<string, mixed>): T  $hydrator
     * @return T
     */
    private function requestJson(
        string $systemInstruction,
        string $learnerPrompt,
        array $responseSchema,
        callable $hydrator,
    ): mixed {
        return $this->requestContent([
            'systemInstruction' => [
                'parts' => [['text' => $systemInstruction]],
            ],
            'contents' => [
                [
                    'role' => 'user',
                    'parts' => [['text' => $learnerPrompt]],
                ],
            ],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'responseSchema' => $responseSchema,
            ],
        ], static function (string $text) use ($hydrator): mixed {
            try {
                $decoded = json_decode($text, true, 512, JSON_THROW_ON_ERROR);
            } catch (JsonException $exception) {
                throw GeminiException::invalidResponse('Gemini API returned malformed JSON.', $exception);
            }

            if (! is_array($decoded)) {
                throw GeminiException::invalidResponse('Gemini API returned a non-object JSON payload.');
            }

            return $hydrator($decoded);
        });
    }

    /**
     * @template T
     *
     * @param  array<string, mixed>  $body
     * @param  callable(string): T  $parse
     * @return T
     */
    private function requestContent(array $body, callable $parse): mixed
    {
        if (trim($this->apiKey) === '') {
            throw GeminiException::unavailable('Gemini API key is not configured.');
        }

        $url = rtrim($this->baseUrl, '/')."/models/{$this->model}:generateContent";
        $lastException = null;

        for ($attempt = 0; $attempt < 2; $attempt++) {
            try {
                $response = Http::withHeaders(['x-goog-api-key' => $this->apiKey])
                    ->acceptJson()
                    ->timeout($this->timeout)
                    ->post($url, $body);
            } catch (ConnectionException $exception) {
                $lastException = GeminiException::unavailable(
                    'Unable to reach the Gemini API. Please retry.',
                    $exception,
                );

                continue;
            }

            if ($response->failed()) {
                $status = $response->status();
                $lastException = ($status === 429 || $status >= 500)
                    ? GeminiException::unavailable("Gemini API returned HTTP {$status}. Please retry.")
                    : GeminiException::invalidResponse("Gemini API rejected the request (HTTP {$status}).");

                continue;
            }

            $text = collect($response->json('candidates.0.content.parts'))
                ->reject(static fn ($part): bool => data_get($part, 'thought') === true)
                ->pluck('text')
                ->filter(static fn ($part): bool => is_string($part))
                ->implode('');

            if (trim($text) === '') {
                $lastException = GeminiException::invalidResponse('Gemini API returned an empty candidate payload.');

                continue;
            }

            try {
                return $parse($text);
            } catch (GeminiException $exception) {
                $lastException = $exception;
            }
        }

        throw $lastException ?? GeminiException::unavailable();
    }
}

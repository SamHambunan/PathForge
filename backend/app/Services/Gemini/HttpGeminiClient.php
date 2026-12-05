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
        if (trim($this->apiKey) === '') {
            throw GeminiException::unavailable('Gemini API key is not configured.');
        }

        $url = rtrim($this->baseUrl, '/')."/models/{$this->model}:generateContent";
        $body = [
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
        ];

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

            $text = $response->json('candidates.0.content.parts.0.text');
            if (! is_string($text) || trim($text) === '') {
                $lastException = GeminiException::invalidResponse('Gemini API returned an empty candidate payload.');

                continue;
            }

            try {
                $decoded = json_decode($text, true, 512, JSON_THROW_ON_ERROR);
            } catch (JsonException $exception) {
                $lastException = GeminiException::invalidResponse(
                    'Gemini API returned malformed JSON.',
                    $exception,
                );

                continue;
            }

            if (! is_array($decoded)) {
                $lastException = GeminiException::invalidResponse('Gemini API returned a non-object JSON payload.');

                continue;
            }

            try {
                return $hydrator($decoded);
            } catch (GeminiException $exception) {
                $lastException = $exception;
            }
        }

        throw $lastException ?? GeminiException::unavailable();
    }
}

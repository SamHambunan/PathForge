<?php

namespace Tests\Unit;

use App\Enums\Track;
use App\Services\Gemini\GeminiException;
use App\Services\Gemini\HttpGeminiClient;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class HttpGeminiClientTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_generate_roadmap_sends_schema_request_and_parses_valid_json(): void
    {
        $expectedPayload = $this->validRoadmapArray(Track::Databases->value);

        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => json_encode($expectedPayload, JSON_THROW_ON_ERROR)],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $client = new HttpGeminiClient(apiKey: 'test-gemini-key');
        $result = $client->generateRoadmap('Master PostgreSQL indexing and query optimization', Track::Databases);

        $this->assertSame($expectedPayload['title'], $result->title);
        $this->assertSame(Track::Databases, $result->track);
        $this->assertCount(3, $result->modules);

        Http::assertSentCount(1);
        Http::assertSent(function (Request $request): bool {
            $body = $request->data();

            return $request->method() === 'POST'
                && $request->url() === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
                && $request->hasHeader('x-goog-api-key', 'test-gemini-key')
                && ($body['generationConfig']['responseMimeType'] ?? null) === 'application/json'
                && ($body['generationConfig']['responseSchema']['properties']['track']['enum'] ?? null) === Track::values();
        });
    }

    public function test_retries_once_on_malformed_json_then_succeeds(): void
    {
        $validPayload = $this->validRoadmapArray(Track::Backend->value);

        Http::fake([
            '*' => Http::sequence()
                ->push(['candidates' => [['content' => ['parts' => [['text' => '{not-valid-json']]]]]], 200)
                ->push(['candidates' => [['content' => ['parts' => [['text' => json_encode($validPayload, JSON_THROW_ON_ERROR)]]]]]], 200),
        ]);

        $client = new HttpGeminiClient(apiKey: 'test-gemini-key');
        $result = $client->generateRoadmap('Build resilient REST APIs in Laravel');

        $this->assertSame($validPayload['title'], $result->title);
        Http::assertSentCount(2);
    }

    public function test_retries_once_on_schema_invalid_json_and_throws_502(): void
    {
        $invalidPayload = [
            'title' => 'Broken Roadmap',
            'track' => 'non_canonical_track',
            'summary' => 'Invalid track and too few modules',
            'modules' => [],
        ];

        Http::fake([
            '*' => Http::sequence()
                ->push(['candidates' => [['content' => ['parts' => [['text' => json_encode($invalidPayload, JSON_THROW_ON_ERROR)]]]]]], 200)
                ->push(['candidates' => [['content' => ['parts' => [['text' => json_encode($invalidPayload, JSON_THROW_ON_ERROR)]]]]]], 200),
        ]);

        $client = new HttpGeminiClient(apiKey: 'test-gemini-key');

        try {
            $client->generateRoadmap('Learn backend engineering');
            $this->fail('Expected GeminiException to be thrown.');
        } catch (GeminiException $exception) {
            $this->assertSame(502, $exception->statusCode);
        }

        Http::assertSentCount(2);
    }

    public function test_retries_once_on_upstream_503_and_throws_503(): void
    {
        Http::fake([
            '*' => Http::sequence()
                ->push(['error' => ['message' => 'Service unavailable']], 503)
                ->push(['error' => ['message' => 'Service unavailable']], 503),
        ]);

        $client = new HttpGeminiClient(apiKey: 'test-gemini-key');

        try {
            $client->generateRoadmap('Learn distributed systems');
            $this->fail('Expected GeminiException to be thrown.');
        } catch (GeminiException $exception) {
            $this->assertSame(503, $exception->statusCode);
        }

        Http::assertSentCount(2);
    }

    public function test_retries_once_on_connection_exception_then_succeeds(): void
    {
        $validPayload = $this->validRoadmapArray(Track::WebDevelopment->value);
        $attempt = 0;

        Http::fake(function () use (&$attempt, $validPayload) {
            $attempt++;
            if ($attempt === 1) {
                throw new ConnectionException('cURL timeout');
            }

            return Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => json_encode($validPayload, JSON_THROW_ON_ERROR)],
                            ],
                        ],
                    ],
                ],
            ], 200);
        });

        $client = new HttpGeminiClient(apiKey: 'test-gemini-key');
        $result = $client->generateRoadmap('Build full-stack web apps with Next.js');

        $this->assertSame($validPayload['title'], $result->title);
        $this->assertSame(2, $attempt);
    }

    public function test_throws_503_without_http_call_when_api_key_is_empty(): void
    {
        Http::fake();

        $client = new HttpGeminiClient(apiKey: '');

        try {
            $client->generateRoadmap('Learn cybersecurity fundamentals');
            $this->fail('Expected GeminiException to be thrown.');
        } catch (GeminiException $exception) {
            $this->assertSame(503, $exception->statusCode);
        }

        Http::assertNothingSent();
    }

    /**
     * @return array<string, mixed>
     */
    private function validRoadmapArray(string $track): array
    {
        return [
            'title' => 'Practical Engineering Roadmap',
            'track' => $track,
            'summary' => 'A structured curriculum from fundamentals to production operations.',
            'modules' => [
                [
                    'title' => 'Core Foundations',
                    'description' => 'Establish core mental models and data structures.',
                    'lessons' => [
                        [
                            'title' => 'Mental Models & Architecture',
                            'summary' => 'Understand key abstractions and execution flow.',
                            'estimated_minutes' => 10,
                        ],
                        [
                            'title' => 'Data Layout & Tradeoffs',
                            'summary' => 'Compare common storage and access patterns.',
                            'estimated_minutes' => 12,
                        ],
                    ],
                ],
                [
                    'title' => 'Applied Implementation',
                    'description' => 'Build and test core workflows end to end.',
                    'lessons' => [
                        [
                            'title' => 'Designing Reliable Interfaces',
                            'summary' => 'Enforce strict contracts and validation boundaries.',
                            'estimated_minutes' => 11,
                        ],
                        [
                            'title' => 'Failure Modes & Retries',
                            'summary' => 'Handle transient errors cleanly without corruption.',
                            'estimated_minutes' => 9,
                        ],
                    ],
                ],
                [
                    'title' => 'Production Verification',
                    'description' => 'Measure, debug, and harden production behavior.',
                    'lessons' => [
                        [
                            'title' => 'Observability & Bottlenecks',
                            'summary' => 'Diagnose latency and query regressions.',
                            'estimated_minutes' => 13,
                        ],
                        [
                            'title' => 'Automated Regression Checks',
                            'summary' => 'Lock down critical invariants with tests.',
                            'estimated_minutes' => 10,
                        ],
                    ],
                ],
            ],
        ];
    }
}

<?php

namespace Tests\Unit;

use App\Enums\PlaygroundLanguage;
use App\Enums\Track;
use App\Services\Gemini\CodeReviewInput;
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

    public function test_tutor_sends_conversation_roles_and_retries_before_returning_all_markdown_parts(): void
    {
        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent' => Http::sequence()
                ->push(['candidates' => []])
                ->push(['candidates' => [['content' => ['parts' => [
                    ['text' => 'Internal reasoning', 'thought' => true],
                    ['text' => 'Like an **all-or-nothing** transfer.'],
                    ['text' => "\n\nBoth balances change together."],
                ]]]]]),
        ]);

        $message = (new HttpGeminiClient('test-key'))->generateTutorMessage('Teach transactions.', [
            ['role' => 'user', 'content' => 'What is atomicity?'],
            ['role' => 'assistant', 'content' => 'All changes succeed or fail together.'],
            ['role' => 'user', 'content' => 'Give me an analogy.'],
        ]);

        $this->assertSame("Like an **all-or-nothing** transfer.\n\nBoth balances change together.", $message);
        Http::assertSentCount(2);
        Http::assertSent(fn (Request $request): bool => $request->data() === [
            'systemInstruction' => ['parts' => [['text' => 'Teach transactions.']]],
            'contents' => [
                ['role' => 'user', 'parts' => [['text' => 'What is atomicity?']]],
                ['role' => 'model', 'parts' => [['text' => 'All changes succeed or fail together.']]],
                ['role' => 'user', 'parts' => [['text' => 'Give me an analogy.']]],
            ],
        ]);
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

    public function test_generate_lesson_sends_schema_request_and_parses_valid_json(): void
    {
        $expectedPayload = $this->validLessonArray();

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
        $result = $client->generateLesson(
            roadmapTitle: 'Practical Backend Roadmap',
            track: Track::Backend,
            moduleTitle: 'Core Contracts',
            lessonTitle: 'Idempotent Request Handling',
            lessonSummary: 'Handle retries safely without duplicate side effects.',
            estimatedMinutes: 10,
        );

        $parsed = $result->toArray();
        $this->assertSame($expectedPayload['objectives'], $parsed['objectives']);
        $this->assertSame($expectedPayload['mermaid_diagram'], $parsed['mermaid_diagram']);
        $this->assertCount(3, $parsed['quick_check']);

        Http::assertSentCount(1);
        Http::assertSent(function (Request $request): bool {
            $body = $request->data();

            return $request->method() === 'POST'
                && $request->url() === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
                && $request->hasHeader('x-goog-api-key', 'test-gemini-key')
                && ($body['generationConfig']['responseMimeType'] ?? null) === 'application/json'
                && ($body['generationConfig']['responseSchema']['required'] ?? null) === [
                    'objectives',
                    'explanation_markdown',
                    'mermaid_diagram',
                    'annotated_code',
                    'common_pitfalls',
                    'playground_exercise',
                    'quick_check',
                ];
        });
    }

    public function test_generate_lesson_retries_once_on_invalid_schema_and_throws_502(): void
    {
        $invalidPayload = $this->validLessonArray();
        $invalidPayload['quick_check'] = [
            [
                'id' => 'q1',
                'question' => 'Invalid index question?',
                'options' => ['A', 'B', 'C', 'D'],
                'correct_index' => 5,
                'explanation' => 'Out of bounds.',
            ],
        ];

        Http::fake([
            '*' => Http::sequence()
                ->push(['candidates' => [['content' => ['parts' => [['text' => json_encode($invalidPayload, JSON_THROW_ON_ERROR)]]]]]], 200)
                ->push(['candidates' => [['content' => ['parts' => [['text' => json_encode($invalidPayload, JSON_THROW_ON_ERROR)]]]]]], 200),
        ]);

        $client = new HttpGeminiClient(apiKey: 'test-gemini-key');

        try {
            $client->generateLesson(
                roadmapTitle: 'Practical Backend Roadmap',
                track: Track::Backend,
                moduleTitle: 'Core Contracts',
                lessonTitle: 'Idempotent Request Handling',
                lessonSummary: 'Handle retries safely without duplicate side effects.',
                estimatedMinutes: 10,
            );
            $this->fail('Expected GeminiException to be thrown.');
        } catch (GeminiException $exception) {
            $this->assertSame(502, $exception->statusCode);
        }

        Http::assertSentCount(2);
    }

    public function test_review_code_sends_schema_request_and_parses_valid_json(): void
    {
        $expectedPayload = $this->validCodeReviewArray();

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
        $result = $client->reviewCode(new CodeReviewInput(
            language: PlaygroundLanguage::Python,
            code: "def add(a, b):\n    return a + b\nprint(add(2, 3))",
            executionOutput: "5\n",
            executionError: null,
            lessonTitle: 'Pure Functions',
            exercisePrompt: 'Write an add helper.',
        ));

        $parsed = $result->toArray();
        $this->assertSame(92, $parsed['overall_score']);
        $this->assertSame([], $parsed['bugs']);
        $this->assertCount(2, $parsed['next_steps']);

        Http::assertSentCount(1);
        Http::assertSent(function (Request $request): bool {
            $body = $request->data();

            return $request->method() === 'POST'
                && $request->url() === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
                && $request->hasHeader('x-goog-api-key', 'test-gemini-key')
                && ($body['generationConfig']['responseMimeType'] ?? null) === 'application/json'
                && ($body['generationConfig']['responseSchema']['required'] ?? null) === [
                    'overall_score',
                    'summary',
                    'correctness',
                    'readability',
                    'maintainability',
                    'bugs',
                    'next_steps',
                ];
        });
    }

    public function test_review_code_retries_once_on_invalid_schema_and_throws_502(): void
    {
        $invalidPayload = $this->validCodeReviewArray();
        $invalidPayload['overall_score'] = 140;

        Http::fake([
            '*' => Http::sequence()
                ->push(['candidates' => [['content' => ['parts' => [['text' => json_encode($invalidPayload, JSON_THROW_ON_ERROR)]]]]]], 200)
                ->push(['candidates' => [['content' => ['parts' => [['text' => json_encode($invalidPayload, JSON_THROW_ON_ERROR)]]]]]], 200),
        ]);

        $client = new HttpGeminiClient(apiKey: 'test-gemini-key');

        try {
            $client->reviewCode(new CodeReviewInput(
                language: PlaygroundLanguage::JavaScript,
                code: 'console.log(1);',
            ));
            $this->fail('Expected GeminiException to be thrown.');
        } catch (GeminiException $exception) {
            $this->assertSame(502, $exception->statusCode);
        }

        Http::assertSentCount(2);
    }

    /**
     * @return array<string, mixed>
     */
    private function validCodeReviewArray(): array
    {
        return [
            'overall_score' => 92,
            'summary' => 'Clean, deterministic implementation with clear control flow.',
            'correctness' => [
                'score' => 95,
                'feedback' => 'Matches the expected behavior and prints the computed sum.',
            ],
            'readability' => [
                'score' => 90,
                'feedback' => 'Concise naming and straightforward structure.',
            ],
            'maintainability' => [
                'score' => 91,
                'feedback' => 'Small pure function that is easy to test and reuse.',
            ],
            'bugs' => [],
            'next_steps' => [
                'Add type hints for parameters and return values.',
                'Test edge cases such as negative numbers and floats.',
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function validLessonArray(): array
    {
        return [
            'objectives' => [
                'Distinguish idempotent writes from non-idempotent mutations',
                'Guard duplicate retries with transactional key checks',
            ],
            'explanation_markdown' => "## Core Idea\n\nIdempotency ensures repeated requests produce the same persisted state without duplicate side effects.",
            'mermaid_diagram' => "flowchart TD\n    A[Client Request] --> B{Key Seen?}\n    B -->|Yes| C[Return Cached Result]\n    B -->|No| D[Execute & Store]",
            'annotated_code' => [
                'language' => 'javascript',
                'code' => "function handle(key, seen) {\n  if (seen.has(key)) return seen.get(key);\n  const res = { ok: true };\n  seen.set(key, res);\n  return res;\n}",
                'annotations' => [
                    ['line' => '2', 'note' => 'Return the recorded outcome if this key already completed.'],
                    ['line' => '4', 'note' => 'Record the outcome atomically with the side effect.'],
                ],
            ],
            'common_pitfalls' => [
                [
                    'title' => 'Checking without locking',
                    'explanation' => 'Concurrent retries can pass a read check before either write commits.',
                ],
                [
                    'title' => 'Ignoring payload mismatches',
                    'explanation' => 'Reusing an idempotency key with different parameters should fail loudly.',
                ],
            ],
            'playground_exercise' => [
                'prompt' => 'Implement an in-memory idempotent handler that caches results per key.',
                'language' => 'javascript',
                'starter_code' => "function runOnce(key, fn) {\n  // TODO\n}\n",
            ],
            'quick_check' => [
                [
                    'id' => 'q1',
                    'question' => 'Why do idempotency checks require atomic persistence?',
                    'options' => [
                        'To compress JSON payloads',
                        'To prevent concurrent retries from double-executing',
                        'To bypass authentication middleware',
                        'To avoid using primary keys',
                    ],
                    'correct_index' => 1,
                    'explanation' => 'Atomic persistence closes the race window between check and write.',
                ],
                [
                    'id' => 'q2',
                    'question' => 'What should happen when a client retries with the same key and result?',
                    'options' => [
                        'Return the original recorded outcome',
                        'Create a second duplicate record',
                        'Delete the previous record first',
                        'Return 500 Internal Server Error',
                    ],
                    'correct_index' => 0,
                    'explanation' => 'Replaying the stored outcome preserves at-most-once side effects.',
                ],
                [
                    'id' => 'q3',
                    'question' => 'When is an idempotency key mismatch detected?',
                    'options' => [
                        'When two different Learners log in',
                        'When the same key is reused with different input parameters',
                        'When the HTTP status is 200',
                        'When the response has headers',
                    ],
                    'correct_index' => 1,
                    'explanation' => 'Keys bind to one logical operation; mismatched payloads indicate a client bug.',
                ],
            ],
        ];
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

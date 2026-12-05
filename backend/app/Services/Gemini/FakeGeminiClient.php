<?php

namespace App\Services\Gemini;

use App\Enums\Track;
use Illuminate\Support\Str;

class FakeGeminiClient implements GeminiClient
{
    public int $generateLessonCalls = 0;

    public int $reviewCodeCalls = 0;

    public function generateRoadmap(string $goalPrompt, ?Track $preferredTrack = null): RoadmapDraft
    {
        $track = $preferredTrack ?? $this->inferTrack($goalPrompt);
        $focus = Str::of($goalPrompt)->squish()->limit(72, '')->toString();

        return RoadmapDraft::fromArray([
            'title' => "{$track->label()} Roadmap: {$focus}",
            'track' => $track->value,
            'summary' => "A structured {$track->label()} curriculum tailored to your goal: {$goalPrompt}",
            'modules' => [
                [
                    'title' => "{$track->label()} Core Foundations",
                    'description' => 'Build reliable mental models, terminology, and core primitives before writing production code.',
                    'lessons' => [
                        [
                            'title' => "Core Mental Models for {$track->label()}",
                            'summary' => 'Understand the foundational abstractions, execution flow, and failure modes.',
                            'estimated_minutes' => 10,
                        ],
                        [
                            'title' => 'Designing Clean Contracts & Boundaries',
                            'summary' => 'Separate data validation, core domain rules, and external integrations cleanly.',
                            'estimated_minutes' => 12,
                        ],
                        [
                            'title' => 'First End-to-End Working Slice',
                            'summary' => 'Trace inputs through persistence and verification to establish a solid baseline.',
                            'estimated_minutes' => 14,
                        ],
                    ],
                ],
                [
                    'title' => 'Applied Workflows & Edge Cases',
                    'description' => 'Move from happy-path prototypes to resilient workflows with explicit error handling.',
                    'lessons' => [
                        [
                            'title' => 'Handling Validation & State Transitions',
                            'summary' => 'Enforce invariants at trust boundaries and keep partial updates atomic.',
                            'estimated_minutes' => 11,
                        ],
                        [
                            'title' => 'Performance & Bottleneck Diagnostics',
                            'summary' => 'Measure latency, eliminate unnecessary work, and spot common scaling traps.',
                            'estimated_minutes' => 13,
                        ],
                        [
                            'title' => 'Resilience, Retries & Safe Degradation',
                            'summary' => 'Design bounded retries and clear Learner-facing recovery flows when dependencies fail.',
                            'estimated_minutes' => 9,
                        ],
                    ],
                ],
                [
                    'title' => 'Verification & Production Readiness',
                    'description' => 'Verify correctness with deterministic tests and operational discipline.',
                    'lessons' => [
                        [
                            'title' => 'Writing High-Signal Automated Tests',
                            'summary' => 'Test external behavior, authorization boundaries, and failure recovery offline.',
                            'estimated_minutes' => 12,
                        ],
                        [
                            'title' => 'Security Hygiene & Least Privilege',
                            'summary' => 'Audit inputs, credentials, and ownership checks across every boundary.',
                            'estimated_minutes' => 10,
                        ],
                        [
                            'title' => 'Shipping, Monitoring & Iteration Loop',
                            'summary' => 'Deploy cleanly, watch key health signals, and close the loop on WeakTopics.',
                            'estimated_minutes' => 8,
                        ],
                    ],
                ],
            ],
        ]);
    }

    public function generateLesson(
        string $roadmapTitle,
        Track $track,
        string $moduleTitle,
        string $lessonTitle,
        string $lessonSummary,
        ?int $estimatedMinutes = null,
    ): LessonContentDraft {
        $this->generateLessonCalls++;

        $usesPython = in_array($track, [Track::Databases, Track::Cybersecurity, Track::SystemsProgramming], true);
        $language = $usesPython ? 'python' : 'javascript';

        $code = $usesPython
            ? "def execute_step(payload: dict, seen_keys: dict) -> dict:\n    key = payload.get(\"idempotency_key\")\n    if not key:\n        raise ValueError(\"idempotency_key is required\")\n    if key in seen_keys:\n        return seen_keys[key]\n    result = {\"status\": \"applied\", \"key\": key}\n    seen_keys[key] = result\n    return result"
            : "function executeStep(payload, seenKeys) {\n  if (!payload || !payload.idempotencyKey) {\n    throw new Error(\"idempotencyKey is required\");\n  }\n  if (seenKeys.has(payload.idempotencyKey)) {\n    return seenKeys.get(payload.idempotencyKey);\n  }\n  const result = { status: \"applied\", key: payload.idempotencyKey };\n  seenKeys.set(payload.idempotencyKey, result);\n  return result;\n}";

        $starterCode = $usesPython
            ? "def process_once(key: str, store: dict) -> dict:\n    # Return cached outcome when key exists; otherwise compute and store.\n    pass\n"
            : "function processOnce(key, store) {\n  // Return cached outcome when key exists; otherwise compute and store.\n}\n";

        $explanation = <<<MD
## Why {$lessonTitle} Matters

{$lessonSummary} Inside **{$moduleTitle}** ({$track->label()}), establishing explicit boundaries before mutating state prevents subtle regressions under retries, concurrent callers, and partial failures.

## Step-by-Step Execution Flow

1. **Validate at the trust boundary** — reject missing or malformed inputs before touching state.
2. **Check prior outcomes atomically** — avoid time-of-check to time-of-use gaps between lookup and write.
3. **Return a deterministic contract** — callers should receive the same shape whether the work ran now or replayed from cache.

```text
Request -> Validate Contract -> Check State -> Persist Outcome -> Return Payload
```

> Treat every external dependency and retry path as something that can fail halfway through—design the state transition so repeating it stays safe.
MD;

        $mermaid = <<<'MERMAID'
flowchart TD
    A["Incoming Request"] --> B{"Valid Contract?"}
    B -->|No| C["Reject 422"]
    B -->|Yes| D{"Already Processed?"}
    D -->|Yes| E["Return Cached Outcome"]
    D -->|No| F["Persist & Apply State"]
    F --> G["Return 200 Response"]
MERMAID;

        return LessonContentDraft::fromArray([
            'objectives' => [
                "Explain the core contract behind {$lessonTitle} within {$track->label()}",
                'Trace valid and invalid inputs through an atomic state transition',
                'Spot concurrency and boundary-validation pitfalls before shipping code',
            ],
            'explanation_markdown' => $explanation,
            'mermaid_diagram' => $mermaid,
            'annotated_code' => [
                'language' => $language,
                'code' => $code,
                'annotations' => [
                    [
                        'line' => '2-4',
                        'note' => 'Enforce required invariants at the entry boundary before reading or mutating state.',
                    ],
                    [
                        'line' => $usesPython ? '5-6' : '5-7',
                        'note' => 'Short-circuit repeat requests with the recorded outcome instead of re-executing side effects.',
                    ],
                    [
                        'line' => $usesPython ? '7-9' : '8-10',
                        'note' => 'Persist the new outcome together with the state transition so retries remain consistent.',
                    ],
                ],
            ],
            'common_pitfalls' => [
                [
                    'title' => 'Validating after partial writes',
                    'explanation' => 'Mutating downstream state before checking all preconditions leaves partial records behind when validation fails.',
                ],
                [
                    'title' => 'Holding transactions across external network calls',
                    'explanation' => 'Wrapping slow HTTP calls inside a database lock exhausts connection pools and stalls unrelated requests.',
                ],
                [
                    'title' => 'Swallowing upstream failure signals',
                    'explanation' => 'Turning invalid or unavailable dependency responses into generic 200 payloads hides data corruption until much later.',
                ],
            ],
            'playground_exercise' => [
                'prompt' => "Implement a deterministic handler for {$lessonTitle} that validates the input key and avoids duplicate execution.",
                'language' => $language,
                'starter_code' => $starterCode,
            ],
            'quick_check' => [
                [
                    'id' => 'q1',
                    'question' => "In {$lessonTitle}, where should input contract validation happen?",
                    'options' => [
                        'At the entry boundary before any state mutation',
                        'Only in the browser after the server responds',
                        'Inside a background cleanup job next week',
                        'After committing the database transaction',
                    ],
                    'correct_index' => 0,
                    'explanation' => 'Validating at the boundary prevents partial or corrupted writes from ever entering persistence.',
                ],
                [
                    'id' => 'q2',
                    'question' => 'Why should external AI or HTTP calls run outside a database write transaction?',
                    'options' => [
                        'Database transactions automatically encrypt HTTP headers',
                        'Keeping locks open during slow network I/O blocks concurrent queries and risks pool exhaustion',
                        'SQL databases cannot store JSON payloads',
                        'HTTP clients require root privileges inside transactions',
                    ],
                    'correct_index' => 1,
                    'explanation' => 'Compute or fetch external payloads first, then open a short transaction solely for atomic persistence.',
                ],
                [
                    'id' => 'q3',
                    'question' => 'What happens when a repeated request hits an already recorded key?',
                    'options' => [
                        'It deletes the previous record and starts over',
                        'It executes the side effect a second time',
                        'It returns the previously recorded outcome without duplicating side effects',
                        'It returns HTTP 500 to force a manual reset',
                    ],
                    'correct_index' => 2,
                    'explanation' => 'Returning the stored outcome guarantees at-most-once execution across retries.',
                ],
                [
                    'id' => 'q4',
                    'question' => 'How should the system behave when an upstream dependency returns invalid structured data?',
                    'options' => [
                        'Persist the partial payload anyway and ignore missing fields',
                        'Reject the payload, keep existing state intact, and return a clear 502 error',
                        'Expose raw stack traces directly to unauthenticated users',
                        'Mark the lesson completed automatically',
                    ],
                    'correct_index' => 1,
                    'explanation' => 'Strict schema validation protects persisted state and surfaces a clean 502/503 recovery path.',
                ],
            ],
        ]);
    }

    public function reviewCode(CodeReviewInput $input): CodeReviewDraft
    {
        $this->reviewCodeCalls++;

        $hasError = $input->executionError !== null && trim($input->executionError) !== '';
        $hasOutput = $input->executionOutput !== null && trim($input->executionOutput) !== '';
        $contextLabel = $input->lessonTitle !== null && trim($input->lessonTitle) !== ''
            ? " for \"{$input->lessonTitle}\""
            : '';

        if ($hasError) {
            return CodeReviewDraft::fromArray([
                'overall_score' => 58,
                'summary' => "Your {$input->language->label()} solution{$contextLabel} hit a runtime error during execution. Guard the failing boundary before returning results.",
                'correctness' => [
                    'score' => 48,
                    'feedback' => "Execution failed with: {$input->executionError}",
                ],
                'readability' => [
                    'score' => 76,
                    'feedback' => 'Structure is easy to follow, though edge-case guards would make intent clearer.',
                ],
                'maintainability' => [
                    'score' => 68,
                    'feedback' => 'Extract input validation into an explicit guard clause so failures stay predictable.',
                ],
                'bugs' => [
                    [
                        'severity' => 'high',
                        'line_hint' => 'Line 2',
                        'description' => "Unhandled runtime failure reported by the browser worker: {$input->executionError}",
                        'fix_suggestion' => 'Validate inputs before performing the failing operation and handle invalid values explicitly.',
                    ],
                ],
                'next_steps' => [
                    'Add an explicit guard for invalid or zero inputs at the start of the function.',
                    'Re-run the code in the Playground to verify stdout passes without errors.',
                ],
            ]);
        }

        return CodeReviewDraft::fromArray([
            'overall_score' => $hasOutput ? 88 : 82,
            'summary' => "Solid {$input->language->label()} implementation{$contextLabel} with clear control flow and clean execution.",
            'correctness' => [
                'score' => $hasOutput ? 90 : 82,
                'feedback' => $hasOutput
                    ? 'Execution completed cleanly with captured output.'
                    : 'Logic looks sound; run the script in the Playground to verify output against edge cases.',
            ],
            'readability' => [
                'score' => 88,
                'feedback' => 'Variable names and block structure communicate intent clearly.',
            ],
            'maintainability' => [
                'score' => 86,
                'feedback' => 'Small focused scope makes future changes and unit testing straightforward.',
            ],
            'bugs' => [],
            'next_steps' => [
                'Verify boundary inputs such as empty values or unexpected types.',
                $input->exercisePrompt !== null && trim($input->exercisePrompt) !== ''
                    ? 'Double-check every requirement from the Lesson exercise prompt.'
                    : 'Keep functions pure and small where possible.',
            ],
        ]);
    }

    public function generateTutorMessage(string $systemInstruction, array $messages): string
    {
        return '**Try a small example.** Pick one step from the Lesson, write down what goes in and what should come out, then change the input and see what happens.';
    }

    private function inferTrack(string $goalPrompt): Track
    {
        $prompt = strtolower($goalPrompt);

        $keywords = [
            Track::Databases->value => ['postgres', 'postgresql', 'sql', 'database', 'mysql', 'sqlite', 'index', 'query plan'],
            Track::WebDevelopment->value => ['react', 'next.js', 'nextjs', 'frontend', 'html', 'css', 'tailwind', 'browser', 'web'],
            Track::MobileDevelopment->value => ['mobile', 'ios', 'android', 'swift', 'kotlin', 'flutter', 'react native'],
            Track::SoftwareArchitecture->value => ['architecture', 'domain-driven', 'ddd', 'microservices', 'monolith', 'design pattern'],
            Track::Cybersecurity->value => ['security', 'cybersecurity', 'owasp', 'xss', 'csrf', 'auth', 'encryption', 'pentest'],
            Track::DevopsCloud->value => ['devops', 'docker', 'kubernetes', 'ci/cd', 'terraform', 'aws', 'cloud', 'render'],
            Track::SystemsProgramming->value => ['rust', 'c++', 'systems', 'memory', 'concurrency', 'kernel', 'compiler', 'wasm'],
            Track::SoftwareTestingQa->value => ['testing', 'qa', 'phpunit', 'playwright', 'cypress', 'tdd', 'regression'],
        ];

        foreach ($keywords as $trackValue => $terms) {
            foreach ($terms as $term) {
                if (str_contains($prompt, $term)) {
                    return Track::from($trackValue);
                }
            }
        }

        return Track::Backend;
    }
}

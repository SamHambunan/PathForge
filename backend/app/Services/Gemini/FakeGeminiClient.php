<?php

namespace App\Services\Gemini;

use App\Enums\Track;
use Illuminate\Support\Str;

class FakeGeminiClient implements GeminiClient
{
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

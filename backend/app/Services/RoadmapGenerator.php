<?php

namespace App\Services;

use App\Enums\Track;
use App\Models\Lesson;
use App\Models\Module;
use App\Models\Roadmap;
use App\Models\User;
use App\Services\Gemini\GeminiClient;
use Illuminate\Support\Facades\DB;

class RoadmapGenerator
{
    public function __construct(
        private readonly GeminiClient $gemini,
    ) {}

    public function generate(User $learner, string $goalPrompt, ?Track $preferredTrack = null): Roadmap
    {
        $draft = $this->gemini->generateRoadmap($goalPrompt, $preferredTrack);

        $roadmap = DB::transaction(function () use ($learner, $goalPrompt, $preferredTrack, $draft): Roadmap {
            $roadmap = Roadmap::create([
                'user_id' => $learner->id,
                'title' => $draft->title,
                'goal_prompt' => $goalPrompt,
                'track' => $preferredTrack ?? $draft->track,
                'summary' => $draft->summary,
            ]);

            foreach ($draft->modules as $moduleIndex => $moduleDraft) {
                $module = Module::create([
                    'roadmap_id' => $roadmap->id,
                    'title' => $moduleDraft->title,
                    'description' => $moduleDraft->description,
                    'order_index' => $moduleIndex,
                ]);

                foreach ($moduleDraft->lessons as $lessonIndex => $lessonDraft) {
                    Lesson::create([
                        'module_id' => $module->id,
                        'title' => $lessonDraft->title,
                        'summary' => $lessonDraft->summary,
                        'order_index' => $lessonIndex,
                        'estimated_minutes' => $lessonDraft->estimatedMinutes,
                        'content_json' => null,
                        'is_completed' => false,
                        'completed_at' => null,
                        'generated_at' => null,
                    ]);
                }
            }

            return $roadmap;
        });

        return $roadmap
            ->load(['modules.lessons'])
            ->loadCount(Roadmap::progressCounts());
    }
}

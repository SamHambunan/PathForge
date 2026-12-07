<?php

namespace App\Services;

use App\Models\Lesson;
use App\Services\Gemini\GeminiClient;
use Illuminate\Support\Facades\DB;

class LessonHydrator
{
    public function __construct(
        private readonly GeminiClient $gemini,
    ) {}

    public function hydrateIfNeeded(Lesson $lesson): Lesson
    {
        $lesson->loadMissing('module.roadmap');

        if ($lesson->isHydrated()) {
            return $lesson;
        }

        $module = $lesson->module;
        $roadmap = $module->roadmap;

        // Run the external Gemini request outside any DB write lock/transaction.
        $draft = $this->gemini->generateLesson(
            roadmapTitle: $roadmap->title,
            track: $roadmap->track,
            moduleTitle: $module->title,
            lessonTitle: $lesson->title,
            lessonSummary: $lesson->summary,
            estimatedMinutes: $lesson->estimated_minutes,
        );

        return DB::transaction(function () use ($lesson, $draft): Lesson {
            $locked = Lesson::query()
                ->whereKey($lesson->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $locked->isHydrated()) {
                $locked->content_json = $draft->toArray();
                $locked->generated_at = now();
                $locked->save();
            }

            return $locked->load('module.roadmap');
        });
    }
}

<?php

namespace App\Policies;

use App\Models\Lesson;
use App\Models\User;

class LessonPolicy
{
    public function view(User $learner, Lesson $lesson): bool
    {
        return $this->ownsLesson($learner, $lesson);
    }

    public function update(User $learner, Lesson $lesson): bool
    {
        return $this->ownsLesson($learner, $lesson);
    }

    private function ownsLesson(User $learner, Lesson $lesson): bool
    {
        $lesson->loadMissing('module.roadmap');

        return $lesson->module?->roadmap?->user_id === $learner->id;
    }
}

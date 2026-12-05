<?php

namespace App\Policies;

use App\Models\Roadmap;
use App\Models\User;

class RoadmapPolicy
{
    public function view(User $learner, Roadmap $roadmap): bool
    {
        return $roadmap->user_id === $learner->id;
    }

    public function update(User $learner, Roadmap $roadmap): bool
    {
        return $roadmap->user_id === $learner->id;
    }

    public function delete(User $learner, Roadmap $roadmap): bool
    {
        return $roadmap->user_id === $learner->id;
    }
}

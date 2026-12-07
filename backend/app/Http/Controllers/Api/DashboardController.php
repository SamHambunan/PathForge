<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DashboardAttemptResource;
use App\Http\Resources\RoadmapResource;
use App\Models\QuickCheckAttempt;
use App\Models\Roadmap;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $learner = $request->user();
        $roadmaps = $learner->roadmaps()->withCount(Roadmap::progressCounts())->latest('id')->get();
        $total = $roadmaps->sum('lessons_count');
        $completed = $roadmaps->sum('completed_lessons_count');

        $recent = QuickCheckAttempt::forLearner($learner)
            ->with(QuickCheckAttempt::dashboardRelations())
            ->latest('id')
            ->limit(10)
            ->get(['id', 'lesson_id', 'score_percent', 'created_at']);

        return response()->json([
            'progress' => [
                'completed' => $completed,
                'total' => $total,
                'percentage' => $total > 0 ? (int) round(100 * $completed / $total) : 0,
            ],
            'roadmaps' => RoadmapResource::collection($roadmaps),
            'recent_quick_checks' => DashboardAttemptResource::withMetadata($recent),
            'weak_topics' => DashboardAttemptResource::withMetadata(QuickCheckAttempt::activeWeakTopicsFor($learner)),
            'passed_lessons_count' => QuickCheckAttempt::latestForLearner($learner)
                ->where('score_percent', '>=', QuickCheckAttempt::PASS_THRESHOLD)
                ->count(),
        ]);
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Roadmap\GenerateRoadmapRequest;
use App\Http\Resources\RoadmapResource;
use App\Models\Roadmap;
use App\Services\RoadmapGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class RoadmapController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $roadmaps = $request->user()
            ->roadmaps()
            ->withCount(Roadmap::progressCounts())
            ->latest('id')
            ->get();

        return response()->json([
            'roadmaps' => RoadmapResource::collection($roadmaps),
        ]);
    }

    public function generate(GenerateRoadmapRequest $request, RoadmapGenerator $generator): JsonResponse
    {
        $roadmap = $generator->generate(
            learner: $request->user(),
            goalPrompt: $request->validated('goal_prompt'),
            preferredTrack: $request->preferredTrack(),
        );

        return response()->json([
            'roadmap' => new RoadmapResource($roadmap),
        ], 201);
    }

    public function show(Roadmap $roadmap): JsonResponse
    {
        Gate::authorize('view', $roadmap);

        $roadmap
            ->load(['modules.lessons'])
            ->loadCount(Roadmap::progressCounts());

        return response()->json([
            'roadmap' => new RoadmapResource($roadmap),
        ]);
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Roadmap\ReorderRequest;
use App\Http\Requests\Roadmap\StoreModuleRequest;
use App\Http\Requests\Roadmap\UpdateModuleRequest;
use App\Http\Resources\ModuleResource;
use App\Models\Module;
use App\Models\Roadmap;
use App\Services\RoadmapEditor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class ModuleController extends Controller
{
    public function store(StoreModuleRequest $request, Roadmap $roadmap, RoadmapEditor $editor): JsonResponse
    {
        $module = $editor->createModule(
            roadmap: $roadmap,
            title: $request->validated('title'),
            description: $request->validated('description'),
        );

        return response()->json([
            'module' => new ModuleResource($module),
        ], 201);
    }

    public function update(UpdateModuleRequest $request, Module $module): JsonResponse
    {
        $validated = $request->validated();

        if (array_key_exists('title', $validated)) {
            $module->title = $validated['title'];
        }

        if (array_key_exists('description', $validated)) {
            $module->description = $validated['description'] ?? '';
        }

        if ($module->isDirty()) {
            $module->save();
        }

        return response()->json([
            'module' => new ModuleResource($module->load('lessons')),
        ]);
    }

    public function destroy(Module $module, RoadmapEditor $editor): Response
    {
        Gate::authorize('update', $module->roadmap);

        $editor->deleteModule($module);

        return response()->noContent();
    }

    public function reorder(ReorderRequest $request, Module $module, RoadmapEditor $editor): JsonResponse
    {
        $modules = $editor->reorderModule(
            module: $module,
            direction: $request->validated('direction'),
        );

        return response()->json([
            'modules' => ModuleResource::collection($modules),
        ]);
    }
}

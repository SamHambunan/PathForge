<?php

namespace App\Services;

use App\Models\Lesson;
use App\Models\Module;
use App\Models\Roadmap;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class RoadmapEditor
{
    public function createModule(Roadmap $roadmap, string $title, ?string $description): Module
    {
        $module = DB::transaction(function () use ($roadmap, $title, $description): Module {
            Roadmap::whereKey($roadmap->id)->lockForUpdate()->first();

            $max = Module::where('roadmap_id', $roadmap->id)->max('order_index');
            $nextIndex = $max === null ? 0 : ((int) $max) + 1;

            return Module::create([
                'roadmap_id' => $roadmap->id,
                'title' => $title,
                'description' => $description ?? '',
                'order_index' => $nextIndex,
            ]);
        });

        return $module->load('lessons');
    }

    public function deleteModule(Module $module): void
    {
        DB::transaction(function () use ($module): void {
            Roadmap::whereKey($module->roadmap_id)->lockForUpdate()->first();

            $roadmapId = $module->roadmap_id;
            $module->delete();

            $siblings = Module::where('roadmap_id', $roadmapId)
                ->orderBy('order_index')
                ->orderBy('id')
                ->get();

            $this->compactOrder($siblings);
        });
    }

    /**
     * @return EloquentCollection<int, Module>
     */
    public function reorderModule(Module $module, string $direction): EloquentCollection
    {
        $ordered = DB::transaction(function () use ($module, $direction): EloquentCollection {
            Roadmap::whereKey($module->roadmap_id)->lockForUpdate()->first();

            $siblings = Module::where('roadmap_id', $module->roadmap_id)
                ->orderBy('order_index')
                ->orderBy('id')
                ->get();

            return $this->swapOrderedItems($siblings, $module->id, $direction);
        });

        return $ordered->load('lessons');
    }

    public function createLesson(
        Module $module,
        string $title,
        ?string $summary,
        ?int $estimatedMinutes,
    ): Lesson {
        return DB::transaction(function () use ($module, $title, $summary, $estimatedMinutes): Lesson {
            Module::whereKey($module->id)->lockForUpdate()->first();

            $max = Lesson::where('module_id', $module->id)->max('order_index');
            $nextIndex = $max === null ? 0 : ((int) $max) + 1;

            return Lesson::create([
                'module_id' => $module->id,
                'title' => $title,
                'summary' => $summary ?? '',
                'order_index' => $nextIndex,
                'estimated_minutes' => $estimatedMinutes,
                'content_json' => null,
                'is_completed' => false,
                'completed_at' => null,
                'generated_at' => null,
            ]);
        });
    }

    public function deleteLesson(Lesson $lesson): void
    {
        DB::transaction(function () use ($lesson): void {
            Module::whereKey($lesson->module_id)->lockForUpdate()->first();

            $moduleId = $lesson->module_id;
            $lesson->delete();

            $siblings = Lesson::where('module_id', $moduleId)
                ->orderBy('order_index')
                ->orderBy('id')
                ->get();

            $this->compactOrder($siblings);
        });
    }

    /**
     * @return EloquentCollection<int, Lesson>
     */
    public function reorderLesson(Lesson $lesson, string $direction): EloquentCollection
    {
        return DB::transaction(function () use ($lesson, $direction): EloquentCollection {
            Module::whereKey($lesson->module_id)->lockForUpdate()->first();

            $siblings = Lesson::where('module_id', $lesson->module_id)
                ->orderBy('order_index')
                ->orderBy('id')
                ->get();

            return $this->swapOrderedItems($siblings, $lesson->id, $direction);
        });
    }

    /**
     * @template TModel of Model
     *
     * @param  EloquentCollection<int, TModel>  $items
     * @return EloquentCollection<int, TModel>
     */
    private function swapOrderedItems(
        EloquentCollection $items,
        int $targetId,
        string $direction,
    ): EloquentCollection {
        $list = $items->values()->all();
        $index = null;

        foreach ($list as $idx => $item) {
            if ((int) $item->getKey() === $targetId) {
                $index = $idx;
                break;
            }
        }

        if ($index === null) {
            return $items;
        }

        $neighborIndex = $direction === 'up' ? $index - 1 : $index + 1;
        if ($neighborIndex < 0 || $neighborIndex >= count($list)) {
            return $items;
        }

        [$list[$index], $list[$neighborIndex]] = [$list[$neighborIndex], $list[$index]];

        $reordered = new EloquentCollection($list);
        $this->compactOrder($reordered);

        return $reordered;
    }

    /**
     * @template TModel of Model
     *
     * @param  EloquentCollection<int, TModel>  $items
     */
    private function compactOrder(EloquentCollection $items): void
    {
        foreach ($items->values() as $index => $item) {
            if ((int) $item->getAttribute('order_index') !== $index) {
                $item->setAttribute('order_index', $index);
                $item->save();
            }
        }
    }
}

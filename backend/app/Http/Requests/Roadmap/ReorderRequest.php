<?php

namespace App\Http\Requests\Roadmap;

use App\Models\Lesson;
use App\Models\Module;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReorderRequest extends FormRequest
{
    public function authorize(): bool
    {
        $module = $this->route('module');
        if ($module instanceof Module) {
            return $this->user()?->can('update', $module->roadmap) ?? false;
        }

        $lesson = $this->route('lesson');
        if ($lesson instanceof Lesson) {
            return $this->user()?->can('update', $lesson->module->roadmap) ?? false;
        }

        return false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'direction' => ['required', 'string', Rule::in(['up', 'down'])],
        ];
    }
}

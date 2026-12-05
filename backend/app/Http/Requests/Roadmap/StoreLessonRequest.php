<?php

namespace App\Http\Requests\Roadmap;

use App\Models\Module;
use Illuminate\Foundation\Http\FormRequest;

class StoreLessonRequest extends FormRequest
{
    public function authorize(): bool
    {
        $module = $this->route('module');

        return $module instanceof Module
            && ($this->user()?->can('update', $module->roadmap) ?? false);
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        foreach (['title', 'summary'] as $key) {
            if ($this->has($key) && is_string($this->input($key))) {
                $updates[$key] = trim($this->input($key));
            }
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'estimated_minutes' => ['nullable', 'integer', 'min:1', 'max:180'],
        ];
    }
}

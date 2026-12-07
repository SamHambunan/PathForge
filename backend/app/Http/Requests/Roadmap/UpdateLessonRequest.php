<?php

namespace App\Http\Requests\Roadmap;

use App\Models\Lesson;
use Illuminate\Foundation\Http\FormRequest;

class UpdateLessonRequest extends FormRequest
{
    public function authorize(): bool
    {
        $lesson = $this->route('lesson');

        return $lesson instanceof Lesson
            && ($this->user()?->can('update', $lesson->module->roadmap) ?? false);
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
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'summary' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'estimated_minutes' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:180'],
        ];
    }
}

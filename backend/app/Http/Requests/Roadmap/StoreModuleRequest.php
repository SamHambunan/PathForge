<?php

namespace App\Http\Requests\Roadmap;

use App\Models\Roadmap;
use Illuminate\Foundation\Http\FormRequest;

class StoreModuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        $roadmap = $this->route('roadmap');

        return $roadmap instanceof Roadmap
            && ($this->user()?->can('update', $roadmap) ?? false);
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        foreach (['title', 'description'] as $key) {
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
            'description' => ['nullable', 'string', 'max:1000'],
        ];
    }
}

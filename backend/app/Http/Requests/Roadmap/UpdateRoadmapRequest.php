<?php

namespace App\Http\Requests\Roadmap;

use App\Enums\Track;
use App\Models\Roadmap;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRoadmapRequest extends FormRequest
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

        foreach (['title', 'track'] as $key) {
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
            'track' => ['sometimes', 'required', 'string', Rule::enum(Track::class)],
        ];
    }
}

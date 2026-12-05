<?php

namespace App\Http\Requests\Roadmap;

use App\Enums\Track;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GenerateRoadmapRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $goalPrompt = $this->input('goal_prompt');
        $track = $this->input('track');

        $this->merge([
            'goal_prompt' => is_string($goalPrompt) ? trim($goalPrompt) : $goalPrompt,
            'track' => is_string($track) && trim($track) === '' ? null : (is_string($track) ? trim($track) : $track),
        ]);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'goal_prompt' => ['required', 'string', 'min:5', 'max:1000'],
            'track' => ['nullable', 'string', Rule::enum(Track::class)],
        ];
    }

    public function preferredTrack(): ?Track
    {
        $track = $this->validated('track');

        return is_string($track) ? Track::from($track) : null;
    }
}

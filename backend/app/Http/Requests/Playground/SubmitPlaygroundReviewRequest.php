<?php

namespace App\Http\Requests\Playground;

use App\Enums\PlaygroundLanguage;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubmitPlaygroundReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'language' => ['required', 'string', Rule::in(PlaygroundLanguage::values())],
            'code' => ['required', 'string', 'min:1', 'max:20000'],
            'lesson_id' => ['nullable', 'integer', 'min:1'],
            'execution_output' => ['nullable', 'string', 'max:20000'],
            'execution_error' => ['nullable', 'string', 'max:10000'],
        ];
    }

    public function language(): PlaygroundLanguage
    {
        return PlaygroundLanguage::from((string) $this->validated('language'));
    }
}

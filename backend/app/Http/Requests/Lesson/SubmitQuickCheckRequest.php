<?php

namespace App\Http\Requests\Lesson;

use App\Models\Lesson;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SubmitQuickCheckRequest extends FormRequest
{
    public function authorize(): bool
    {
        $lesson = $this->route('lesson');

        return $lesson instanceof Lesson
            && ($this->user()?->can('update', $lesson) ?? false);
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'answers' => ['required', 'array'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $lesson = $this->route('lesson');
                if (! $lesson instanceof Lesson) {
                    return;
                }

                $questions = $lesson->quickCheckQuestions();
                if (! $lesson->isHydrated() || $questions === []) {
                    $validator->errors()->add(
                        'lesson',
                        'Lesson must be hydrated before submitting a QuickCheck.',
                    );

                    return;
                }

                $submitted = $this->input('answers');
                if (! is_array($submitted)) {
                    return;
                }

                $expectedIds = [];
                foreach ($questions as $question) {
                    if (! is_array($question) || ! isset($question['id'], $question['options']) || ! is_array($question['options'])) {
                        continue;
                    }

                    $questionId = (string) $question['id'];
                    $expectedIds[$questionId] = true;

                    if (! array_key_exists($questionId, $submitted)) {
                        $validator->errors()->add(
                            "answers.{$questionId}",
                            'Please select an answer for every QuickCheck question.',
                        );

                        continue;
                    }

                    $selected = $submitted[$questionId];
                    $maxIndex = count($question['options']) - 1;
                    if (! is_int($selected) || $selected < 0 || $selected > $maxIndex) {
                        $validator->errors()->add(
                            "answers.{$questionId}",
                            'Selected answer must be a valid option index.',
                        );
                    }
                }

                foreach (array_keys($submitted) as $submittedKey) {
                    $key = (string) $submittedKey;
                    if (! isset($expectedIds[$key])) {
                        $validator->errors()->add(
                            "answers.{$key}",
                            'Unknown QuickCheck question identifier.',
                        );
                    }
                }
            },
        ];
    }
}

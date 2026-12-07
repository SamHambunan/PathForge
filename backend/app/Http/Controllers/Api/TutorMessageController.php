<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lesson\StoreTutorMessageRequest;
use App\Http\Resources\TutorMessageResource;
use App\Models\Lesson;
use App\Services\LessonTutor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class TutorMessageController extends Controller
{
    public function index(Request $request, Lesson $lesson): JsonResponse
    {
        Gate::authorize('view', $lesson);

        $messages = $request->user()->tutorMessages()
            ->where('lesson_id', $lesson->id)
            ->orderBy('created_at')
            ->orderBy('id')
            ->get();

        return response()->json(['messages' => TutorMessageResource::collection($messages)]);
    }

    public function store(StoreTutorMessageRequest $request, Lesson $lesson, LessonTutor $tutor): JsonResponse
    {
        $messages = $tutor->exchangeMessages($request->user(), $lesson, $request->validated('message'));

        return response()->json(['messages' => TutorMessageResource::collection($messages)], 201);
    }
}

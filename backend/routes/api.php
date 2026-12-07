<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\LessonController;
use App\Http\Controllers\Api\ModuleController;
use App\Http\Controllers\Api\PlaygroundController;
use App\Http\Controllers\Api\QuickCheckController;
use App\Http\Controllers\Api\RoadmapController;
use App\Http\Controllers\Api\TutorMessageController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:60,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:60,1');

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/dashboard', DashboardController::class);

    Route::get('/roadmaps', [RoadmapController::class, 'index']);
    Route::post('/roadmaps/generate', [RoadmapController::class, 'generate']);
    Route::get('/roadmaps/{roadmap}', [RoadmapController::class, 'show']);
    Route::patch('/roadmaps/{roadmap}', [RoadmapController::class, 'update']);
    Route::delete('/roadmaps/{roadmap}', [RoadmapController::class, 'destroy']);

    Route::post('/roadmaps/{roadmap}/modules', [ModuleController::class, 'store']);
    Route::patch('/modules/{module}', [ModuleController::class, 'update']);
    Route::delete('/modules/{module}', [ModuleController::class, 'destroy']);
    Route::post('/modules/{module}/reorder', [ModuleController::class, 'reorder']);

    Route::post('/modules/{module}/lessons', [LessonController::class, 'store']);
    Route::get('/lessons/{lesson}', [LessonController::class, 'show']);
    Route::patch('/lessons/{lesson}', [LessonController::class, 'update']);
    Route::patch('/lessons/{lesson}/completion', [LessonController::class, 'updateCompletion']);
    Route::post('/lessons/{lesson}/quick-check', [QuickCheckController::class, 'store']);
    Route::get('/lessons/{lesson}/tutor/messages', [TutorMessageController::class, 'index']);
    Route::post('/lessons/{lesson}/tutor/messages', [TutorMessageController::class, 'store']);
    Route::delete('/lessons/{lesson}', [LessonController::class, 'destroy']);
    Route::post('/lessons/{lesson}/reorder', [LessonController::class, 'reorder']);

    Route::get('/playground/submissions', [PlaygroundController::class, 'index']);
    Route::post('/playground/review', [PlaygroundController::class, 'review']);
});

<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LessonController;
use App\Http\Controllers\Api\RoadmapController;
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
    Route::get('/roadmaps', [RoadmapController::class, 'index']);
    Route::post('/roadmaps/generate', [RoadmapController::class, 'generate']);
    Route::get('/roadmaps/{roadmap}', [RoadmapController::class, 'show']);

    Route::get('/lessons/{lesson}', [LessonController::class, 'show']);
    Route::patch('/lessons/{lesson}/completion', [LessonController::class, 'updateCompletion']);
});

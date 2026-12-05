<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\LearnerResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $learner = User::create($request->validated());
        $token = $learner->createToken('auth')->plainTextToken;

        return response()->json([
            'token' => $token,
            'learner' => new LearnerResource($learner),
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();
        $learner = User::where('email', $credentials['email'])->first();

        if (! $learner || ! Hash::check($credentials['password'], $learner->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        $token = $learner->createToken('auth')->plainTextToken;

        return response()->json([
            'token' => $token,
            'learner' => new LearnerResource($learner),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'learner' => new LearnerResource($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Logged out.',
        ]);
    }
}

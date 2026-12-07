<?php

namespace App\Services\Gemini;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Throwable;

class GeminiException extends RuntimeException
{
    public function __construct(
        public readonly int $statusCode,
        string $message,
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, $statusCode, $previous);
    }

    public static function invalidResponse(
        string $message = 'AI service returned an invalid response. Please retry.',
        ?Throwable $previous = null,
    ): self {
        return new self(502, $message, $previous);
    }

    public static function unavailable(
        string $message = 'AI service is temporarily unavailable. Please retry.',
        ?Throwable $previous = null,
    ): self {
        return new self(503, $message, $previous);
    }

    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
        ], $this->statusCode);
    }
}

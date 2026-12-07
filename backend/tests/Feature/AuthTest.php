<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_learner_can_register_and_receives_sanctum_token_and_profile(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => '  Ada Lovelace  ',
            'email' => 'Ada@Example.com',
            'password' => 'secret-pass-123',
        ]);

        $response->assertCreated()
            ->assertJsonStructure([
                'token',
                'learner' => ['id', 'name', 'email', 'created_at'],
            ])
            ->assertJsonPath('learner.name', 'Ada Lovelace')
            ->assertJsonPath('learner.email', 'ada@example.com')
            ->assertJsonMissingPath('learner.password')
            ->assertJsonMissingPath('learner.remember_token');

        $this->assertNotEmpty($response->json('token'));

        $user = User::where('email', 'ada@example.com')->first();
        $this->assertNotNull($user);
        $this->assertTrue(Hash::check('secret-pass-123', $user->password));
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_register_rejects_duplicate_email_and_invalid_input(): void
    {
        User::factory()->create(['email' => 'ada@example.com']);

        $this->postJson('/api/auth/register', [
            'name' => 'Ada',
            'email' => 'ADA@example.com',
            'password' => 'secret-pass-123',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        $this->postJson('/api/auth/register', [
            'name' => '',
            'email' => 'not-an-email',
            'password' => 'short',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_learner_can_login_and_fetch_profile(): void
    {
        $learner = User::factory()->create([
            'name' => 'Grace Hopper',
            'email' => 'grace@example.com',
            'password' => 'compiler-1952',
        ]);

        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'GRACE@example.com',
            'password' => 'compiler-1952',
        ]);

        $loginResponse->assertOk()
            ->assertJsonStructure([
                'token',
                'learner' => ['id', 'name', 'email', 'created_at'],
            ])
            ->assertJsonPath('learner.id', $learner->id)
            ->assertJsonPath('learner.email', 'grace@example.com');

        $token = $loginResponse->json('token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('learner.id', $learner->id)
            ->assertJsonPath('learner.name', 'Grace Hopper')
            ->assertJsonPath('learner.email', 'grace@example.com')
            ->assertJsonMissingPath('learner.password');
    }

    public function test_login_rejects_invalid_credentials(): void
    {
        User::factory()->create([
            'email' => 'grace@example.com',
            'password' => 'compiler-1952',
        ]);

        $this->postJson('/api/auth/login', [
            'email' => 'grace@example.com',
            'password' => 'wrong-password',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        $this->postJson('/api/auth/login', [
            'email' => 'unknown@example.com',
            'password' => 'compiler-1952',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);
    }

    public function test_logout_revokes_only_current_token_and_subsequent_me_returns_401(): void
    {
        $learner = User::factory()->create();
        $tokenA = $learner->createToken('session-a')->plainTextToken;
        $tokenB = $learner->createToken('session-b')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$tokenA)
            ->postJson('/api/auth/logout')
            ->assertOk()
            ->assertJson(['message' => 'Logged out.']);

        $this->assertDatabaseCount('personal_access_tokens', 1);

        $this->app->make('auth')->forgetGuards();

        $this->withHeader('Authorization', 'Bearer '.$tokenA)
            ->getJson('/api/auth/me')
            ->assertUnauthorized();

        $this->app->make('auth')->forgetGuards();

        $this->withHeader('Authorization', 'Bearer '.$tokenB)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('learner.id', $learner->id);
    }

    public function test_protected_routes_return_401_json_when_unauthenticated(): void
    {
        $this->get('/api/auth/me')
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'application/json')
            ->assertJson(['message' => 'Unauthenticated.']);

        $this->withHeader('Authorization', 'Bearer invalid-token-value')
            ->getJson('/api/auth/me')
            ->assertUnauthorized();

        $this->postJson('/api/auth/logout')
            ->assertUnauthorized();
    }

    public function test_cors_permits_configured_frontend_origin_and_blocks_unknown_origin(): void
    {
        $allowedOrigin = 'http://localhost:3000';

        $this->withHeaders([
            'Origin' => $allowedOrigin,
            'Access-Control-Request-Method' => 'GET',
        ])->options('/api/auth/me')
            ->assertHeader('Access-Control-Allow-Origin', $allowedOrigin);

        $blockedOrigin = 'https://untrusted.example';
        $blockedResponse = $this->withHeaders([
            'Origin' => $blockedOrigin,
            'Access-Control-Request-Method' => 'GET',
        ])->options('/api/auth/me');

        $allowOriginHeader = $blockedResponse->headers->get('Access-Control-Allow-Origin');
        $this->assertNotSame($blockedOrigin, $allowOriginHeader);
        $this->assertNotSame('*', $allowOriginHeader);
    }

    public function test_cors_normalizes_trailing_slash_in_frontend_url(): void
    {
        $original = getenv('FRONTEND_URL');
        putenv('FRONTEND_URL=https://pathforge.vercel.app/, http://localhost:3000/');
        $_ENV['FRONTEND_URL'] = 'https://pathforge.vercel.app/, http://localhost:3000/';

        try {
            $cors = require base_path('config/cors.php');
        } finally {
            if ($original === false) {
                putenv('FRONTEND_URL');
                unset($_ENV['FRONTEND_URL']);
            } else {
                putenv('FRONTEND_URL='.$original);
                $_ENV['FRONTEND_URL'] = $original;
            }
        }

        $this->assertSame(
            ['https://pathforge.vercel.app', 'http://localhost:3000'],
            $cors['allowed_origins'],
        );
    }
}

<?php

namespace App\Providers;

use App\Services\Gemini\FakeGeminiClient;
use App\Services\Gemini\GeminiClient;
use App\Services\Gemini\HttpGeminiClient;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(GeminiClient::class, function (Application $app): GeminiClient {
            if ($app->runningUnitTests() || config('services.gemini.fake')) {
                return new FakeGeminiClient;
            }

            return new HttpGeminiClient(
                apiKey: (string) config('services.gemini.api_key', ''),
                model: (string) config('services.gemini.model', 'gemini-2.5-flash'),
                baseUrl: (string) config('services.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'),
                timeout: (int) config('services.gemini.timeout', 30),
            );
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quick_check_attempts', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lesson_id')->constrained()->cascadeOnDelete();
            $table->jsonb('answers_json');
            $table->jsonb('results_json');
            $table->unsignedSmallInteger('score_percent');
            $table->unsignedSmallInteger('correct_count');
            $table->unsignedSmallInteger('total_questions');
            $table->timestamps();

            $table->index(['user_id', 'lesson_id', 'id'], 'qca_user_lesson_id_idx');
            $table->index(['lesson_id', 'id'], 'qca_lesson_id_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quick_check_attempts');
    }
};

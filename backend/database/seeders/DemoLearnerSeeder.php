<?php

namespace Database\Seeders;

use App\Enums\Track;
use App\Models\User;
use App\Services\Gemini\FakeGeminiClient;
use App\Services\LessonHydrator;
use App\Services\QuickCheckGrader;
use App\Services\RoadmapGenerator;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class DemoLearnerSeeder extends Seeder
{
    public function run(QuickCheckGrader $grader): void
    {
        DB::transaction(function () use ($grader): void {
            $demoPassword = 'PathforgeDemo2026!';
            $learner = User::firstOrCreate(['email' => 'demo@pathforge.example'], [
                'name' => 'Demo Learner',
                'password' => $demoPassword,
            ]);

            if (! $learner->wasRecentlyCreated) {
                if (! Hash::check($demoPassword, $learner->password)) {
                    throw new RuntimeException('demo@pathforge.example already belongs to another Learner. Seed the demo on the evaluation database.');
                }

                return;
            }

            $fake = new FakeGeminiClient;
            $roadmap = (new RoadmapGenerator($fake))->generate(
                $learner, 'Learn backend development fundamentals', Track::Backend,
            );
            $hydrator = new LessonHydrator($fake);
            [$passed, $weak] = $roadmap->modules->first()->lessons;
            $passed = $hydrator->hydrateIfNeeded($passed);
            $weak = $hydrator->hydrateIfNeeded($weak);
            $grader->gradeAndRecord($learner, $passed, array_column($passed->quickCheckQuestions(), 'correct_index', 'id'));

            $questions = $weak->quickCheckQuestions();
            $correctAnswers = intdiv(count($questions), 2);
            $weakAnswers = [];
            foreach ($questions as $index => $question) {
                $correct = $question['correct_index'];
                $weakAnswers[$question['id']] = $index < $correctAnswers
                    ? $correct
                    : ($correct + 1) % count($question['options']);
            }
            $grader->gradeAndRecord($learner, $weak, $weakAnswers);
        });
    }
}

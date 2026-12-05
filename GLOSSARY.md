# Domain Glossary

Use these exact terms across database tables, Laravel models, API JSON, and React components:

- **Learner**: Authenticated user account (`users` table).
- **Track**: High-level software engineering discipline (e.g., Backend, Web Development, DevOps).
- **Roadmap**: A personalized, editable multi-phase curriculum generated from a Learner's prompt (`roadmaps` table).
- **Module**: A phase or grouped section inside a Roadmap (`modules` table).
- **Lesson**: A 5–15 minute bite-sized study unit belonging to a Module, containing objectives, explanation, Mermaid diagram, annotated code, common pitfalls, and a QuickCheck (`lessons` table).
- **QuickCheck**: Short knowledge-check quiz embedded at the end of a Lesson (`quick_check_attempts` table).
- **PlaygroundSubmission**: Learner code written and submitted in the in-browser playground for execution and AI Code Review (`playground_submissions` table).
- **CodeReview**: Structured AI feedback on a PlaygroundSubmission covering correctness, readability, maintainability, and bugs.
- **TutorMessage**: A contextual chat turn between the Learner and the AI Personal Tutor tied to a specific Lesson (`tutor_messages` table).
- **WeakTopic**: Any Lesson where the Learner scored below 70% on a QuickCheck, surfaced on the Learner Dashboard for revision.
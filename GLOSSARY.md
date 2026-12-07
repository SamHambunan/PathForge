# Pathforge

Personalized software engineering learning platform that turns a learner's natural-language goal into an editable curriculum, bite-sized interactive lessons, in-browser coding practice with automated review, and contextual tutoring.

## Language

### Identity & Curriculum

**Learner**:
An authenticated person using Pathforge to generate curricula, study lessons, practice code, and track progress.
_Avoid_: User, student, account

**Track**:
A canonical software engineering discipline assigned to a **Roadmap** (Web Development, Mobile Development, Backend, Databases, Software Architecture, Cybersecurity, DevOps/Cloud, Systems Programming, or Software Testing/QA).
_Avoid_: Category, course, path

**Roadmap**:
A personalized, editable multi-phase curriculum belonging to a **Learner**, created from a single natural-language goal prompt and tagged with a **Track**.
_Avoid_: Syllabus, study plan, course

**Module**:
An ordered phase or grouped section inside a **Roadmap** that organizes related **Lessons**.
_Avoid_: Phase, chapter, section, unit

**Lesson**:
An ordered 5–15 minute study unit inside a **Module**. A **Lesson** is created as an outline entry when a **Roadmap** is generated and hydrated on first open with learning objectives, explanation, Mermaid diagram, annotated code example, common pitfalls, and a **QuickCheck**.
_Avoid_: Topic, article, page

### Assessment & Progress

**QuickCheck**:
A short multiple-choice knowledge check embedded at the end of a **Lesson**, scored deterministically out of 100%.
_Avoid_: Quiz, exam, test

**QuickCheckAttempt**:
A single graded submission of a **QuickCheck** by a **Learner**, recording submitted answers, percentage score, and per-question explanations.
_Avoid_: Quiz result, score log

**WeakTopic**:
Any **Lesson** whose most recent **QuickCheckAttempt** scored below 70%, surfaced on the **Learner** dashboard for revision and cleared once a newer attempt scores 70% or higher.
_Avoid_: Failed lesson, review item, low score

### Practice & Tutoring

**PlaygroundSubmission**:
A snapshot of JavaScript or Python code written by a **Learner** in the in-browser playground—optionally tied to a **Lesson**—along with its browser execution output and resulting **CodeReview**.
_Avoid_: Code snippet, run, exercise attempt

**CodeReview**:
Structured AI feedback attached to a **PlaygroundSubmission**, evaluating correctness, readability, maintainability, and potential bugs.
_Avoid_: Grading, critique, lint report

**TutorMessage**:
A single conversational turn between a **Learner** and the AI Personal Tutor, scoped to a specific **Lesson**.
_Avoid_: Chat message, prompt, reply

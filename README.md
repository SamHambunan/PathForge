# Pathforge — AI-Powered Personalized Software Engineering Academy

Pathforge turns a **Learner**'s natural-language goal prompt into an editable multi-phase **Roadmap** organized by canonical software engineering **Tracks**, complete with on-demand bite-sized **Lessons**, deterministic **QuickChecks**, and **WeakTopic** mastery tracking. Learners can execute JavaScript and Python directly in sandboxed browser Web Workers, request persisted Gemini **CodeReviews**, and ask follow-up questions in a **Lesson**-scoped AI Personal Tutor drawer.

## Features

### Learner Dashboard & WeakTopic Mastery

Track overall **Lesson** completion, jump straight into the next uncompleted **Lesson** in your current **Module**, and review recent **QuickCheckAttempts**. Any **Lesson** whose latest **QuickCheck** scores below 70% is automatically surfaced under **WeakTopics** and cleared once a subsequent attempt reaches 70% or higher.

![Learner Dashboard showing Current Module, Live Mastery Proof, and WeakTopics](docs/screenshots/01-dashboard.png)

### AI-Generated Editable Roadmaps

Generate a multi-**Module** **Roadmap** from a single learning goal across nine canonical **Tracks** (`Web Development`, `Mobile Development`, `Backend`, `Databases`, `Software Architecture`, `Cybersecurity`, `DevOps/Cloud`, `Systems Programming`, and `Software Testing/QA`). Rename the **Roadmap**, add or delete **Modules** and **Lessons**, and reorder entries cleanly with Up/Down controls.

![Editable Roadmap view with Track badge, Modules, and Lessons](docs/screenshots/02-roadmap.png)

### Bite-Sized Interactive Lessons

Each **Lesson** starts as a lightweight outline stub and hydrates on first open (then caches in the database) with learning objectives, markdown explanation, a sanitized Mermaid architecture/flow diagram, an annotated code example, common pitfalls, a coding exercise, and a multiple-choice **QuickCheck** whose answer keys remain hidden until graded.

![Hydrated Bite-Sized Lesson with Mermaid System Diagram and graded QuickCheck](docs/screenshots/03-lesson.png)

### In-Browser Coding Playground & AI CodeReview

Write and run JavaScript in a native browser Web Worker or Python via Pyodide (`v0.27.5` WebAssembly) inside a dedicated Web Worker with a 4-second execution timeout (`EXECUTION_TIMEOUT_MS = 4000`). Captured `stdout`/`stderr` and source snapshots can be submitted to Laravel for a persisted **PlaygroundSubmission** and structured Gemini **CodeReview** (overall score, correctness, readability, maintainability, bug findings, and next steps).

![Coding Playground with JavaScript execution output and structured AI CodeReview](docs/screenshots/04-playground-review.png)

### Contextual AI Personal Tutor

Open the slide-over **AI Personal Tutor** drawer directly inside any **Lesson** to ask follow-up questions and review persisted **TutorMessages** grounded in the active **Lesson**'s content.

![Lesson workspace with the AI Personal Tutor slide-over drawer open](docs/screenshots/05-ai-tutor.png)

## Tech Stack & Architecture

| Layer | Technologies |
| --- | --- |
| Frontend (`frontend/`) | Next.js `16.5.0` (App Router), React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.3`, Mermaid `^12.4.1`, DOMPurify `^3.5.1`, `react-markdown` `^10.1.0` + `remark-gfm` |
| In-Browser Execution | Native JavaScript Web Worker (`public/workers/js-runner.worker.js`), Pyodide `v0.27.5` Web Worker (`public/workers/py-runner.worker.js`) |
| Backend (`backend/`) | Laravel `13` (`^13.17`), PHP `^8.3` (`php:8.4-apache` in Docker), Laravel Sanctum `^4.0` (Bearer token auth), PHPUnit `12` |
| AI & Persistence | Google Gemini API (`gemini-2.5-flash` default, invoked strictly server-side), PostgreSQL (production) / SQLite (local default) |

```mermaid
flowchart LR
    Learner["Learner Browser"] --> NextApp["Next.js 16 Frontend (Vercel)"]
    Learner --> Workers["Client-Side JS / Pyodide Web Workers"]
    NextApp -->|"Authorization: Bearer + CORS"| LaravelAPI["Laravel 13 Sanctum API (Render)"]
    LaravelAPI --> DB[("PostgreSQL / SQLite")]
    LaravelAPI -->|"Server-Side HTTPS"| Gemini["Google Gemini API"]
```

Architecture & domain references:
- [GLOSSARY.md](GLOSSARY.md) — Canonical domain vocabulary (**Learner**, **Track**, **Roadmap**, **Module**, **Lesson**, **QuickCheck**, **QuickCheckAttempt**, **WeakTopic**, **PlaygroundSubmission**, **CodeReview**, **TutorMessage**)
- [ADR 0001: Laravel Sanctum Bearer Auth](docs/adr/0001-laravel-sanctum-bearer-auth.md)
- [ADR 0002: Client-Side Web Worker Playground Execution](docs/adr/0002-client-side-playground-execution.md)

## Local Development Setup

### Prerequisites

- PHP `8.3+` (with `pdo_sqlite` or `pdo_pgsql`) and Composer `2`
- Node.js `20+` and npm

### 1. Backend (`backend/`)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Configure `backend/.env` for local development (SQLite is the default in `.env.example`):

| Variable | Local Default / Purpose |
| --- | --- |
| `APP_URL` | `http://localhost:8000` |
| `FRONTEND_URL` | `http://localhost:3000` (comma-separated allowed CORS origins) |
| `DB_CONNECTION` | `sqlite` (or `pgsql` with `DB_URL` / `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) |
| `GEMINI_API_KEY` | Your Google Gemini API key (leave empty when `GEMINI_FAKE=true`) |
| `GEMINI_MODEL` | `gemini-2.5-flash` |
| `GEMINI_FAKE` | `false` (set `true` for offline deterministic development) |
| `GEMINI_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta` (optional override) |
| `GEMINI_TIMEOUT` | `30` (request timeout in seconds) |

Run migrations, seed the demo **Learner** (with a pre-generated **Roadmap**, hydrated **Lessons**, a passing **QuickCheck**, and a **WeakTopic**), and start the API server:

```bash
php artisan migrate
php artisan db:seed --class=DemoLearnerSeeder
php artisan serve
```

Seeded demo **Learner** credentials:
- **Email:** `demo@pathforge.example`
- **Password:** `PathforgeDemo2026!`

> [!TIP]
> **Offline / Zero-Quota Development (`GEMINI_FAKE=true`)**
> Set `GEMINI_FAKE=true` in `backend/.env` to bypass external Gemini API calls. `FakeGeminiClient` returns deterministic **Roadmaps**, hydrated **Lessons** (with Mermaid diagrams and **QuickChecks**), structured **CodeReviews**, and **AI Personal Tutor** responses so you can develop, seed data, and run tests completely offline.

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
cp .env.example .env.local
```

Configure `frontend/.env.local`:

| Variable | Local Value / Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` |
| `NEXT_PUBLIC_DEMO_ENABLED` | `true` to show the **Fill in demo credentials** button on `/login` (`false` in `.env.example`) |

Start the Next.js development server at `http://localhost:3000`:

```bash
npm run dev
```

## Verification

Run the repository's verification checks from their respective directories:

```bash
# Backend test suite (from backend/)
php artisan test

# Frontend typecheck and lint (from frontend/)
npx tsc --noEmit
npm run lint
```

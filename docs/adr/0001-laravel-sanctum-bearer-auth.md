# Laravel 13 API with Sanctum Bearer Tokens

The original project proposal specified Python/FastAPI with JWT authentication, and Laravel Sanctum defaults to cookie-based SPA sessions. We instead built the backend on Laravel 13 with Sanctum personal access tokens (`Authorization: Bearer`) and explicit CORS, because the team ships faster in Laravel and the Next.js frontend (`*.vercel.app`) and Laravel API (`*.onrender.com`) deploy on different root domains where third-party session cookies are blocked or fragile.

## Considered Options

- **Python + FastAPI with JWT**: Proposed initially, but slower for the 2-person team to deliver within a 3–4 day MVP window than Laravel's built-in ORM, migrations, validation, and testing stack.
- **Laravel Sanctum SPA stateful cookies**: Avoids browser token storage, but requires a shared custom root domain (`app.` + `api.`) and cross-site cookie configuration across Vercel and Render.
- **Next.js BFF proxy with HttpOnly cookies**: Eliminates CORS and keeps tokens out of client JS, but adds a proxy layer to maintain during a short sprint; can be introduced later without changing the Laravel API contract.

## Consequences

- Every protected API request carries an `Authorization: Bearer <token>` header; logout revokes the current personal access token server-side.
- Frontend must sanitize rendered AI markdown and Mermaid output carefully to minimize XSS exposure while bearer tokens live in browser storage.

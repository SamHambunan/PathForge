# Client-Side Web Worker Playground Execution

The original project proposal specified an isolated server-side sandbox container on Render to execute untrusted Learner code. For the MVP we execute JavaScript in a sandboxed browser Web Worker and Python via Pyodide (WebAssembly CPython) inside a Web Worker, while keeping structured CodeReview on the Laravel backend via Gemini, because Render's standard web services cannot safely run Docker-in-Docker and free third-party sandbox APIs introduce rate-limit and outage risk during live evaluation.

## Considered Options

- **Isolated Docker sandbox container on Render**: Strongest server-side isolation and multi-language ceiling, but requires separate container infrastructure and orchestration outside the 3–4 day MVP budget.
- **Managed sandbox API (e.g., Judge0 CE / RapidAPI) proxied by Laravel**: Avoids client WASM downloads, but adds external API keys, daily quota limits, and third-party availability risk during demos.
- **JavaScript-only execution with AI-only Python review**: Smallest frontend footprint, but prevents Learners from actually running Python code.

## Consequences

- Code execution incurs zero backend compute cost, zero external quota limits, and cannot compromise the Render API server.
- First Python run downloads and caches Pyodide (~10 MB) in the browser; workers enforce a hard execution timeout (3–5 seconds) by terminating runaway scripts.
- Captured browser stdout/stderr can be submitted alongside the code to Laravel for persisted PlaygroundSubmissions and Gemini CodeReviews.

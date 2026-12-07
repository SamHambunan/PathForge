# Issue tracker: Hybrid (GitHub Specs + Local Markdown Tickets)

This repo splits tracking by artifact type:

- **Specs** (`/to-spec`) live as **GitHub Issues** in `SamHambunan/PathForge` (using the `gh` CLI).
- **Implementation tickets** (`/to-tickets`) live as **local markdown files** under `.scratch/<feature-slug>/issues/` (gitignored).

## Specs (GitHub Issues)

Use the `gh` CLI for all spec issue operations.

- **Create a spec issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read a spec issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List spec issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`.
- **Comment on a spec issue**: `gh issue comment <number> --body "..."`.
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`.
- **Close a spec issue**: post the explanation with `gh issue comment <number> --body "..."`, then `gh issue close <number>`.

Infer the repo from `git remote -v`; `gh` does this automatically when run inside this repo (`SamHambunan/PathForge`).

File issues only into `SamHambunan/PathForge`. Never file into `mattpocock/skills`. Before the first `gh issue create` of a session, confirm the target with `gh repo view --json nameWithOwner`.

### Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests.)_

## Implementation Tickets (Local Markdown)

Implementation tickets live in `.scratch/` (one feature per directory, gitignored):

- Feature directory: `.scratch/<feature-slug>/`
- One file per ticket: `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` in dependency order (blockers first), never a single combined tickets file
- Reference the parent GitHub spec issue (e.g., `Parent: #<number>`) near the top of each ticket when derived from a GitHub spec
- Record blocking dependencies as a `Blocked by:` line near the top of each ticket (listing blocking ticket numbers/titles, or `None (can start immediately)`)
- Record ticket status as a `Status:` line near the top of each ticket (e.g., `ready-for-agent`, `in-progress`, `done`)
- Append comments and notes to the bottom of the file under a `## Comments` heading
- Do not close or modify the parent GitHub spec issue when publishing tickets

## When a skill says "publish to the issue tracker"

- **For a spec** (`/to-spec`): create a GitHub issue in `SamHambunan/PathForge` using `gh issue create`.
- **For implementation tickets** (`/to-tickets`): create one markdown file per ticket under `.scratch/<feature-slug>/issues/<NN>-<slug>.md` (creating the directories if needed).

## When a skill says "fetch the relevant ticket"

- If given a GitHub issue number (`#<n>`) or GitHub URL: read it via `gh issue view <number> --json number,title,body,labels,comments`.
- If given a local path or local ticket number under `.scratch/`: read the markdown file at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`.

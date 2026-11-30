<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project rules

- Every change ships with unit, API, integration and e2e tests as fits the change.
- Coverage must stay at or above 80% for lines, statements, functions and branches (`npm run test:coverage` enforces it).
- All e2e tests (`npm run test:e2e`) must pass before a PR is opened. Never skip or disable a test to get green.

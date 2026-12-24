<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project conventions

- **Decision log:** `DECISIONS.md` is the project's time capsule. When the
  user requests a feature, change, or design decision, append a dated
  entry quoting their words and noting anything that must not be undone.
  See the format at the bottom of that file.
- Verify changes with `npm run typecheck && npm run lint && npm run build`,
  then check `http://localhost:3001/?demo=1` (dev/start both use port 3001).
- Design and product rules live in `DESIGN.md`, `PRODUCT.md`, and
  `STRATEGY.md`; engineering handover context is in `HANDOVER.md`.

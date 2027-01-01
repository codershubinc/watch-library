# Archives — Agent Instructions (`AGENT.md`)

All AI agents working in this repository **must** read and follow every rule in [`./.agents/rules/`](./.agents/rules/).

## Mandatory Rule Enforcement
- **Core Repository Rules:** [`.agents/rules/archives-rules.md`](./.agents/rules/archives-rules.md)
  - Treat every rule marked **MUST** / **NEVER** as a hard constraint.
  - Before making changes, verify the task does not violate module boundaries, MongoDB collection preservation, auth guards, or verification steps.

## Task-Specific Guides
- **Integrate Games Archive:** [`.agents/instructions/integrate-games-archive.md`](./.agents/instructions/integrate-games-archive.md)
- **Architecture Overview:** [`doc/ARCHITECTURE.md`](./doc/ARCHITECTURE.md)
- **Extension Guide:** [`browser-extension/README.md`](./browser-extension/README.md)

## Quick Reference (Non-Negotiable)
1. **Preserve Watch data:** NEVER rename `COLLECTIONS.watch` (`'media_items'`) in [`src/core/db/collections.ts`](./src/core/db/collections.ts).
2. **Keep legacy API routes working:** Unversioned `/api/*` Watch routes must stay as 1-line compatibility aliases pointing to the same handlers as `/api/v1/watch/*`.
3. **Reuse shared platform code:** Always import DB, auth, CORS, pagination, and archive helpers from `@/core/*` — never duplicate them inside a domain module.
4. **Protect every endpoint:** Every public `GET` uses `guardReadOnly(req)`, every write (`POST`/`PUT`/`PATCH`/`DELETE`) uses `guardMutation(req)`, and every route exports `OPTIONS`.
5. **Respect domain isolation:** Keep domain models, DB code, indexes, handlers, and manifest inside `src/modules/<archive>/`, and keep `src/app/api/v1/<archive>/**/route.ts` as thin 1-line re-exports.
6. **Verify before finishing:** Run `npx tsc --noEmit` and `npm run build` (and clean up any generated `tsconfig.tsbuildinfo`). For `browser-extension/` changes, run `node --check` on modified JS files and `./browser-extension/build.sh`.
7. **Secrets & git safety:** Never read, print, or commit `.env` contents or `browser-extension/dist/`. Commit/push only when explicitly requested.

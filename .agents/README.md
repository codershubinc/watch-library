# `.agents/` Directory Index

Instructions and rules for AI agents working in the **Archives** repository.

## Structure
- **`rules/`** — Mandatory repository rules enforced by [`../AGENT.md`](../AGENT.md).
  - [`archives-rules.md`](./rules/archives-rules.md) — Architecture, MongoDB, auth/security, UI, browser extension, and verification rules.
- **`instructions/`** — Step-by-step integration playbooks for specific initiatives.
  - [`integrate-games-archive.md`](./instructions/integrate-games-archive.md) — Full blueprint for integrating the **Games Archive** module.

## Adding Future Guides
When integrating another archive (e.g., Music), add `instructions/integrate-<archive>-archive.md` following the same pattern and link it from `../AGENT.md`.

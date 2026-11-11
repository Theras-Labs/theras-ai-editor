---
inclusion: always
---

# Technology

- Language: TypeScript (strict). Package manager and runner: bun 1.3 (`bun run`, `bun test`).
- Monorepo: bun workspaces (`apps/*`, `packages/*`, `samples/*`).
- 3D: three.js with WebGPU types. Physics: Rapier (`@dimforge/rapier3d-compat`). Mesh queries: `three-mesh-bvh`.
- UI: React with Vite (`apps/editor`).
- AI server: `server` (port 4310). It holds the model keys. Never put a key in client code.

## Commands

- `bun run dev` starts the editor (port 8080).
- `bun run typecheck` checks the editor types. Run it before you finish a task.
- `bun run build` builds the editor.
- Tests for the editor are in `apps/editor/tests`.

## Rules

- Keep generated geometry in code (functions and shaders). Do not add model or image files.
- Do not add a timer, a poller or a retry loop that calls the database without a maximum interval. Ask first.
- Add a test for each generator rule that you change.

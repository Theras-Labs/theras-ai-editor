---
inclusion: always
---

# Structure

| Folder | Port | Role |
|---|---|---|
| `apps/orchestrator` | 4300 | Local entry point. Starts and switches the tools. |
| `apps/editor` | 8080 | The world editor: AI harness, library, game mode. |
| `apps/animation-editor` | 8081 | Animation graphs and clips. |
| `apps/vfx-editor` | none | VFX editor. |
| `server` | 4310 | AI server. Holds model keys, scans project folders. |
| `packages/*` | none | Runtime, editor core, geometry kernel, shared types. |
| `docs/plans` | none | Harness plan and measured results. |

## Where the AI harness lives (`apps/editor/src/lib/copilot`)

- `instant-path.ts`: Tier 0, place a library object with no model call.
- `director/brief.ts`: one model call that fills `submit_brief`.
- `director/generators/*`: the code that builds (city, river, architecture, interior, compose, object).
- `director/site.ts`: site records.
- `tool-declarations.ts`: editor tools for edits and game logic.

## Conventions

- Name the folder when you refer to a file or a port. A bare file name is not enough.
- Write documentation in short sentences with simple words. Do not use emoji.
- Commit on the branch that is already checked out. Do not change the git branch.

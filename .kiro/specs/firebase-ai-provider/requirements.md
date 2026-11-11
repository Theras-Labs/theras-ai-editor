# Requirements: Firebase AI Logic model provider

The editor (`apps/editor`) has three model providers in `src/lib/copilot/provider.ts`: `server`, `gemini` (the user's own key) and `codex`. This feature adds a fourth, `firebase`, that calls Gemini through Firebase AI Logic. The user does not handle a model API key in the browser. The project uses the public Firebase web config and, optionally, App Check.

## User story

As a creator, I want to use Gemini through Firebase AI Logic, so that I can run the AI harness without pasting an API key into the browser.

## Acceptance criteria

1. THE editor SHALL offer "Firebase AI Logic" as a provider in the settings dialog and in the prompt model picker.
2. WHEN the provider is `firebase` and the `VITE_FIREBASE_*` values are set, THE harness SHALL send requests through Firebase AI Logic and return text and tool calls in the same shape as the `gemini` provider.
3. IF the `VITE_FIREBASE_*` values are missing, THEN THE editor SHALL show that the provider is not configured and SHALL NOT send a request.
4. THE editor SHALL NOT download the Firebase SDK until a `firebase` request is made.
5. THE provider SHALL send the harness tool declarations as function declarations, and SHALL return each function call as a `CopilotToolCall`.
6. THE provider SHALL keep the raw model parts in `rawParts`, so a later turn can replay them.
7. WHEN the user aborts a request, THE provider SHALL throw an `AbortError`.
8. THE saved settings of an older version (no `firebase` key) SHALL load without error.

## Out of scope

- On-device inference.
- A server-side proxy. The `server` provider already covers a key on the server.

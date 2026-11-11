# Design: Firebase AI Logic model provider

## Files

| File (folder: `apps/editor/src`) | Change |
|---|---|
| `lib/copilot/firebase-provider.ts` | New. Implements `CopilotProvider.generateContent`. |
| `lib/copilot/firebase-config.ts` | New. Reads `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`. Returns `undefined` when one is missing. |
| `lib/copilot/gemini-provider.ts` | Export `convertMessages` and `convertToolDeclarations` so both providers share them. |
| `lib/copilot/types.ts` | Add `"firebase"` to `CopilotProviderId`. Add `firebase: { model: string }` to `CopilotSettings`. |
| `lib/copilot/settings.ts` | Default, clone, parse (old saved settings get the default), `isValidProvider`, `isCopilotConfigured`, `modelForStage`. |
| `lib/copilot/provider.ts` | Add the `firebase` case: `request-response`. |
| `app/hooks/useCopilot.ts` | Set the `firebase` model in `providerConfig`. |
| `components/editor-shell/CopilotSettingsDialog.tsx` | Add the option and a model select. |
| `components/editor-shell/PromptModelPicker.tsx` | Add the option and the "not configured" hint. |

## Flow

1. `createCopilotProvider("firebase")` returns the provider.
2. On the first request the provider loads `firebase/app` and `firebase/ai` with dynamic `import()`, calls `initializeApp(config)` and `getAI(app, { backend: new GoogleAIBackend() })`.
3. `getGenerativeModel(ai, { model, systemInstruction, tools: [{ functionDeclarations }], toolConfig })` builds the model. One model object per (model, system prompt) pair.
4. `generateContent(convertMessages(messages))` runs the request. The provider maps function calls to `CopilotToolCall` and stores `candidates[0].content.parts` as `rawParts`.
5. App Check is optional: when `VITE_FIREBASE_RECAPTCHA_SITE_KEY` is set, initialize it with token auto refresh off, so an idle page makes no network request.

## Network use

One request per model call. No timers, no polling and no retry loop. A failed request returns the error to the harness.

## Test plan

- Unit: `parseCopilotSettings` with an old saved value gives the default `firebase` model.
- Unit: the provider with a mocked SDK returns text, tool calls and `rawParts`.
- Unit: a missing config throws `not_configured` and makes no request.
- Manual: with real `VITE_FIREBASE_*` values, "add a lantern here" completes through the `firebase` provider.

## Reference

The setup of `getAI` and App Check follows the author's own project "momo" (`src/lib/ai/web.ts`).

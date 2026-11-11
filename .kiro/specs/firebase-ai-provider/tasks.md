# Tasks

- [ ] 1. Install the `firebase` package in `apps/editor` (`bun add firebase`)
- [ ] 2. Add `firebase-config.ts` that reads the `VITE_FIREBASE_*` values (requirement 3)
- [ ] 3. Export `convertMessages` and `convertToolDeclarations` from `gemini-provider.ts` (requirement 2, 5)
- [ ] 4. Write `firebase-provider.ts` with lazy SDK loading, function calls, `rawParts` and abort (requirements 2, 4, 5, 6, 7)
- [ ] 5. Add `"firebase"` to the provider id, the settings type, the defaults and the parser in `types.ts` and `settings.ts` (requirement 8)
- [ ] 6. Add the `firebase` case to `provider.ts` and the model to `useCopilot.ts` (requirement 2)
- [ ] 7. Add the option to `CopilotSettingsDialog.tsx` and `PromptModelPicker.tsx`, with the "not configured" hint (requirements 1, 3)
- [ ] 8. Write tests: old settings load, mocked provider returns text and tool calls, missing config makes no request
- [ ] 9. Run `bun run typecheck` and the new tests
- [ ] 10. Manual check with real `VITE_FIREBASE_*` values

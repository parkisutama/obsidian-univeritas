# T03 · F · workspace lifecycle test

## Assignment and starting state

- Agent: `/root/foundation_test`; role F (example/tests/docs); model: inherited Codex model.
- Owned files: `tests/workspace.test.ts` and this handoff only.
- Initial check: both owned files were absent. `src/main.ts` and `src/ui/Workspace.ts` were also absent initially and appeared during the task from the implementation owner. The surrounding monorepo already had unrelated modified and untracked files; they were left untouched.
- Target: mocked Obsidian lifecycle/command test, `pnpm exec vitest run tests/workspace.test.ts`, and `pnpm typecheck`.

## Progress and verification

- Added a Vitest Obsidian mock with `Plugin` and `ItemView` bases, and tests for view/command registration, creating a tab, reusing an existing view, and running the open command twice without creating another leaf.
- First test run exposed the missing `ItemView` export in the mock; added it. A follow-up assertion exposed the implementation's intended reuse path (reveal existing leaf without resetting its view state); updated the test accordingly.
- Final checks: `pnpm exec vitest run tests/workspace.test.ts` passed (4 tests); `pnpm typecheck` passed.

## Next step

- Integrator can review and include these files in T03. No unresolved test issue.

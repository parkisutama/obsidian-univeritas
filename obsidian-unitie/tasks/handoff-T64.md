---
title: Custom SVG handoff
---

# Custom SVG handoff

T64 covers plan tasks 4–5. Both tasks are committed on `feat/unitie-svg-icon` at `fc3774f` (sanitizer) and `0171214` (vault icon folder). The branch was merged into `docs/unitie-vault-mvp` at `da1c6f1`; the integrated tree with T63 passed `pnpm run verify` (54 files, 679 tests, coverage, build, artifacts and conformance).

## Completed

- Task 4: `src/platform/SvgIcon.ts` and `tests/svg-icon.test.ts` sanitize untrusted SVG into fresh markup and map the source `viewBox` proportionally into Obsidian's overwritten `0 0 100 100` frame with a `<g transform>` wrapper. Root transforms, dimensions, discarded subtrees and finite numeric values are covered.
- Task 5: `Dictionary.iconFolder` plus `src/platform/IconFolder.ts`, `src/ui/IconFolderForm.ts`, the Properties page form, import/export omission, main-process lifecycle wiring, docs and tests. The registry handles direct SVG children, `unitie-` slugs, skipped-file reports, the 500-icon limit, debounced vault events, missing folders, stale reads, and cleanup of only its own icons.
- Both plugin verifies passed: Unitie `pnpm run verify` (54 files, 662 tests, coverage, build, artifacts and conformance) and Unimian `pnpm run verify` (79 files, 1227 tests, coverage, build, artifacts and conformance).

## Native evidence

On desktop Obsidian 1.16.2, isolated profile and synthetic vault, using the built Unitie Task 4–5 tree combined with the T63 icon-editor source changes and built Unimian main:

- Picked Lucide `compass` and custom `unitie-qa-star` from note property rows; both rendered live on an open Unimian Map with `keep: untouched` preserved.
- Edited `Icons/QA Star.svg` from polygon to circle; the open Map marker refreshed without reload.
- Disabled Unitie: `getIcon("unitie-qa-star")` became `null`, the Map fell back to `lucide-map-pin` for the custom value while bare `compass` still resolved, and re-enabling restored the custom star.
- Settings popout showed **Properties → Custom icons**, the saved `Icons` folder, `1 icon added. 1 file skipped.`, and `Icons/Bad.svg: The SVG has an unsupported element: script.`
- Repeated picker selection and Map rendering at 320 px in `theme-dark`; both markers were inside the map after **Fit markers**.

Recorded in `docs/qa.md`. Still unchecked: Obsidian 1.14.4 desktop, mobile, Unimian Map in a popout window, and a screen reader. The maintainer chose to proceed to release without those remaining native checks.

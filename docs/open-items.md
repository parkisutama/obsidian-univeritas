---
title: "Open Items Register"
created: "2026-10-09T00:00:00+07:00"
tags:
  - engineering
  - obsidian-plugin
status: active
authority: record
owner: "Parkis Utama"
related:
  - "implementation-plan.md"
---

# Open Items Register

Items that came up during the standardization work and are deliberately left for a discussion after the last phase.
Nothing here blocks the current phase. Add an item when it appears; close it with a date and the outcome.

## Development-dependency advisories

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| DEP-01 | Unisastra | `braces` (high) through `stylelint` and `stylelint-config-standard-scss`; no patched release exists. | open; decided 2026-10-10 to wait for a patched release and watch it |
| DEP-02 | Unisastra | `@vue/server-renderer` (high) through `vitepress` 1.6.4, which pins an old Vite and Vue line. | closed 2026-10-10: VitePress removed with the documentation site |
| DEP-03 | Unisastra | `pnpm-workspace.yaml` overrides `js-yaml` and `vitepress>vite` as security patches; recheck whether they are still needed. | closed 2026-10-10: the two overrides existed for VitePress and went with it |
| DEP-04 | Unisastra | `@parcel/watcher` is allowed to run an install script; confirm which package needs it. | closed 2026-10-10: `@parcel/watcher` is the file watcher of `sass`; recorded in `pnpm-workspace.yaml` |
| DEP-05 | All | `obsidian@1.14.4` sits in `minimumReleaseAgeExclude`; remove the entry once the release is old enough. | closed 2026-10-10: exclusion removed in all three; installs pass |
| DEP-06 | All | TypeScript 7 is held back by stable `typescript-eslint` peer support; ESLint 10 is held back by plugins bundled with `eslint-plugin-obsidianmd`. Track [typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940). | open; `typescript-eslint` 8.72.2 requires TypeScript `<6.1.0`; on 2026-11-17 `pnpm peers check` showed ESLint 10 conflicts in `eslint-plugin-import`, `eslint-plugin-react`, and `@microsoft/eslint-plugin-sdl` |

## Lint and release template findings

Recorded 2027-01-01 from an audit of the Obsidian lint setup and the shared release template. These are discussion items; nothing was changed yet.

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| LNT-01 | Unimian, Unistoria | `eslint.config.mjs` treats `obsidianmd.configs.recommended` as an object, but it is an array in `eslint-plugin-obsidianmd` 0.4.2 and 0.6.0. The filter produces no rules, so `lint:obsidian` checks only `manifest.json` and `LICENSE`; `eslint --print-config src/main.ts` reports 0 `obsidianmd/*` rules. Fixing the config exposes 7 `no-static-styles-assignment` errors and 54 warnings in Unimian, and 14 warnings in Unistoria. Decide the shared config and how to handle the errors. | open; 2027-01-01 audit |
| LNT-02 | Unisastra, Unistoria | Tool versions still lag the standard (`eslint-plugin-obsidianmd` 0.4.2, `@eslint/json` 0.14.0, Biome 2.5.15, rumdl 0.2.78) and both use the old `PlainTextParser` deep import. Unisastra's explicit rule list and `ui/sentence-case` severity diverge from the 0.6 recommended config. Decide the upgrade and rule policy. | open; 2027-01-01 audit |
| LNT-03 | All | `templates/plugin/` has no shared `eslint.config.mjs`, and conformance does not verify that any `obsidianmd/*` rule is active. This let the silent no-op pass CI. Decide whether to ship the shared config and add an `eslint --print-config` assertion. | open; 2027-01-01 audit |
| LNT-04 | All | Plugin copies of `conformance/standard.test.mjs` have drifted from the template. Local `pnpm run conformance` passes in Unisastra and Unistoria although the template fails 2 and 3 checks, and Unimian's copy lacks the newer release checks. Decide how copies are synced and guarded. | open; 2027-01-01 audit |
| LNT-05 | Workspace | `.github/workflows/docs.yml` pins `rumdl@0.2.78`, while Unitie/Unimian and conformance use `0.3.x`. With 0.3.11, `docs/unisastra/for-users/install-unisastra.md` reports six `MD076` findings. Decide whether to bump the docs lint and fix the file. | open; 2027-01-01 audit |
| REL-01 | All | Release workflows drifted from `templates/plugin/.github/workflows/release.yml`. Unimian and Unistoria lack concurrency, the `main` guard, tag checkout and SHA verification; Unisastra uses a custom workflow with a fragile `GITHUB_SHA` check. Only Unitie matches the template. Decide the single standard and whether Unisastra's release-source script stays. | open; 2027-01-01 audit |
| REL-02 | Unistoria | `.release-please-manifest.json` holds `0.0.0`, but `release-please-config.json` lacks `"initial-version": "0.0.1"`. The next Release PR would propose `1.0.0` instead of `0.0.1`. | open; 2027-01-01 audit |
| REL-03 | All | Action pins in `templates/plugin/` lag the plugin repositories (`release-please-action` v5.0.0 vs v5.0.4, `pnpm/action-setup` v6.1.0 vs v6.1.1, `actions/setup-node` v7.1.0 vs v7.2.0). Dependabot runs only in plugins, so reapplying the template would downgrade actions. Decide how the master copies stay current. | open; 2027-01-01 audit |
| REL-04 | Workspace | The standard refers to stale facts: the new-plugin checklist names `obsidian-unistoria` as the conforming example even though it fails template conformance and has inactive lint; it says workflows are identical; it says only the publishing job has `contents: write` although the release-please job also needs it. `docs/implementation-plan.md` still says nothing is applied and describes draft releases. Decide the edits. | open; 2027-01-01 audit |
| REL-05 | All | Template Dependabot ignores only exact pins. Caret tool lines bounded by conformance (`eslint-plugin-obsidianmd` `^0.6`, `rumdl` `^0.3`, others) can still receive PRs that fail CI. Decide whether to ignore those lines or keep them as prompts to update the standard. | open; 2027-01-01 audit |

## Working arrangement

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| WRK-01 | Unistoria | Another session was working in the Unistoria checkout (`feature/space-management`, uncommitted changes) during Phase 6. Automated changes now go through worktrees under `.worktrees/`, so plugin checkouts in use are left alone. That branch needs `main` merged in: `main` gained the workflows, hooks, and version 0.0.1. | closed 2026-10-10: the space-management work was committed as three commits, rebased onto `main`, and merged as obsidian-unistoria#13 |
| WRK-02 | All | The plugin checkouts still sit on the commits they had before Phase 6; pull `main` when convenient. Run `pnpm install` afterwards so the Husky hooks are installed. | closed 2026-10-10: the three checkouts are on current `main` with hooks installed |
| WRK-03 | Unisastra | On 2026-10-11 the Unisastra checkout has 26 uncommitted deletions: all of `docs/en/` (status pages, archive, decision records, four specifications). Not made by the standardization work. About a dozen links in `docs/unisastra/` here point into that folder (about 40 before the index was shortened on 2026-10-11) and break if the deletion is committed without redirecting them. | open; 2026-10-11: the deletion is the maintainer's. The links here are redirected once the deletion is merged and the new locations are known; the cross-link check will report them |

## Errors and surprises met during the work

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| ERR-01 | Unisastra | The Markdown lint passed locally on Windows but failed in CI on three broken relative links. The local/CI difference is unexplained. | closed 2026-10-11: the three links had one `../` too few. Not case sensitivity and not the rumdl cache; rumdl 0.2.78 reports the error on Windows too. Original cause unknown; reopen if a local and CI lint result differ again |
| ERR-02 | Unisastra | pnpm 11 refused to reuse `node_modules` and asked to purge it. Gone after the move to pnpm 12; cause not investigated. | closed 2026-10-11: gone since pnpm 12; cause not investigated |
| ERR-03 | All | pnpm adds a too-new package version to `minimumReleaseAgeExclude` without asking. Decide whether to set `minimumReleaseAgeStrict`. | closed 2026-10-10: `minimumReleaseAgeStrict: true` in all three, checked by the conformance test |
| ERR-06 | Unistoria | One test timed out at 5 s once during a coverage run and passed on two reruns; which test was not captured. | closed 2026-10-11: not seen again; reopen if a test times out in CI |
| ERR-07 | All | release-please demoted and appended the placeholder heading of a non-empty `CHANGELOG.md`; fixed by starting the file empty. | closed 2026-10-09 |
| ERR-08 | All | release-please did not rebuild an open Release PR after the changelog seed was fixed; the stale one was closed and recreated. | closed 2026-10-09 |
| ERR-04 | Unisastra | Vitest 5 cannot resolve the types-only `obsidian` package even when mocked; worked around with a stub alias. | closed 2026-10-09 |
| ERR-05 | Unimian | `strict` surfaced one error: `settings` clashes with the property Obsidian's `Plugin` defines since 1.13. | closed 2026-10-09 |

## Not verified

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| VER-01 | All | Nothing changed since 2026-10-09 has been run inside Obsidian. Evidence so far is typecheck, lint, unit tests, and build only. | open |
| VER-02 | All | The plugins are declared for Obsidian 1.14.4 but have not been accepted natively on that version. | open |
| VER-03 | Unisastra | The five Electron regression scripts under `scripts/*.cjs` were not run after `electron` left the dependencies. | open |
| VER-04 | Unimian | `pnpm run dev` with `.env` loaded through `process.loadEnvFile` was not exercised. | open |
| VER-05 | Unisastra | The tab reformat touched 296 files; reviewed only through the automated gates. | open |
| VER-06 | All | Whether Obsidian itself rejects a vault path containing `..`. | open |
| VER-07 | Unisastra | Source comments say no code was ported from two `deathau` repositories that declare no license; not compared against upstream. Typewriter Mode, which Unisastra derives from, says it began as a fork of one of them. | closed 2026-10-10: compared with both death_au repositories. One fragment in `src/cm6/plugin.ts` (two user-event patterns and their combination) is identical to Typewriter Scroll and is now attributed and shipped with a notice; nothing else matched. Both upstreams declare MIT in `package.json` |
| VER-08 | Unimian | The relationship to `mmattia09/obsidian-project-manager` and that project's license. Checked: MIT, adapted in two files, already listed in `THIRD_PARTY_NOTICES.md`. | closed 2026-10-09 |
| VER-09 | All | Git history was scanned for secrets by pattern only, not with a dedicated tool. | closed 2026-10-10: gitleaks 8.30.1 scanned the full history of the four repositories. No secret found. Four hits in Unimian's first commit are enum names (`headerKey`) inside the bundled Markwhen timeline page, not keys |
| VER-11 | Unimian | The bundle target moved from es2018 to es2022; not loaded in Obsidian on desktop or mobile since. | open |
| VER-12 | All | `pnpm run deploy` and the `dev` vault copy were tested with temporary folders only, not against a real vault. | open |
| VER-13 | Unimian | The release workflow's zip step was rewritten for `dist/` and has not run. | open |
| VER-14 | Unimian | Biome applied safe fixes (import sorting, `import type`) across about 170 files; reviewed only through the automated gates. | open |
| VER-15 | Unimian | Notes created without a template now have frontmatter written by Obsidian's `stringifyYaml` (for example `start: 2026-01-01` instead of `start: "2026-01-01"`). Check that Bases views, the Properties panel, and the Gantt write-back read them the same way. | open |
| VER-16 | Unimian, Unistoria | The message shown to the user when a path with `..` is refused was not seen in Obsidian. | open |
| VER-17 | Unisastra | The legacy cursor migration was not run against a real pre-1.2.0 data folder. | open |
| VER-18 | All | `reuse lint` was not run; `REUSE.toml` and `LICENSES/` were written by hand. The REUSE tool is not part of the toolchain. | closed 2026-10-10: `reuse lint` run with `uvx`; all three repositories comply with REUSE 3.3 after marking text that only mentions the SPDX tag |
| VER-19 | Unisastra | File provenance was decided by git history: a file that traces back to the first commit is treated as derived from Typewriter Mode. Not compared with the upstream repository file by file. | closed 2026-10-10: every file compared with Typewriter Mode at the fork date (`templates/tools/provenance.mjs`). 109 files confirmed; six files that do not exist upstream and share nothing with it were re-marked as written for the plugin. The same comparison found six outliner files adapted from Obsidian Zoom, now attributed (obsidian-unisastra#24). Corrected 2026-10-11: one of the six re-marked files, `src/styles/editor/outliner/_index.scss`, matches Obsidian Zoom's `styles.css` and is attributed to it (obsidian-unisastra#25) |
| VER-20 | Unimian | Four stylesheets are attributed to Planner on the basis of shared section structure and class names, not a line comparison. | closed 2026-10-10: compared with Planner at the fork date. `swimlane.css` 95%, `common.css` 91%, `settings.css` 65%, `calendar.css` 29% shared; the attribution stands. The stylesheets written here share 21 to 27%, which is generic Obsidian CSS, and keep their own header |
| VER-21 | Unistoria | The native acceptance scripts under `scripts/native/` now start with two comment lines; not run since. | open |
| VER-22 | All | The release workflow's build, attestation, and upload jobs have not run; the 0.0.1 release is their first run. | open |
| VER-23 | All | That Obsidian lets a plugin version without its own `versions.json` entry inherit the nearest earlier entry. The release flow depends on it. | closed 2026-10-10: confirmed; the Versions reference says an entry is needed only when `minAppVersion` changes |
| VER-24 | All | Dependabot with pnpm 12 and the grouped configuration: one pull request appeared in Unistoria; behaviour over time not observed. | open |
| VER-25 | Unistoria | The space-management feature (Change folder dialog, following a renamed space folder, links after a move) has not been run in Obsidian; it will be part of 0.0.1. | open |
| VER-26 | Unisastra, Unimian | Links in the moved guides were rewritten by a script and checked by the Markdown lint on the plugin side only; the copies in this repository were not link-checked. | closed 2026-10-11: this repository has a Markdown lint configuration (`.rumdl.toml`) and passes it. Links to the plugin repositories were checked against their `main`: four were broken (two to a moved `DEVELOPMENT.md`, two placeholder URLs rewritten inside code spans by the move tool) and are fixed |
| VER-10 | All | Facts about Obsidian's rules (tag format, release assets, `fundingUrl`) are from memory and need checking against the current Obsidian documentation. | closed 2026-10-10: confirmed in Obsidian's developer documentation (Manifest, Versions, Submit your plugin): version is `x.y.z`, the release tag must match it, assets are `main.js`, `manifest.json`, optional `styles.css`, and `fundingUrl` is a string or an object |

## Decisions taken during the work, to confirm

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| DEC-01 | Unimian | New-note frontmatter uses `stringifyYaml` in a single write, not `processFrontMatter`. `processFrontMatter` needs the file to exist, so the note would be created empty and modified a moment later, which views see as two changes. `stringifyYaml` is the serializer `processFrontMatter` uses, and the one `NoteTemplateService` already used. | accepted 2026-10-10, final after check U3 to U5 in the native checklist |
| DEC-02 | Unimian, Unistoria | The path guard rejects only `..` segments. A leading slash is left to `normalizePath`, because users commonly type `/Folder` in settings. | accepted 2026-10-10 |
| DEC-07 | All | `versions.json` holds an entry only when `minAppVersion` changes, instead of one per release as first written in the standard. This removes a job that would have pushed to the Release PR. | accepted 2026-10-10; matches Obsidian's documentation |
| DEC-08 | All | The GitHub release is published at once and its files follow about two minutes later, rather than a draft release published after upload. | accepted 2026-10-10 |
| DEC-09 | All | `RELEASE_TOKEN` is optional. Without it the maintainer closes and reopens the Release PR to start CI. Creating the token is a maintainer action. | accepted 2026-10-10: close and reopen the Release PR for now; no token |
| DEC-10 | All | commitlint does not enforce subject case, so Dependabot's `Bump ...` titles pass. | accepted 2026-10-10 |
| DEC-11 | Unisastra | The GitHub Pages site and VitePress are removed; guides are plain Markdown in this repository. No site generator is chosen yet. | accepted 2026-10-10 |
| DEC-12 | Unistoria | The three space-management commits were squash-merged into one commit on `main`, because the repositories allow squash merges only. The individual commits remain visible in the pull request. | accepted 2026-10-11 |
| DEC-13 | Unisastra | The Typewriter Scroll notice is written by us from upstream's `package.json` (MIT, author death_au), because upstream publishes no license file. | accepted 2026-10-11 |
| DEC-14 | Unisastra | Attribution thresholds: a file is treated as adapted from an upstream when about a quarter or more of its statements also appear there, or when a distinctive block is identical. Files below that keep the earlier, more cautious header. Small files that only follow the upstream's class pattern are treated as written for the plugin. | accepted 2026-10-11. The comparison now ignores declaration modifiers and has a finer mode; see VER-19 and DEC-15 for what the first version missed |
| DEC-15 | Unimian | Two files credit Planner although the first comparison found almost nothing shared (`calendar/options.ts`, `swimlane/types.ts`). Read against Planner on 2026-10-11: `swimlane/types.ts` is lines 47 to 56 of `BasesKanbanView.ts`, and five options in `calendar/options.ts` come from `BasesCalendarView.ts`. The credit is correct and stays. Nine headers named `BasesSwimlaneView.ts`, which Planner does not have; they now name `BasesKanbanView.ts` (obsidian-unimian#18). | accepted 2026-10-11 |
| DEC-03 | Unisastra | No path guard was added: the plugin creates no vault files or folders. | accepted 2026-10-10 |
| DEC-04 | Unisastra | Unisastra is a fork of Typewriter Mode (MIT, Davis Riedel), which was not part of the earlier licensing analysis. The move to GPL-3.0-only went ahead because MIT allows it; 132 files keep `GPL-3.0-only AND MIT` with the upstream copyright. | accepted 2026-10-10 |
| DEC-05 | Unisastra | Upstream notice files moved from `licenses/` to `third-party-notices/` so `LICENSES/` can hold SPDX texts; the two names collide on Windows. The shipped folder is still `licenses/`. | accepted 2026-10-10 |
| DEC-06 | Unimian, Unistoria | Root configuration files such as `esbuild.config.mjs` have no SPDX header; they are covered by `REUSE.toml`. Unimian's derives from Planner's. | accepted 2026-10-10 |

## Documentation findings

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| DOC-01 | Unimian | `docs/specs/gantt.md` line 123: table rows without a header row (MD075). | closed 2026-10-11: the two rows are back in their table (obsidian-unimian#19) |
| DOC-02 | Unimian | `docs/specs/periodic-notes.md`: decisions numbered 14, 15, 13 out of order; other text refers to them by number (MD029). | closed 2026-10-11: decision 13 moved to numeric position; numbers unchanged (obsidian-unimian#19) |
| DOC-03 | Unimian | `docs/architecture/upstream-provenance.md` links to `../specs/code-quality-and-performance.md`, which does not exist (MD057). | closed 2026-10-11: the specification was split up; the link now points at `docs/specs/` (obsidian-unimian#19) |
| DOC-04 | Unimian | `docs/plans/license-compliance.md` uses bold text as headings (MD036). | closed 2026-10-11: the bold labels end with a colon (obsidian-unimian#19) |
| DOC-05 | Unisastra | Status logs, specs, ADRs, and archived documents still name `check:ci`; left as historical records. Decide whether to annotate them. | closed 2026-10-11: left as they are; historical records are not rewritten |
| DOC-06 | Unimian | `AGENTS.md` is titled "Copilot Custom Instructions", links Planner to the wrong repository URL, and has no `CLAUDE.md` router. | closed 2026-10-09 |
| DOC-08 | Unisastra | Six developer guides and `DEVELOPMENT.md` still describe the old release steps; each carries a note pointing to `CONTRIBUTING.md`. Rewrite them. | closed 2026-10-11: `DEVELOPMENT.md` rewritten; the retired release guides are replaced by `docs/plugin-development-workflow.md` (see DOC-11) |
| DOC-07 | All | Each plugin's `AGENTS.md` and `CONTRIBUTING.md` describe commands separately; consolidate the shared part into the workspace standard. | closed 2026-10-10: user and developer guides moved to this repository under `docs/unimian/` and `docs/unisastra/`; specifications and decision records stay with the code |
| DOC-09 | Unisastra, Unimian | The guides are written in Indonesian, including everything under `docs/unisastra/en/`. The standard says documentation is English first. Decide: translate, or rename the folders to say what they hold. | closed 2026-10-11: the three remaining Unisastra developer guides are rewritten in English; the user guides stay in Indonesian and the indexes say so; the `en/` level is gone |
| DOC-10 | Unisastra, Unimian | Duplicates: the plugin audit prompts (919 lines) are byte-identical in `docs/unimian/` and `docs/unisastra/en/reference/`; `troubleshooting.md` is identical in `en/for-users/` and `untuk-pengguna/`; the other `untuk-*` pages and the two guide indexes differ from their `en/` twins only in links. | closed 2026-10-11: the audit prompts are kept once as `docs/obsidian-plugin-audit-prompts.md`; the `untuk-*` folders are removed. The Indonesian features guide was the more complete copy and is the one kept |
| DOC-11 | Unisastra | Three guides describe the same retired release procedure (`commit-push-and-release`, `create-a-github-release`, `ship-a-change-from-branch-to-release`), and `release-gates`, `branching-conventions`, and `sdlc-for-this-plugin` repeat rules that now live in the standard and in `CONTRIBUTING.md`. Proposed: one workflow guide for all plugins here, and delete the six. | closed 2026-10-11: `docs/plugin-development-workflow.md` covers branch to release for all plugins; six Unisastra guides and the two setup guides (covered by `DEVELOPMENT.md`) are deleted |
| DOC-12 | Workspace | The Markdown lint of this repository runs by hand only; no CI and no hook. | closed 2026-10-11: `.github/workflows/docs.yml` runs rumdl on every push and pull request |
| DOC-13 | Workspace | The status paragraph of the engineering standard still says `draft` and that nothing in the migration backlog is applied; phases 0 to 6 are done. Review the status, the migration backlog, and the open decisions sections. | closed 2026-10-11: status is `active`; the migration backlog is replaced by the four things that remain; the open decisions are current |
| DOC-14 | Workspace | Links between this repository and the plugin repositories are checked by hand; the Markdown lint sees relative links only. | closed 2026-10-11: `templates/tools/check-cross-links.mjs` checks the links in both directions; the `Docs` workflow runs it on every push and weekly |
| DOC-15 | Unistoria | No guides in this repository yet; its README is the only user documentation. | closed 2026-10-11: `docs/unistoria/` holds an index and the user guide, moved from the plugin README |

## Coverage

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| COV-01 | Unisastra | Coverage ratchet starts at about 31%; most editor and UI code has no unit tests. | open; thresholds to be discussed in a separate session on test quality (maintainer, 2026-10-10) |
| COV-02 | Unimian | Coverage ratchet is at 18 to 26% while measured coverage is about 72%; raise the floor. | open; thresholds to be discussed in a separate session on test quality (maintainer, 2026-10-10) |

## Unitie adoption

The earlier “All” records cover the three original repositories.

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| WRK-04 | Unitie | Reconcile strict type and lint findings, source headers and the tracked stylesheet after parallel work merges. Check licensing of development references before publishing history. | open |
| TMP-09 | Unitie | [Extract the tracked folder](unitie-extraction.md), set the split bootstrap commit, configure GitHub and verify the first Release PR. | open; 2027-01-01: split repository and bootstrap configured (12c9bf3), tracked subtree removed and workspace switched; first Release PR not merged |
| VER-27 | Unitie | [Native acceptance](native-acceptance-checklists.md#unitie) of the distribution on 1.14.4 including mobile and popout. | open |

## Temporary states

| ID | Plugin | Item | State |
| --- | --- | --- | --- |
| TMP-01 | Unimian, Unisastra | Not installable from GitHub: the manifests name versions whose releases were deleted. Ends with the `0.0.1` release. | open |
| TMP-02 | Unistoria | `build` still copies to the configured vault, so every gate run writes there. Ends in Phase 3. | closed 2026-10-09 |
| TMP-05 | Unisastra | `release`, `ci`, and `validate:release-tag` scripts and `package.json` `obsidianMinAppVersion` remain until the Release PR workflow replaces them in Phase 6. | closed 2026-10-09 |
| TMP-06 | Unimian | `verify:artifacts` does not yet check version consistency; `versions.json` still maps the deleted 1.0.3 release. Both are settled with the reset to 0.0.1. | closed 2026-10-09 |
| TMP-07 | All | The Release PR `chore: release 0.0.1` is open and waits for the maintainer. CI has not run on it; close and reopen it, or set `RELEASE_TOKEN`. | open |
| TMP-08 | Unimian, Unisastra, Unistoria | Dependabot pull requests opened before the standardization are stale (some update packages that were removed). Close or let Dependabot rebase them. | closed 2026-10-10: five pre-standardization Dependabot pull requests closed |
| TMP-03 | All | Branch protection requires the current CI job names; they change in Phase 6 and the protection must be updated with them. Now `Verify`, `Test (Windows)`, `Commit messages`. | closed 2026-10-09 |
| TMP-04 | All | No tag ruleset yet; it is set together with release-please so the bot can still create tags. | open |

---
title: Contributing to Unitie
created: 2027-01-01T19:00:00+07:00
tags: [unitie, contributing]
status: active
authority: guide
owner: Parkis Utama
---

# Contributing to Unitie

Read the [engineering standard](https://github.com/parkisutama/obsidian-univeritas/blob/main/docs/obsidian-plugin-engineering-standard.md), the [product specification](Unitie.md) and the relevant [decisions](docs/decisions/).
Agents follow [AGENTS.md](AGENTS.md).

## Setup

Use Node.js 24 and pnpm 12.10.1. Run commands from the folder containing `manifest.json`.
In a standalone checkout run `pnpm install --frozen-lockfile`.
The pinned Husky checks for a local `.git` before installing hooks.
In a nested source folder use `pnpm install --ignore-scripts --frozen-lockfile` and run the checks manually.
GitHub only discovers workflows at the repository root.

## Commands

| pnpm run | Effect |
| --- | --- |
| `dev` | Watch TypeScript and CSS, rebuild into `dist/` and copy to the test vault when configured. |
| `build` | Bundle production JavaScript and CSS and copy the manifest into `dist/`. |
| `deploy` | Build once and copy the three artifacts. A missing destination fails. |
| `typecheck` | Check strict TypeScript in source, tests and tooling. |
| `lint`, `lint:obsidian`, `lint:md` | Check Biome formatting and rules, Obsidian rules and Markdown respectively. |
| `fix` | Apply Biome and rumdl fixes. Review the diff and preserve upstream snapshots. |
| `test`, `test:coverage` | Run Vitest, optionally with V8 coverage and minimum thresholds. Only raise thresholds. |
| `verify:artifacts` | Check the built files, banners, manifest, pinned API and version map. |
| `conformance` | Run the shared engineering checks, including checks on tracked paths. |
| `check` | Run typecheck, all three linters and tests. |
| `verify` | Run typecheck, all linters, tests with coverage, build, artifact verification and conformance. |
| `version:sync X.Y.Z` | Maintainer recovery helper for local version files. Creates no commit or tag. Release-please owns normal version changes. |

## Native acceptance

Copy `.env.example` to `.env` and set `OBSIDIAN_VAULT_PLUGIN_PATH` to an absolute path ending in `.obsidian/plugins/unitie` in a disposable vault.
The parent `plugins` directory must already exist.
Run `pnpm run deploy`, reload the plugin and follow the [native checklist](https://github.com/parkisutama/obsidian-univeritas/blob/main/docs/native-acceptance-checklists.md#unitie).
Record the exact app version, platforms, checks performed and gaps. See the [threat model](docs/threat-model.md) before testing writes.

## Change scope

Use one short-lived `<type>/<slug>` branch per change. Include regression tests and update the affected guide.
Use `fix(security)` or a `Security:` footer for security fixes.
Mark breaking changes with `!` or a `BREAKING CHANGE:` footer and describe migration.
Check command IDs, settings, property semantics, generated files, CSS, minimum app version and mobile support before classifying a change.

## Commits and pull requests

- Commits follow [Conventional Commits](https://www.conventionalcommits.org/) with these types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`, `revert`. A hook checks the message, and CI checks it again.
- Work on a short-lived branch and open a pull request. `main` accepts changes only through a pull request with green checks.
- Pull requests are squash-merged, so the **pull request title** becomes the commit on `main`. Write it as a Conventional Commit: `feat` and `fix` appear in the changelog and decide the next version.
- The pre-commit hook runs `pnpm run check`. Run `pnpm run verify` before pushing; CI runs the same command.
- Review comments use [Conventional Comments](https://conventionalcomments.org/) labels such as `issue`, `suggestion`, `question`, and `nitpick`.

## Releasing

Releases are automated with a human gate.

1. Every push to `main` updates one **Release PR** (`chore: release X.Y.Z`). It holds the next version in `package.json` and `manifest.json` and the new `CHANGELOG.md` section, both derived from the commits since the last release.
2. The maintainer reviews it: reword the changelog for readers, and for a minor or major release add the release record `docs/releases/X.Y.Z.md` from `docs/releases/TEMPLATE.md`. To release a different version than proposed, merge a commit whose body has the footer `Release-As: X.Y.Z`.
3. Merging the Release PR is the release decision. It creates the tag `X.Y.Z` (no `v` prefix) and the GitHub release; the workflow then runs `pnpm run verify`, attests the build, and attaches `main.js`, `manifest.json`, `styles.css`, and the plugin zip.

Before 1.0.0, a `feat` raises the patch number and a breaking change raises the minor number.

When `minAppVersion` changes, add `"X.Y.Z": "<new minAppVersion>"` to `versions.json` in the Release PR; `pnpm run verify` fails until it is there.

CI does not start by itself on the Release PR unless the repository secret `RELEASE_TOKEN` is set. Without it, push a commit to the Release PR branch or close and reopen the pull request.

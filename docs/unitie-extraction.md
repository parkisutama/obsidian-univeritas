---
title: Extract and release Unitie
created: 2027-01-01T19:00:00+07:00
tags: [unitie, release]
status: pending
authority: guide
owner: Parkis Utama
---

# Extract and release Unitie

Maintainer procedure. The shared repository still tracks Unitie. Its nested workflows cannot run here.

## 1. Finish integration

Merge the parallel work first. Fix strict TypeScript, lint and source provenance. Review the imported skills and their redistribution rights, especially `markdown-writing-portability`.
Move the source `styles.css` to `src/styles/index.css`, update the esbuild entry, the CSS paths in `color-picker.test.ts`, `object-page.test.ts` and the T53 handoff link, then ignore the old root output.
From the plugin directory, review upstream credits before using `node ../templates/tools/add-spdx-headers.mjs`.
Require a clean tracked tree, green `pnpm run verify` and a review of the full split history for secrets and private material before publication.

## 2. Split locally

From an empty scratch directory with Git subtree, Node 24 and pnpm 12.10.1, run these commands after integration reaches shared `main`.

```sh
set -eu
git clone --no-tags --branch main https://github.com/parkisutama/obsidian-univeritas.git workspace
git -C workspace subtree split --prefix=obsidian-unitie -b unitie-export HEAD
git clone --no-local --no-tags --single-branch -b unitie-export workspace unitie
cd unitie
git remote remove origin
git branch -m main
test "$(git rev-parse HEAD^{tree})" = "$(git -C ../workspace rev-parse main:obsidian-unitie)"
git log --oneline
bootstrap=$(git rev-parse HEAD)
node --input-type=module - "$bootstrap" <<'JS'
import {readFileSync, writeFileSync} from "node:fs";
const file = "release-please-config.json";
const config = JSON.parse(readFileSync(file));
config["bootstrap-sha"] = process.argv[2];
writeFileSync(file, JSON.stringify(config, null, "\t") + "\n");
JS
pnpm install --frozen-lockfile
pnpm run verify
git add release-please-config.json
git commit -m "feat: distribute Unitie as a standalone Obsidian plugin" -m "Release-As: 0.0.1"
```

The split rewrites commit IDs. The **split tip** excludes the imported history from the first changelog.
The setup commit above supplies a visible feature after that boundary. A hidden `chore` alone can produce no Release PR.

## 3. Configure GitHub

1. Create the empty public repository `parkisutama/obsidian-unitie` with no starter files. Allow only squash merges, using the PR title. Set Actions default permissions to read. Allow the pinned actions. Enable secret scanning, push protection, Dependabot alerts and private vulnerability reporting. Keep [immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases) off while assets are attached after publication.
2. Before pushing, create a fine-grained, expiring token for this repository only under an authorized maintainer account. Grant Contents, Issues and Pull requests read/write. Save it as the Actions repository secret `RELEASE_TOKEN`. Without it, allow Actions to create pull requests and close/reopen the Release PR to start CI. See [action permissions](https://github.com/googleapis/release-please-action#workflow-permissions).
3. Run `git remote add origin git@github.com:parkisutama/obsidian-unitie.git` then `git push -u origin main`. Confirm default branch `main`. Push no inherited tags.
4. When the first PR checks appear, protect `main` **before merging**. Require pull requests, up-to-date branches and the three GitHub Actions checks `Verify`, `Test (Windows)`, `Commit messages`. Enforce for administrators, disallow force pushes and deletion. A solo maintainer can require zero additional approvals.

## 4. Gate and verify 0.0.1

- Expect `chore: release 0.0.1`. The release manifest moves from `{".":"0.0.0"}` to `0.0.1`. Package and plugin versions already match. Check `versions.json` maps `0.0.1` to `1.14.4`. Edit the generated changelog for users. Record [native results](native-acceptance-checklists.md#unitie) and G3 approval in the PR. Only the maintainer squash-merges after green checks.
- Check tag `0.0.1` at the merge SHA, the build attestation, `main.js`, `manifest.json`, `styles.css` and `unitie.zip` with folder `unitie/`. Install the published files into a disposable vault. Fix failures forward. Never move a tag.
- After this first run, add two active [tag rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository) targeting `*.*.*`. Restrict creations with Always bypass only for the releasing actor (Repository admin for an owner PAT on a solo repository). Restrict updates and deletions separately without bypass. Confirm the token actor can create tags before the next merge.

## 5. Switch the shared workspace

Only after verifying the remote, remove the tracked subtree in a shared PR. Add `/obsidian-unitie/` to `.gitignore`, replace local links with GitHub links, update adoption status and add Unitie to the standalone excludes in `.rumdl.toml`.
Mirror the Unistoria checkout in `.github/workflows/docs.yml` with repository `parkisutama/obsidian-unitie` and path `obsidian-unitie`. Add that folder to `PLUGINS` in `templates/tools/check-cross-links.mjs`. Clone the standalone repository there after the transition and run the cross-link check.

// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama
// Adapted from parkisutama/obsidian-unistoria, scripts/verify-artifacts.mjs.

import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildLicenseBanner } from "./license-banner.mjs";
import { BUILD_ARTIFACTS } from "./vault-copy.mjs";
import { versionsMapProblem } from "./versions-map.mjs";

export const PLUGIN_ID = "unitie";
const LICENSED_ARTIFACTS = ["main.js", "styles.css"];

/** Returns a list of problems with the build output; an empty list means the build is shippable. */
export function verifyArtifacts({
	rootDir = process.cwd(),
	distDir = path.join(rootDir, "dist"),
} = {}) {
	const problems = [];
	const pkg = JSON.parse(readFileSync(path.join(rootDir, "package.json"), "utf8"));

	for (const artifact of BUILD_ARTIFACTS) {
		const artifactPath = path.join(distDir, artifact);
		if (!existsSync(artifactPath)) {
			problems.push(`${artifact}: missing`);
		} else if (statSync(artifactPath).size === 0) {
			problems.push(`${artifact}: empty`);
		} else if (LICENSED_ARTIFACTS.includes(artifact)) {
			const text = readFileSync(artifactPath, "utf8");
			if (!text.startsWith(buildLicenseBanner(pkg.version))) {
				problems.push(`${artifact}: missing or stale license banner`);
			}
		}
	}
	if (problems.length > 0) return problems;

	const built = readFileSync(path.join(distDir, "manifest.json"), "utf8");
	const manifest = JSON.parse(built);
	const versions = JSON.parse(readFileSync(path.join(rootDir, "versions.json"), "utf8"));

	if (manifest.id !== PLUGIN_ID)
		problems.push(`manifest.json: id is "${manifest.id}", expected "${PLUGIN_ID}"`);
	if (manifest.isDesktopOnly !== false) problems.push("manifest.json: isDesktopOnly must be false");
	if (manifest.version !== pkg.version) {
		problems.push(
			`manifest.json: version ${manifest.version} differs from package.json ${pkg.version}`,
		);
	}
	if (manifest.minAppVersion !== pkg.devDependencies.obsidian) {
		problems.push("manifest.json: minAppVersion must match the pinned Obsidian API");
	}
	if (readFileSync(path.join(rootDir, "manifest.json"), "utf8") !== built) {
		problems.push("dist/manifest.json differs from manifest.json");
	}
	const versionsProblem = versionsMapProblem(versions, manifest);
	if (versionsProblem !== null) problems.push(versionsProblem);
	return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const problems = verifyArtifacts();
	for (const problem of problems) console.error(`✗ ${problem}`);
	if (problems.length === 0) console.log("✓ Build artifacts verified");
	process.exit(problems.length > 0 ? 1 : 0);
}

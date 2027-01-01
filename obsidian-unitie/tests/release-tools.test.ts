// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Parkis Utama

import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { buildLicenseBanner } from "../scripts/license-banner.mjs";
import { syncVersion } from "../scripts/sync-version.mjs";
import { BUILD_ARTIFACTS, copyToVault, deployToVault } from "../scripts/vault-copy.mjs";
import { verifyArtifacts } from "../scripts/verify-artifacts.mjs";

const manifest = { id: "unitie", version: "0.0.1", minAppVersion: "1.14.4", isDesktopOnly: false };
let rootDir: string;
let distDir: string;

function write(file: string, value: unknown) {
	writeFileSync(path.join(rootDir, file), JSON.stringify(value));
}

function read(file: string) {
	return JSON.parse(readFileSync(path.join(rootDir, file), "utf8"));
}

beforeEach(() => {
	rootDir = mkdtempSync(path.join(process.cwd(), ".release-test-"));
	distDir = path.join(rootDir, "dist");
	mkdirSync(distDir);
	write("package.json", {
		version: manifest.version,
		devDependencies: { obsidian: manifest.minAppVersion },
	});
	write("manifest.json", manifest);
	write("dist/manifest.json", manifest);
	write("versions.json", { "0.0.1": "1.14.4" });
	for (const file of ["main.js", "styles.css"]) {
		writeFileSync(path.join(distDir, file), buildLicenseBanner(manifest.version));
	}
});

afterEach(() => rmSync(rootDir, { recursive: true, force: true }));

it("inherits the minimum until a release raises it", () => {
	syncVersion({ rootDir, version: "0.0.2" });
	expect(read("versions.json")).toEqual({ "0.0.1": "1.14.4" });
	write("manifest.json", { ...manifest, minAppVersion: "1.15.0" });
	syncVersion({ rootDir, version: "0.1.0" });
	expect(read("versions.json")).toEqual({ "0.0.1": "1.14.4", "0.1.0": "1.15.0" });
	expect(read("package.json").version).toBe("0.1.0");
	expect(read("manifest.json").version).toBe("0.1.0");
});

it("rejects prefixed versions and protects published map entries", () => {
	expect(() => syncVersion({ rootDir, version: "v1.0.0" })).toThrow(/prefix/);
	write("manifest.json", { ...manifest, minAppVersion: "1.15.0" });
	expect(() => syncVersion({ rootDir, version: "0.0.1" })).toThrow(/replace/);
	expect(read("versions.json")).toEqual({ "0.0.1": "1.14.4" });
});

it("detects an incomplete build or stale banner before deployment", () => {
	expect(verifyArtifacts({ rootDir })).toEqual([]);
	rmSync(path.join(distDir, "main.js"));
	writeFileSync(path.join(distDir, "styles.css"), buildLicenseBanner("0.0.2"));
	expect(verifyArtifacts({ rootDir })).toEqual([
		"main.js: missing",
		"styles.css: missing or stale license banner",
	]);
});

it("checks the shipped manifest against source, the API pin and versions map", () => {
	write("dist/manifest.json", { ...manifest, minAppVersion: "1.15.0" });
	const problems = verifyArtifacts({ rootDir }).join("\n");
	expect(problems).toContain("pinned Obsidian API");
	expect(problems).toContain("differs from manifest.json");
	expect(problems).toContain("versions.json assigns");
});

it("refuses an unset path, a different plugin, a missing parent or a partial build before writing", () => {
	const pluginDir = path.join(rootDir, "plugins", "unitie");
	const copy = (dir: string) => copyToVault({ pluginDir: dir, pluginId: "unitie", distDir });
	expect(() =>
		deployToVault({ envPath: path.join(rootDir, "absent"), pluginId: "unitie", distDir }),
	).toThrow(/not set/);
	expect(() => copy(pluginDir)).toThrow(/plugins directory/);
	expect(() => copy(path.join(rootDir, "unitie"))).toThrow(/plugins directory/);
	mkdirSync(path.dirname(pluginDir));
	expect(() => copy(path.join(rootDir, "plugins", "other"))).toThrow(/plugin ID/);
	rmSync(path.join(distDir, "styles.css"));
	expect(() => copy(pluginDir)).toThrow(/styles.css/);
	expect(existsSync(pluginDir)).toBe(false);
});

it("copies only the three artifacts to the configured test folder", () => {
	const pluginDir = path.join(rootDir, "plugins", "unitie");
	mkdirSync(path.dirname(pluginDir));
	const envPath = path.join(rootDir, "test-config");
	writeFileSync(envPath, `OBSIDIAN_VAULT_PLUGIN_PATH='${pluginDir}'\n`);
	write("dist/unrelated.json", {});
	expect(deployToVault({ envPath, pluginId: "unitie", distDir })).toBe(pluginDir);
	expect(readdirSync(pluginDir).sort()).toEqual([...BUILD_ARTIFACTS].sort());
});

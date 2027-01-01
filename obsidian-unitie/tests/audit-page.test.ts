// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({ setIcon: () => {} }));

import type { AuditFinding } from "../src/domain/Audit";
import { groupFindings } from "../src/ui/AuditPage";

describe("audit findings", () => {
	it("groups by property, ordered by kind of problem, with note counts", () => {
		const findings: AuditFinding[] = [
			{ kind: "unused-property", key: "owner" },
			{ kind: "unknown-key", path: "a.md", key: "topic" },
			{ kind: "unknown-key", path: "b.md", key: "topic" },
			{ kind: "unknown-value", path: "a.md", key: "status", value: "draft" },
			{ kind: "missing-documentation", scope: "object", id: "p", name: "Project" },
		];

		expect(
			groupFindings(findings).map((group) => [group.title, group.lines.map((line) => line.text)]),
		).toEqual([
			["topic · 2 notes", ["a.md", "b.md"]],
			["status · 1 note", ["draft · a.md"]],
			["Project", ["Project"]],
			["owner", ["owner"]],
		]);
	});
});

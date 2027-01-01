import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({}));

import type { AuditFinding } from "../src/domain/Audit";
import { groupFindings } from "../src/ui/AuditPage";

describe("audit findings", () => {
  it("groups by problem and property, largest first, with readable titles", () => {
    const findings: AuditFinding[] = [
      { kind: "unused-property", key: "owner" },
      { kind: "unknown-key", path: "a.md", key: "topic" },
      { kind: "unknown-key", path: "b.md", key: "topic" },
      { kind: "unknown-value", path: "a.md", key: "status", value: "draft" },
      { kind: "missing-documentation", scope: "object", id: "p", name: "Project" },
    ];

    expect(groupFindings(findings)).toEqual([
      { title: "Property not in the dictionary: topic (2)", lines: ["a.md", "b.md"], unknownKey: "topic" },
      { title: "Property not used by any schema: owner (1)", lines: ["owner"] },
      { title: "Unlisted value: status (1)", lines: ["draft · a.md"] },
      { title: "Missing description: Project (1)", lines: ["Project"] },
    ]);
  });
});

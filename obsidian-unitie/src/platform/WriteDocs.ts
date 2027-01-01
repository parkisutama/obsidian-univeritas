import { normalizePath, TFile, type DataAdapter, type Vault } from "obsidian";
import type { DocumentationPage } from "../domain/Markdown";
import { documentationPath, outputPolicy } from "../domain/OutputPolicy";

async function digest(content: string): Promise<string> {
  const data = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return Array.from(new Uint8Array(data), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function knownOutputs(adapter: DataAdapter, manifest: string): Promise<Map<string, string>> {
  if (!(await adapter.exists(manifest))) return new Map();
  const raw: unknown = JSON.parse(await adapter.read(manifest));
  if (!Array.isArray(raw)) throw new Error("Could not validate Unitie's documentation manifest.");
  const result = new Map<string, string>();
  for (const item of raw) {
    if (!Array.isArray(item) || typeof item[0] !== "string" || typeof item[1] !== "string" || !/^[a-f0-9]{64}$/.test(item[1])) {
      throw new Error("Could not validate Unitie's documentation manifest.");
    }
    result.set(item[0], item[1]);
  }
  return result;
}

export async function writeDocumentation(
  vault: Vault,
  pluginDirectory: string,
  folder: string,
  pages: readonly DocumentationPage[],
  copyOnConflict: boolean,
): Promise<{ written: string[]; conflicts: string[] }> {
  const locations = pages.map((page) => normalizePath(documentationPath(folder, page.filename)));
  const manifest = normalizePath(`${pluginDirectory}/documentation.json`);
  const outputs = await knownOutputs(vault.adapter, manifest);
  const written: string[] = [];
  const conflicts: string[] = [];
  // SHA-256 is computed before Vault.process. The callback compares the exact text
  // that was hashed, so edits between inspection and writing still abort.
  const segments = normalizePath(folder).split("/");
  for (let depth = 1; depth <= segments.length; depth++) {
    const path = segments.slice(0, depth).join("/");
    if (!(await vault.adapter.exists(path))) await vault.createFolder(path);
  }

  for (const [index, page] of pages.entries()) {
    let path = locations[index];
    const existing = vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
      const original = await vault.read(existing);
      if (outputPolicy(await digest(original), outputs.get(path)) === "replace") {
        if (original !== page.markdown) {
          await vault.process(existing, (current) => {
            if (current !== original) throw new Error(`Documentation changed during generation: ${path}`);
            return page.markdown;
          });
        }
      } else {
        conflicts.push(path);
        if (!copyOnConflict) continue;
        const stem = path.slice(0, -3);
        let sequence = 1;
        do { path = `${stem}-copy-${sequence++}.md`; } while (await vault.adapter.exists(path));
        await vault.create(path, page.markdown);
      }
    } else {
      if (await vault.adapter.exists(path)) {
        conflicts.push(path);
        continue;
      }
      await vault.create(path, page.markdown);
    }
    written.push(path);
    outputs.set(path, await digest(page.markdown));
    await vault.adapter.write(manifest, JSON.stringify([...outputs]));
  }
  return { written, conflicts };
}

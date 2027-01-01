import { normalizePath, type Vault } from "obsidian";

export async function createNote(vault: Vault, path: string, markdown: string) {
  const segments = path.trim().split("/");
  if (segments.some((segment) => !segment.trim() || segment.startsWith(".") || /[\\:*?"<>|\r\n]/.test(segment))) {
    throw new Error("Enter a valid vault-relative note path.");
  }
  const relative = segments.join("/");
  const target = normalizePath(relative.endsWith(".md") ? relative : `${relative}.md`);
  if (await vault.adapter.exists(target)) throw new Error("A file already exists at this path.");
  for (let depth = 1; depth < segments.length; depth++) {
    const folder = normalizePath(segments.slice(0, depth).join("/"));
    if (!(await vault.adapter.exists(folder))) await vault.createFolder(folder);
  }
  return vault.create(target, markdown);
}

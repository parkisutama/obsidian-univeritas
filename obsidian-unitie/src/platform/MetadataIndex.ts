import { TFile, type App } from "obsidian";

export interface MetadataEntry {
  path: string;
  frontmatter: Record<string, unknown>;
}

export async function scanMetadata(
  app: App,
  onProgress: (completed: number, total: number) => void,
  signal: AbortSignal,
  /** Called for a file whose properties could not be read, so the result does not cover it. */
  onMissed: (path: string) => void = () => {},
): Promise<MetadataEntry[]> {
  if (signal.aborted) throw signal.reason ?? new DOMException("The metadata scan was aborted.", "AbortError");

  const files = [...app.vault.getMarkdownFiles()];
  const total = files.length;
  const entries: MetadataEntry[] = [];

  for (let completed = 0; completed < total; completed++) {
    if (completed > 0 && completed % 100 === 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    if (signal.aborted) throw signal.reason ?? new DOMException("The metadata scan was aborted.", "AbortError");

    const file = files[completed];
    const path = file.path;
    let read = false;
    try {
      // A file can be renamed or deleted after getMarkdownFiles() returns.
      const current = app.vault.getAbstractFileByPath(path);
      if (current === file && current instanceof TFile && current.extension === "md") {
        // No cache at all means Obsidian has not indexed the file yet.
        const cache = app.metadataCache.getFileCache(current);
        const frontmatter = cache?.frontmatter;
        // Recheck after reading the cache so a concurrent rename cannot publish a stale path.
        const unchanged = current.path === path && app.vault.getAbstractFileByPath(path) === current;
        read = unchanged && !!cache;
        if (unchanged && frontmatter && typeof frontmatter === "object" && !Array.isArray(frontmatter)) {
          entries.push({ path, frontmatter: { ...frontmatter } });
        }
      }
    } finally {
      if (!read) onMissed(path);
      onProgress(completed + 1, total);
    }

    // Allow cancellation between entries, including after progress callbacks.
    if (signal.aborted) throw signal.reason ?? new DOMException("The metadata scan was aborted.", "AbortError");
  }

  return entries;
}

---
title: Unitie threat model
created: 2027-01-01T19:00:00+07:00
tags: [unitie, security]
status: active
authority: guide
owner: Parkis Utama
---

# Unitie threat model

A synced vault or pasted package can contain hostile data. Protect note text, frontmatter, the dictionary and its backups, generated documentation and files outside the vault.
Assume one active writer. A revision check cannot serialize simultaneous writes from offline devices.

| Boundary | Failure to test | Required behavior |
| --- | --- | --- |
| Clipboard JSON, settings, snapshots and backups | Malformed data, duplicate IDs, unresolved references or stale revisions | Validate before use. Preview merges, stop on conflicts and retain the last good snapshot. Never infer IDs from labels. |
| Note names, documentation folders and revision IDs | Absolute paths, traversal, invalid segments or existing files | Reject unsafe input before writes. Create only inside the intended folder. Never overwrite a note on creation. |
| Frontmatter, templates and generated guides | Unexpected YAML, stale previews or manual edits | Serialize safely, preserve unrelated keys and bodies, recheck content before replacement and offer a separate copy on conflict. |
| Labels, option colors, icons and Bases cells | Markup injection, arbitrary CSS or a stale view targeting the wrong file | Render text with DOM helpers, restrict style values, verify the target and write only after a choice. |
| Vault SVG icon files | Malformed or oversized XML, active content, event handlers, embedded or external references, unsafe attributes, excessive file sizes or counts | Parse as XML, reject invalid documents and active content, and build fresh SVG markup from allowlisted drawing elements and validated attributes. Limit each file to 32,768 UTF-8 bytes and one folder to 500 icons; report skipped files and never pass source markup through to Obsidian's icon registry. |
| Optional Templater integration | A template runs code, moves a file or fails midway | Use trusted templates only. Preview without execution. Report partial writes and preserve the resulting file. |
| Exports and metadata API | Sensitive descriptions leave the vault through a copied package or another plugin | Review exports before sharing. Treat other installed plugins as trusted code. The API is read-only. |

Exercise failure paths in a disposable vault. Include two windows, a failed save, a damaged snapshot and recovery from a known backup.
Review [storage](decisions/001-storage.md), [identity](decisions/002-identity.md) and [native evidence](qa.md).
Report vulnerabilities through the [security policy](../SECURITY.md).

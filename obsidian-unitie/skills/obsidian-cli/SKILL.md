---
name: obsidian-cli
description: Use the `obsidian` CLI to interact with a running Obsidian instance (create/read/append notes, search, manage properties and tags, plugin development). Requires Obsidian to be open on the same machine the command runs on.
---

# Obsidian CLI

Sourced from [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills)/skills/obsidian-cli, unchanged. Use the `obsidian` CLI to interact with a running Obsidian instance. Requires Obsidian to be open.

> **Catatan penting untuk vault ini:** skill ini hanya berguna kalau
> perintah `obsidian ...` dijalankan **di komputer yang sama** dengan
> aplikasi Obsidian yang sedang terbuka dan membuka checkout/vault ini.
> Lokasi checkout dan nama folder vault dapat berbeda pada setiap komputer.
> Kalau agent bekerja dari lingkungan cloud/terpisah tanpa akses shell ke
> komputer itu, gunakan pembacaan/penulisan berkas langsung (device bridge,
> atau akses filesystem biasa) alih-alih skill ini — CLI ini tidak
> menggantikan cara baca/tulis berkas `.md`/`.base` yang sudah dijelaskan
> di `AGENTS.md`.

## Command reference

Run `obsidian help` to see all available commands (always up to date). Full docs: https://help.obsidian.md/cli

## Syntax

**Parameters** take a value with `=`; quote values with spaces:
```bash
obsidian create name="My Note" content="Hello world"
```
**Flags** are boolean switches with no value:
```bash
obsidian create name="My Note" silent overwrite
```
For multiline content use `\n` for newline and `\t` for tab.

## File targeting

Most commands accept `file` or `path`; without either, the active file is used.
- `file=<name>` — resolves like a wikilink (name only)
- `path=<path>` — exact vault-root-relative path, e.g. `folder/note.md`

## Vault targeting

Commands target the most recently focused vault by default. Use `vault=<name>` as the first parameter to target a specific vault:
```bash
obsidian search query="test"
```

## Common patterns

```bash
obsidian read file="My Note"
obsidian create name="New Note" content="# Hello" template="Template" silent
obsidian append file="My Note" content="New line"
obsidian search query="search term" limit=10
obsidian daily:read
obsidian daily:append content="- [ ] New task"
obsidian property:set name="status" value="done" file="My Note"
obsidian tasks daily todo
obsidian tags sort=count counts
obsidian backlinks file="My Note"
```

Use `--copy` on any command to copy output to clipboard. Use `silent` to prevent files from opening. Use `total` on list commands to get a count.

## Plugin development

### Develop/test cycle

1. **Reload** after code changes: `obsidian plugin:reload id=my-plugin`
2. **Check for errors**: `obsidian dev:errors` — if errors appear, fix and repeat from step 1
3. **Verify visually**: `obsidian dev:screenshot path=screenshot.png` or `obsidian dev:dom selector=".workspace-leaf" text`
4. **Check console output**: `obsidian dev:console level=error`

### Additional developer commands

```bash
obsidian eval code="app.vault.getFiles().length"          # run JS in app context
obsidian dev:css selector=".workspace-leaf" prop=background-color   # inspect CSS
obsidian dev:mobile on                                      # toggle mobile emulation
```

Run `obsidian help` for additional developer commands including CDP and debugger controls.

## References

- Source: [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills)/skills/obsidian-cli
- Full docs: https://help.obsidian.md/cli

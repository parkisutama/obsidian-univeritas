---
title: Unitie
created: 2027-01-01T19:00:00+07:00
tags: [unitie, obsidian-plugin]
status: active
authority: guide
owner: Parkis Utama
---

# Unitie

[Bahasa Indonesia](README.id.md)

Define shared properties, compose object schemas and generate Markdown guides for an Obsidian vault.
Notes use ordinary frontmatter and stay readable in Bases with Unitie disabled.

## Install from source

Use Obsidian 1.14.4 or later. For a local build with Node.js 24 and pnpm 12.10.1, run the following in the plugin folder.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
```

Copy `main.js`, `manifest.json` and `styles.css` **from `dist/`** to `.obsidian/plugins/unitie/` in a test vault.
Reload Obsidian and enable Unitie under Community plugins.
See [Contributing](CONTRIBUTING.md) for watch mode, deployment and verification.

## Use Unitie

1. Open **Settings → Unitie → Properties**. Define a key, its meaning, the allowed values, colors and icons.
2. In **Objects**, combine properties into a schema and save a Markdown template.
3. Preview conflicts in **Create note** before writing. Use **Link or create object** in the editor to link an existing note or create one.
4. Pick values in the note properties or use **Set property value** in source mode or on mobile. Inspect badges in Bases Table, Cards and List views.
5. Use **Data quality** to inspect metadata, **Packages** to exchange Unitie JSON and **Docs** to generate Markdown guides.

For custom icons, put SVG files directly in one vault folder and select it under **Properties → Custom icons**. Unitie registers up to 500 direct SVG children, names each `unitie-` followed by the lowercased file name with runs outside `a-z0-9` replaced by hyphens, and reports skipped files (over 32 KB, unsafe, unreadable, duplicate names, or beyond the limit). The folder path stays local to the vault and is not exported in packages. Custom icon names are plain text in notes and fall back to unknown names when Unitie is disabled. Dictionaries using the `icon` editor need this version on every synced device, because older Unitie versions reject unknown editors.

Avoid running Pretty Properties or Objects on the same surfaces. Other plugins can read definitions through the optional [metadata API](docs/metadata-api.md).

## Data and recovery

Unitie makes no network requests and collects no telemetry. Review packages before copying them outside the vault.
Only run trusted Templater templates. They execute through a separate plugin.

Use one writer at a time and wait for sync before switching devices. On conflict, copy any draft you need and reload Unitie.
Snapshots and backups live in the plugin directory. Disable Unitie and preserve the damaged file before restoring a known good backup.
Regeneration replaces only unchanged output. Choose a separate copy to keep manual edits.

## Stability and license

Before 1.0.0 the public contract may change in any release. Features raise the patch version and breaking changes raise the minor version.
See [QA evidence](docs/qa.md), [security reporting](SECURITY.md), [GPL-3.0-only](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

---
title: Icon property design
created: 2027-01-01
tags: [unitie, unimian, icons]
status: approved
---

# Icon property

## Intent

Let a note choose its own icon, so each place on Unimian's Map can have its own shape without registering every icon as a value option.
The purpose is our reading of the request. The maintainer approved the design that stated it.

## Goals

1. Unitie gains an `icon` editor on `text` storage. Values are plain icon names, such as `icon: coffee`.
2. Unimian's Map gains **Icon by**, separate from **Style by**.
3. Unitie can add icons from one vault folder of SVG files.

Deliver in that order. Steps 1 and 2 use only the Lucide icons that ship with Obsidian and are useful without step 3.

## Non-goals

- No icon pack downloads, bundled packs, icon fonts or network requests.
- No icon on note titles or in the file explorer.
- No write access through the metadata API.

## Behavior

- **Picker:** the property row gets a button that opens the existing icon search. It can clear the value.
- **Stored value:** omit the `lucide-` prefix when the bare name resolves to an icon. Keep unknown names unchanged and show them as text.
- **Without Unitie:** the value remains readable text.
- **Map order:** the icon named by **Icon by**, then the **Style by** option's icon, then `map-pin`. An empty or unknown name falls through. Color always comes from **Style by**.
- **Map without Unitie:** **Icon by** still resolves Obsidian's icons, because it reads the note value directly.
- **SVG folder:** empty by default, which registers nothing. Icons use a `unitie-` prefix and appear in every Unitie icon picker. Without Unitie they fall through as unknown names.
- **SVG safety:** treat files as untrusted. Keep an allowlist of drawing elements and attributes. Reject scripts, event handlers, styles, embedded content and external references. Limit file size and count, and report skipped files.
- **Lifecycle:** register on load, refresh when the folder changes and remove on unload. Notify open views after a refresh.

## Approaches

| Approach | Trade-off | Result |
| --- | --- | --- |
| Lucide first, then a vault SVG folder | No downloads. Files sync with the vault. Users collect their own SVGs | Chosen |
| Optional downloaded packs | Thousands of icons, but adds network, updates and licenses | Rejected |
| Packs bundled in the plugin | Works offline, but everyone carries the size | Rejected |

Notebook Navigator (GPL-3.0, 3.6.2 installed) was the reference for packs. It uses Obsidian's icons by default.
Six optional packs download only when enabled, and are cached in IndexedDB per vault and device. Disabling a pack removes its cache.
Current font plus metadata sizes range from about 190 KB (Bootstrap) to 1.2 MB (Simple Icons).
Its packs are fonts rendered by its own code. Obsidian's `setIcon` cannot draw them, so Unimian's Map could not use them without a second renderer.
No code is copied from it.

## Left to the builder

Component split, limits for SVG files, and the setting's wording. Confirm in an isolated Obsidian instance that icons added with `addIcon` appear in `getIconIds` and render through `setIcon`.

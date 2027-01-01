---
name: json-canvas
description: Create and edit JSON Canvas files (.canvas) with nodes, edges, groups, and connections. Use when the user asks to build a canvas, diagram, mind map, or visual board in Obsidian, or to edit an existing .canvas file.
---

# JSON Canvas Skill

Sourced from [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills)/skills/json-canvas, unchanged (Canvas is a JSON spec, not prose Markdown).

## File structure

A `.canvas` file contains two top-level arrays per the [JSON Canvas Spec 1.0](https://jsoncanvas.org/spec/1.0/):
```json
{ "nodes": [], "edges": [] }
```

## Workflow

**Create**: base structure → generate unique 16-char hex IDs → add nodes (`id`, `type`, `x`, `y`, `width`, `height`) → add edges (`fromNode`/`toNode`) → validate JSON and that edge references resolve.

**Add a node**: read/parse existing file → unique ID → position avoiding overlap (50-100px spacing) → append → optionally connect edges → validate.

**Connect two nodes**: unique edge ID → set `fromNode`/`toNode` (+ optional `fromSide`/`toSide`/`label`) → append → validate references.

**Edit**: parse → locate by `id` → modify → write back → re-validate ID uniqueness and edge integrity.

## Nodes

Array order = z-index (first = bottom layer).

| Attribute | Required | Description |
| --- | --- | --- |
| `id` | Yes | Unique 16-char hex |
| `type` | Yes | `text`, `file`, `link`, or `group` |
| `x`,`y` | Yes | Position (px) |
| `width`,`height` | Yes | Size (px) |
| `color` | No | Preset `"1"`-`"6"` or hex |

- **text**: `text` (string, Markdown) — use `\n` for newlines, never literal `\\n`
- **file**: `file` (path), optional `subpath` (e.g. `#heading`)
- **link**: `url` (external URL)
- **group**: optional `label`, `background`, `backgroundStyle` (`cover`/`ratio`/`repeat`) — position child nodes inside its bounds

## Edges

| Attribute | Required | Default | Description |
| --- | --- | --- | --- |
| `id` | Yes | - | Unique |
| `fromNode`,`toNode` | Yes | - | Node IDs |
| `fromSide`,`toSide` | No | - | `top`/`right`/`bottom`/`left` |
| `fromEnd` | No | `none` | `none`/`arrow` |
| `toEnd` | No | `arrow` | `none`/`arrow` |
| `color`,`label` | No | - | |

## Colors

`"1"` red, `"2"` orange, `"3"` yellow, `"4"` green, `"5"` cyan, `"6"` purple — or hex.

## ID generation

16-character lowercase hex (64-bit random), e.g. `"6f0ad84f44ce9c17"`.

## Layout guidelines

- Coordinates can be negative; `x` right, `y` down; position = top-left corner
- Space nodes 50-100px apart; 20-50px padding inside groups
- Align to a 10/20px grid
- Suggested sizes: small text 200-300×80-150, medium text 300-450×150-300, large text 400-600×300-500, file preview 300-500×200-400, link preview 250-400×100-200

## Validation checklist

1. All `id`s unique across nodes and edges
2. Every `fromNode`/`toNode` resolves to an existing node
3. Required fields present per node type
4. `type` is one of the four valid values
5. Sides/ends use valid enum values
6. Colors are `"1"`-`"6"` or valid hex
7. JSON is valid/parseable (watch for unescaped newlines in text)

## Catatan vault ini

Vault ini sudah memasang plugin `advanced-canvas` (lihat
`.obsidian/plugins/advanced-canvas/`), yang menambah fitur non-standar
(warna kustom, node kolaps, dsb.) di atas spek JSON Canvas 1.0. Fitur
tambahan plugin itu boleh dipakai untuk canvas yang memang khusus dibuka
lewat plugin ini, tapi jangan dianggap bagian dari spek — canvas yang perlu
tetap terbaca di Obsidian tanpa plugin ini harus tetap valid menurut
validation checklist di atas saja.

## References

- [JSON Canvas Spec 1.0](https://jsoncanvas.org/spec/1.0/)
- [JSON Canvas GitHub](https://github.com/obsidianmd/jsoncanvas)
- Source: [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills)/skills/json-canvas

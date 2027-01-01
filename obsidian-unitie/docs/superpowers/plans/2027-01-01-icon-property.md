# Icon property Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a note choose an icon that Unimian's Map can draw, using Obsidian's icons first and a vault SVG folder second.

**Architecture:** Unitie stores the icon name as text and reuses its icon search. Unimian reads that note value directly through a new view option. Custom SVGs are sanitized and registered with Obsidian's `addIcon`, so every `setIcon` consumer can draw them.

**Tech Stack:** TypeScript, Obsidian 1.14.4 API, Vitest, happy-dom.

**Spec:** [Icon property design](../specs/2027-01-01-icon-property-design.md)

## Global Constraints

- No icon pack downloads, bundled packs, icon fonts or network requests.
- Tasks 1–3 use only Obsidian's own icons and must be useful without Tasks 4–5.
- Values are plain names on `text` storage. Unknown names stay unchanged.
- Custom icon IDs start with `unitie-`. The folder setting is empty by default.
- Map order: **Icon by**, **Style by** option icon, `map-pin`. Color comes only from **Style by**.
- Domain code does not import Obsidian. Keep SPDX headers. Use `createEl` helpers and the owning document.
- Paths are relative to `obsidian-unitie/`, except Task 3, which uses the Unimian repository root.
- Work only in the two worktrees under `.worktrees/`. Unimian is a separate Git repository. Commit by path. Do not push.
- Git has no author identity on this machine. Pass the identity of the existing commits per command. Do not change Git configuration.

## Review Focus

1. A note with an unknown or removed icon name: text stays, Map falls through to the next icon (Tasks 2, 3).
2. An icon property holding a list or number, or an empty value: no crash, no data loss, fallback icon (Tasks 2, 3).
3. Two SVG names that produce one ID, such as `Kopi Susu.svg` and `kopi-susu.svg`: keep the first by path, report the second (Task 5).
4. A folder that is renamed, deleted or not yet synced: clear its icons, keep the setting, recover when it returns (Task 5).
5. A package exported by one vault and imported in another: the folder path never travels, icon names do (Task 5).

---

### Task 1: Icon editor in the dictionary

**Files:**

- Modify: `src/domain/Model.ts`, `src/domain/Options.ts`, `src/domain/Schema.ts`, `src/ui/PropertyPage.ts`
- Test: `tests/model.test.ts`, `tests/options.test.ts`, `tests/schema.test.ts`, `tests/property-page.test.ts`

**Interfaces:**

- Produces: `PropertyEditor` includes `"icon"`, compatible only with `text` storage and without options.
- [ ] **Step 1: Write failing tests**, each using its file's existing fixture with `editor: "icon"`:
  - `accepts an icon editor`: `parseDictionary` returns the property with `editor` equal to `"icon"`.
  - `keeps the icon editor on text storage`: `updateProperty` succeeds with `text` and throws `The icon editor is incompatible with list storage.` with `list`.
  - `accepts an icon name as a default`: `validateDefault(property, { ref: property.id, defaultValue: "coffee" })` does not throw. A default of `["coffee"]` throws.
  - `offers the icon editor`: the page's Editor select contains `icon`. With it selected, **Value display** is hidden.
- [ ] **Step 2: Run** `pnpm exec vitest run tests/model.test.ts tests/options.test.ts tests/schema.test.ts tests/property-page.test.ts`. Expected: the new tests fail.
- [ ] **Step 3: Implement.** Add `"icon"` to the type, both editor lists, `validateEditor`'s map as `["text"]`, and the string case of `matchesEditor`. Extend `showForType` to hide **Value display** for `icon`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(unitie): add the icon property editor`.

Default and Create note fields stay text inputs for this editor.

### Task 2: Choose an icon in a note

**Files:**

- Modify: `src/ui/IconPicker.ts`, `src/ui/PropertyValues.ts`, `tests/helpers/obsidian.ts`, `tests/fixtures/obsidian.ts`
- Test: `tests/icon-picker.test.ts`, `tests/property-values.test.ts`

**Interfaces:**

- Consumes: `editor: "icon"`.
- Produces in `IconPicker.ts`:
  - `iconValue(id: string): string` returns the stored name.
  - `openIconSearch(app: App, choose: (icon: string) => void, clearable?: boolean): FuzzySuggestModal<string>`. With `clearable`, the first item is **Clear value** and calls `choose("")`.
- [ ] **Step 1: Extend both Obsidian test doubles** with `getIcon(id): object | null`. It resolves every ID in `getIconIds()` and the same ID without `lucide-`.
- [ ] **Step 2: Write failing tests:**
  - `stores Obsidian icons without their prefix`: `iconValue("lucide-clock")` is `"clock"`, `iconValue("custom-mark")` is `"custom-mark"`.
  - `keeps a prefix that is needed`: with bare `clock` unresolvable, `iconValue("lucide-clock")` is `"lucide-clock"`.
  - `opens the icon search from an icon property`: an `icon` property without options gets a `.unitie-value-button`. Choosing `lucide-clock` writes `{ icon: "clock" }` and changes no other key.
  - `draws the current icon on the button` for `clock`. For `no-such-icon`, the button has only the chevron and the row text is unchanged.
  - `clears an icon`: **Clear value** writes `null`.
  - `leaves an icon list alone`: with `icon: ["a", "b"]`, choosing shows a Notice and leaves the frontmatter unchanged.
  - `offers icon properties in the command`: `setPropertyValue` lists the property and opens the icon search.
  - `closes the icon search on unload`: after `destroy()`, the modal's `isOpen` is false.
- [ ] **Step 3: Run** `pnpm exec vitest run tests/icon-picker.test.ts tests/property-values.test.ts`. Expected: the new tests fail.
- [ ] **Step 4: Implement.** Keep the row button's existing focus and write path, including `shouldRestoreSelection = false`. Route the button and command to `openIconSearch` when `editor === "icon"`. Assign the modal to `openPicker`. The Settings picker keeps storing full IDs.
- [ ] **Step 5: Run** the same command, then `pnpm run check`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(unitie): choose icons from note properties`.

### Task 3: Icon by in Unimian's Map

Superseded. Unimian `1125a0c` on `feat/map-marker-options` already added an **Icon property** option that reads an icon name from the note. Without a usable name it shows a pin, not the color property's icon.

### Task 4: Sanitize SVG files

**Files:**

- Create: `src/platform/SvgIcon.ts`, `tests/svg-icon.test.ts`
- Modify: `package.json`, `pnpm-lock.yaml` (dev dependency `happy-dom` `^21.0.4`, as in Unimian), `docs/threat-model.md`

**Interfaces:**

- Produces: `sanitizeSvg(source: string): string`. It returns `<svg>` markup for `addIcon` or throws an `Error` with a readable reason.
- Produces: `MAX_SVG_BYTES = 32768`.
- [ ] **Step 1: Check native behavior** in an isolated Obsidian instance with its own `XDG_RUNTIME_DIR`. Call `addIcon("unitie-probe", '<svg viewBox="0 0 24 24" width="100" height="100"><circle cx="12" cy="12" r="10"/></svg>')`. Confirm the ID is in `getIconIds()`, `setIcon` draws the whole circle, and `removeIcon` removes it. Record the result in `docs/qa.md`. If the circle is cropped or scaled wrongly, wrap the content in `<g transform>` mapped to `0 0 100 100` instead.
- [ ] **Step 2: Write failing tests** with `// @vitest-environment happy-dom`:
  - `keeps drawing elements`: `svg`, `g`, `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon` survive with geometry, `transform`, `fill`, `stroke*`, `opacity`, `fill-rule` and `clip-rule`.
  - `keeps the original viewBox`, and builds `0 0 W H` from numeric width and height when it is missing. It throws when neither exists.
  - `rejects active content`: each of `script`, `style`, `foreignObject`, `image`, `use`, `a`, `animate`, an `onload` attribute, `href`, and `fill="url(https://x.test)"` throws.
  - `drops harmless metadata`: `title`, `desc`, `metadata`, comments, `id`, `class` and editor namespaces are removed.
  - `rejects damaged or oversized files`: non-XML, a non-SVG root, a `DOCTYPE`, no drawing element, and more than 32768 UTF-8 bytes all throw.
- [ ] **Step 3: Run** `pnpm exec vitest run tests/svg-icon.test.ts`. Expected: FAIL because the module is missing.
- [ ] **Step 4: Implement** with `DOMParser` and a newly built output tree. Copy only allowlisted names and values. Never edit the parsed tree in place.
- [ ] **Step 5: Add a threat model row** for vault SVG files covering the failures tested above.
- [ ] **Step 6: Run** `pnpm run check`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(unitie): sanitize custom SVG icons`.

### Task 5: Icon folder setting and lifecycle

**Files:**

- Create: `src/platform/IconFolder.ts`, `src/ui/IconFolderForm.ts`, `tests/icon-folder.test.ts`, `tests/icon-folder-form.test.ts`
- Modify: `src/domain/Model.ts`, `src/domain/Import.ts`, `src/ui/Dictionary.ts`, `src/ui/routes.ts`, `src/ui/Settings.ts`, `src/main.ts`, `README.md`, `docs/metadata-api.md`, `docs/feature-gap-analysis.md`, `docs/qa.md`
- Test: `tests/model.test.ts`, `tests/exchange.test.ts`

**Interfaces:**

- Consumes: `sanitizeSvg`, `MAX_SVG_BYTES`.
- Produces: `Dictionary.iconFolder?: string`, a vault path that packages never carry.
- Produces: `createIconFolder(app: App, changed: () => void)` returning `{ load(folder: string | undefined): Promise<IconReport>; destroy(): void }`.
- Produces: `interface IconReport { readonly icons: readonly string[]; readonly skipped: readonly { path: string; reason: string }[] }` and `MAX_ICONS = 500`.
- Produces: `PageContext.icons(): IconReport`, the latest report.
- [ ] **Step 1: Write failing tests:**
  - `registers direct SVG children`: `Icons/Kopi Susu.svg` becomes `unitie-kopi-susu`. Other extensions and subfolders are ignored.
  - `reports skipped files`: an unsafe file, a name without ASCII letters or digits, and a duplicate ID each give a path and reason. The remaining files still register. Files are processed in path order.
  - `stops at the limit`: 501 files register 500 and report one.
  - `refreshes once after a burst`: three vault events inside the folder within 300 ms cause one reload and one `changed()`. Events elsewhere cause none.
  - `follows a missing folder`: deleting it removes the icons. Recreating it registers them again.
  - `ignores a stale read`: a slow first load finishing after a second leaves only the second's icons.
  - `removes its own icons on destroy` and no others.
  - `keeps the folder out of packages`: export and import both omit `iconFolder`. Importing keeps the receiver's own value.
  - `saves the icon folder`: the form validates a vault-relative folder, accepts empty, and shows `12 icons added. 1 file skipped.` with the skipped paths and reasons.
- [ ] **Step 2: Run** `pnpm exec vitest run tests/icon-folder.test.ts tests/icon-folder-form.test.ts tests/model.test.ts tests/exchange.test.ts`. Expected: the new tests fail.
- [ ] **Step 3: Implement the registry.** Check `file.stat.size` before reading. Build IDs from the NFKD, lowercased basename with each run outside `a-z0-9` replaced by `-`, trimmed. Listen for vault create, modify, delete and rename.
- [ ] **Step 4: Implement the setting** as a **Custom icons** form below the list on the Properties page. Follow the object trigger form in `ObjectsPage.ts` and use `suggestFolders`. Reject absolute paths, `..` and dot folders.
- [ ] **Step 5: Connect `main.ts`.** Load after layout is ready and after each dictionary refresh when the path changed. `changed` refreshes decorators and calls `metadata.changed()`, so an open Map redraws. Destroy on unload.
- [ ] **Step 6: Document** the folder, naming, limits and fallback. Note that dictionaries using the `icon` editor need this version on every synced device, because older versions reject unknown editors.
- [ ] **Step 7: Run** `pnpm run verify` in both plugins. Expected: PASS.
- [ ] **Step 8: Check natively** in the isolated instance with both built plugins: choose a Lucide icon, choose a custom icon, see both on an open Map, edit the SVG, disable Unitie, and repeat at 320 px and in the dark theme. Record the results in `docs/qa.md`, including anything that fails.
- [ ] **Step 9: Commit** `feat(unitie): add icons from a vault folder`.

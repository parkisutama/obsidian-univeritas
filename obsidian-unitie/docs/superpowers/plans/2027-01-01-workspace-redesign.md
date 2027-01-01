# Workspace Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** The Unitie tab gets a sidebar, breadcrumbs, one title and at most one primary action per page, and separate list and detail pages.

**Architecture:** A pure route module (`src/ui/routes.ts`) names every page; `Workspace.ts` owns the current route, per-route memory and the shell (`src/ui/Shell.ts`); each page renders into the shell body through one `PageContext`.

**Tech Stack:** TypeScript 6, Obsidian 1.14 API, esbuild, Vitest 5. No new dependencies.

**Spec:** `obsidian-unitie/docs/superpowers/specs/2027-01-01-workspace-redesign-design.md`

## Global Constraints

- All paths below are relative to `obsidian-unitie/`. Run commands there.
- No new dependencies. Dictionary and package formats do not change.
- UI text is English. Styling uses only Obsidian CSS variables, in `styles.css`, scoped under `.unitie-view`.
- Never put `aria-label` on a non-interactive container: Obsidian shows it as a tooltip.
- Every action works by keyboard; rows and nav items are real `<button>` elements.
- Keep existing behaviour: focus lands on a useful control after navigation or re-render; returning to a list restores filter, scroll and focus; `obsidian://unitie?property=…&option=…` still opens that property or value.
- UI tests use DOM stubs (no jsdom). Mock `obsidian` with `vi.mock` in any test that imports a module importing it.
- Done means `pnpm typecheck`, `pnpm test` and `pnpm build` all pass; read the FAIL lines, not only the test count.
- One commit per task, only files under `obsidian-unitie/`. Git identity is unset: commit with
  `git -c user.name="$(git log -1 --format=%an)" -c user.email="$(git log -1 --format=%ae)" commit`.
  Never push. Never touch `univault/` or drive the Obsidian app; the controller does visual checks.

## Review Focus

- A route pointing to a deleted or unknown object, property or value shows a "not found" line with a working breadcrumb, never a blank page or crash.
- Unsaved typing on a value or property page is not silently written when the user leaves by breadcrumb or sidebar.
- A failed save (stale revision, write error) shows the message on the page and keeps what was typed.
- Very long labels and keys wrap inside rows and breadcrumbs at 320 px.
- Switching pages during a vault scan aborts it and never renders its results onto the new page.

---

### Task 1: Shell, routes and sidebar

**Files:** Create `src/ui/routes.ts`, `src/ui/Shell.ts`, `tests/helpers/dom.ts`, `tests/routes.test.ts`, `tests/shell.test.ts`. Modify `src/ui/Workspace.ts`, `styles.css`.

**Interfaces — Produces:**

```ts
export type Route =
  | { page: "overview" } | { page: "objects" } | { page: "object"; id: string }   // id "" = base schema
  | { page: "properties" } | { page: "property"; id: string; from?: Route }
  | { page: "value"; propertyId: string; optionId: string; from?: Route }
  | { page: "quality" } | { page: "create" } | { page: "packages" } | { page: "docs" };
export interface Crumb { readonly label: string; readonly route: Route }
export function sectionOf(route: Route): Route["page"];            // sidebar item to mark
export function titleOf(route: Route, dictionary: Dictionary): string;  // unknown ids → "Not found"
export function crumbsOf(route: Route, dictionary: Dictionary): Crumb[]; // ancestors only, root first
export function routeKey(route: Route): string;                    // stable, ignores `from`

export interface PageMemory { query?: string; focus?: string; scroll?: number }
export interface PageContext {
  snapshot(): Snapshot<Dictionary>;
  save(candidate: Dictionary): Promise<void>;       // commits, updates snapshot()
  go(route: Route): void;
  memory(): PageMemory;                             // for the current route
  action(text: string, run: () => void): void;      // the single mod-cta header button
}
export function renderShell(container: HTMLElement, go: (route: Route) => void): {
  body: HTMLElement;
  show(route: Route, dictionary: Dictionary): void; // title, crumbs, current nav; empties body and action
  action(text: string, run: () => void): void;
};
```

`property` under `from: {page:"object"}` has crumbs Objects → object name; otherwise Properties. `value` has its property's crumbs plus the property label.

- [ ] **Step 1:** Write `tests/helpers/dom.ts` exporting `ElementStub` with `createEl, createDiv, createSpan, empty, setText, addClass, addEventListener, setAttribute, focus, all(), button(text), texts(), fire(type)`.
- [ ] **Step 2:** Write failing tests:
  - `routes.test.ts`: `crumbsOf({page:"value",propertyId:"s",optionId:"h",from:{page:"object",id:"p"}}, d)` labels equal `["Objects","Project","Status"]` and `titleOf` is `"On hold"`; without `from` they are `["Properties","Status"]`; `titleOf({page:"property",id:"gone"}, d)` is `"Not found"` and its crumbs are `["Properties"]`; `sectionOf` of a value from an object is `"objects"`.
  - `shell.test.ts`: nav renders buttons `Objects, Properties, Data quality, Create note, Packages, Documentation`; after `show({page:"objects"}, d)` only that button has `aria-current="page"`; the heading is `Objects`; clicking a crumb calls `go` with its route; calling `action` twice leaves one action button; `show` clears it.
- [ ] **Step 3:** Run `pnpm test` — expect FAIL (modules missing).
- [ ] **Step 4:** Implement. Sidebar items get a Lucide icon via `setIcon`. Render both the sidebar and a `<select>` with the same entries; CSS container query (`container-type: inline-size` on the view content, breakpoint 600px) shows exactly one. Below the breakpoint, middle crumbs collapse to `…`. `Workspace` keeps `route`, a `Map<string, PageMemory>`, the abort controller and render version; existing page renderers are called inside `body` unchanged (start route: properties). Replace the old top nav and the `h1`.
- [ ] **Step 5:** Run `pnpm typecheck && pnpm test && pnpm build` — expect all pass.
- [ ] **Step 6:** Commit `feat(unitie): add sidebar, breadcrumbs and routes`.

### Task 2: List rows and Overview

**Files:** Create `src/ui/List.ts`, `src/ui/OverviewPage.ts`, `tests/overview.test.ts`. Modify `routes.ts` (no type change), `Shell.ts` (add `Overview` as first nav item), `Workspace.ts` (start route: overview), `styles.css`.

**Interfaces — Consumes:** `PageContext`, `Route`. **Produces:**

```ts
export function renderRow(list: HTMLElement, row: {
  title: string; description?: string; badge?: string; id?: string; onOpen: () => void;
}): HTMLElement;   // <li><button> with title, muted description, badge, "›"; sets dataset.rowId = id
export function renderOverviewPage(container: HTMLElement, context: PageContext): void;
```

- [ ] **Step 1:** Write failing tests: with 2 objects, 3 properties of which 1 has no description and no guidance, and 1 object without either, texts contain `Objects` with badge `2`, `Properties` with badge `3`, `Missing description` with badge `2`; header action is `Open dictionary` and calls `go({page:"properties"})`; each row's click calls `go` with its route; an empty dictionary shows `Start by adding a property.`
- [ ] **Step 2:** `pnpm test` — FAIL. **Step 3:** implement. **Step 4:** typecheck, test, build pass. **Step 5:** commit `feat(unitie): add the overview page`.

### Task 3: Properties, property and value pages

**Files:** Rewrite `src/ui/Dictionary.ts`, `src/ui/PropertyPage.ts`, `src/ui/ValuePage.ts`; modify `Workspace.ts`, `styles.css`; delete `src/ui/Navigation.ts` if unused. Update `tests/dictionary-ui.test.ts`, `tests/property-page.test.ts`; create `tests/value-page.test.ts`.

**Interfaces — Consumes:** `PageContext`, `renderRow`, `updateProperty`, `moveOption`, `usedBy`, `searchProperties`, `addProperty`. **Produces:** `renderDictionary(container, context)`, `renderPropertyPage(container, context, route)`, `renderValuePage(container, context, route)`.

- [ ] **Step 1:** Write failing tests:
  - List: rows keep meaning, `Values: Planned, On hold, Doing, …` and `Used by: Project, Task`; action `New property` reveals the add form (hidden until then) and focuses `Property key`; a successful add navigates to the new property; `memory().query` is written on input and applied on re-render, and the row named by `memory().focus` is focused.
  - Property: options render as rows (not inline fieldsets) that go to `{page:"value",…}` carrying `from`; `Move up`/`Move down` buttons save immediately through `context.save`; header action `Save` saves label, description, guidance, icon, storage, editor; `Add option` saves a new option with the typed value and goes to its value page; empty or duplicate value shows an error and does not save.
  - Value: shows fields When to use this value, Stored value (read-only), Label, Description, Color, Icon, Archived, a preview with that border colour, and `Used by: …`; header action `Save` writes all of them to the dictionary in one commit and stays on the page with status `Saved.`; nothing is saved without it; a rejected save shows the error and keeps the typed text; unknown option id shows `This value was not found.`
- [ ] **Step 2:** `pnpm test` — FAIL. **Step 3:** implement. Property settings sit under a `<details>` titled `Settings`. **Step 4:** typecheck, test, build pass. **Step 5:** commit `feat(unitie): separate property and value pages`.

### Task 4: Objects and object pages

**Files:** Rewrite `src/ui/ObjectPage.ts`; create `src/ui/ObjectsPage.ts`; modify `Workspace.ts`, `styles.css`. Update `tests/object-page.test.ts`; create `tests/objects-page.test.ts`.

**Interfaces — Consumes:** `PageContext`, `renderRow`, `renderObjectForm(container, existing, objects, save)`, `renderUsageForm(parent, property, usage, save)`, `effectiveSchema`. **Produces:** `renderObjectsPage(container, context)`, `renderObjectPage(container, context, route)`.

- [ ] **Step 1:** Write failing tests:
  - List: one row `Base schema` (goes to `{page:"object",id:""}`) then one row per object with its marker `type: project` and a property-count badge; action `New object` reveals the object form; a successful create navigates to that object.
  - Object: sections `Properties` first, then `Guidance`, `Template`; each property row has `Move up`, `Move down`, `Edit usage` and an open button going to `{page:"property",id,from:{page:"object",id}}`; action `Add property` reveals the picker; adding an already effective property shows `This property is already in the effective schema.`; base schema page shows `Affects Project, Task.`; `Edit object` reveals the form; unknown id shows `This object was not found.`
  - The existing ordering, usage-save and template-save behaviour stays as in the current `ObjectPage.ts`.
- [ ] **Step 2:** `pnpm test` — FAIL. **Step 3:** implement. **Step 4:** typecheck, test, build pass. **Step 5:** commit `feat(unitie): separate object list and object pages`.

### Task 5: Remaining pages use the header

**Files:** Modify `src/ui/AuditPage.ts`, `CreateDialog.ts`, `Exchange.ts`, `Generate.ts`, `Workspace.ts`, `styles.css`; update their tests.

**Interfaces — Consumes:** `PageContext.action`.

- [ ] **Step 1:** Update tests first: Data quality header action `Scan vault`; Documentation action `Generate`; Create note action `Preview note`, with `Create note` staying next to the preview; Packages shows headings `Export` and `Import`, no header action, `Export package` under Export, and textarea, `Review import`, `Apply package`, `Cancel import` under Import, actions above the dictionary previews. Create note with no objects shows `Create an object first.` and a button to `{page:"objects"}`.
- [ ] **Step 2:** `pnpm test` — FAIL. **Step 3:** implement. **Step 4:** typecheck, test, build pass. **Step 5:** commit `feat(unitie): give the remaining pages the shared header`.

### Task 6: Icon and colour pickers

**Files:** Create `src/ui/ColorPicker.ts`, `src/ui/IconPicker.ts`, `tests/color-picker.test.ts`, `tests/icon-picker.test.ts`. Modify `src/ui/PropertyPage.ts`, `ValuePage.ts`, `Dictionary.ts`, `styles.css`, their tests; also `Exchange.ts` and `ObjectForm.ts` for the two carried fixes.

**Interfaces — Produces:**

```ts
// Values stay what they are today: colour = CSS colour string, icon = Lucide icon id. "" = none.
export function renderColorPicker(container: HTMLElement, current: string, onChange: (color: string) => void): { readonly value: string };
export function renderIconPicker(container: HTMLElement, app: App, current: string, onChange: (icon: string) => void): { readonly value: string };
```

- Colour: a group of `<button>` swatches for `red, orange, yellow, green, cyan, blue, purple, pink` (each named by its `title`, the chosen one `aria-pressed="true"`), a `No color` button, and a native `<input type="color">` labelled `Custom colour`. A stored value outside the swatches (for example `teal` or `#336699`) is kept and shown as text until the user picks another.
- Icon: a button showing the icon (via `setIcon`) and its id, or `Choose icon`; it opens a `FuzzySuggestModal` over `getIconIds()` whose suggestions draw the icon beside its name (`lucide-` prefix hidden, stored id as Obsidian accepts it); a `Remove icon` button when one is set. An unknown stored id is kept and shown as text.
- Use them on the value page (colour and icon) and under Settings on the property page (icon). The value preview and the value rows on the property page show the colour dot and icon; property rows on the Properties list show the property icon. Saving stays as today (header `Save`); the pickers only change the pending field.
- Carried: after `Export package`, the status reads `Package written to the box under Import.`; `ObjectForm` Cancel does nothing while a save is in flight.

- [ ] **Step 1:** Write failing tests for the above, including: pick swatch then header Save stores `"blue"`; `No color` stores no colour; untouched unknown colour and icon survive Save; the property Settings guard for `Add option` also sees an icon change.
- [ ] **Step 2:** `pnpm test` — FAIL. **Step 3:** implement. **Step 4:** typecheck, test, build pass. **Step 5:** tick T34 in `tasks/todo.md`, commit `feat(unitie): add icon and colour pickers`.

### Task 7: Delete objects and unused values (T35)

- Object page: a `Delete object` button (not the primary action) asks for confirmation naming the object, then removes the object and its templates in one save and goes to the Objects list. Notes and properties are never touched. The base schema cannot be deleted.
- Value page: a `Delete value` button. It scans note frontmatter first. A value is used if any note holds it under the property's key (case-insensitive key; scalar or list item), any schema usage has it as `defaultOption` or `defaultValue`, or any template frontmatter sets it. Used: nothing is deleted; the page says where (up to 5 note paths, object names) and suggests `Archived`. Unused: confirm, delete in one save, return to the property page. A failed or incomplete scan deletes nothing.
- A pure function in `src/domain/` decides usage and is tested on its own; deleting also drops any draft for the removed object or value.

### Task 8: Deferred shortcomings (T36)

- Enter in a text input on the property and value pages saves, same as header `Save`.
- `New property`, `Add property` and `Edit usage` have a `Cancel` that closes the form and refocuses the trigger.
- With no properties defined, `Add property` explains it and links to Properties.
- `Export package` writes to its own read-only box under Export with a `Copy` button; the Import box is never overwritten; status messages clear when the input changes.
- The Create note preview scrolls into view; header buttons are disabled while their work runs and focus is kept.
- Opening a page afresh starts at the top; scroll is restored only when returning by breadcrumb.
- Custom colour: black can be picked; swatches stay visible in forced-colours mode.
- Drafts survive closing the Unitie tab (kept on the plugin instance for the session) and also cover the object form, new-property form, usage form and `New value` box.

### Task 9: Vault-wide property list (T37)

The vault is the source of properties; the Unitie dictionary is a layer on top. Notes are never modified.

- `src/platform/VaultProperties.ts`: build one entry per property key (case-insensitive) from the union of note frontmatter (via `scanMetadata`), Obsidian's `app.metadataTypeManager.getAllProperties()` and the dictionary: `{ key, obsidianType?, noteCount, values: {value, count}[], definition? }`. `metadataTypeManager` is not in the public typings: access it through one guarded adapter; if absent or shaped differently, types are simply unknown.
- `Properties` page lists all entries: key/label, Obsidian type, note count, status (`documented`, `no description`, `unmanaged`). Filter buttons `All`, `Managed`, `Unmanaged`, `Unused` (in dictionary, zero notes) combine with search (keep the shared-word suggestion). Default `All`; remember filter and search. Managed rows keep meaning, example values and using objects. Managed first, then by note count.
- Show the dictionary immediately and fill vault data when the scan finishes, with a progress/status line; abort on leaving; on scan failure the dictionary list still works and says why.
- `New property` stays.

### Task 10: Property detail against Obsidian (T38)

- Unmanaged rows open route `{ page: "vaultProperty"; key }`: Obsidian type, note count, values used in notes with counts (top 50), and header action `Manage`, which adds it to the dictionary with storage mapped from the Obsidian type (fallback `inferStorage`) and opens the property page.
- Managed property page adds: note count; Obsidian type beside Unitie's; when they differ, a button `Apply type to Obsidian` (confirm, naming the type and note count) calling `metadataTypeManager.setType`. Mapping text→text, list→multitext, tags→tags, number→number, date→date, datetime→datetime, checkbox→checkbox. Nothing is applied automatically; never offered for `tags`, `aliases`, `cssclasses`.
- Values used in notes but not registered are listed with counts and `Add as option` (select/multi-select; otherwise say which editor is needed).
- `Delete property` only when no note has the key and no base/object schema references it (confirm; rescan and recheck the latest snapshot at delete time; failed or incomplete scan deletes nothing). Otherwise say where it is used.

### Task 11: Create note with Templater (T40)

- `ObjectDefinition.templaterFile?`: vault path of one Templater template, chosen on the object page among vault markdown files (Templater's templates folder first). Vault-specific: left out of packages, local value kept on import.
- One guarded adapter in `src/platform/Templater.ts` (Templater 2.27.0): `create_new_note_from_template(file, folder, name, false)` and `settings.templates_folder`.
- With a file and Templater available, the preview does not run Templater; it names the file and the properties Unitie will ensure. Create refuses an existing target, lets Templater create, then `processFrontMatter` adds missing schema keys and fills empty ones, never overwriting a template value except the object marker; then opens the note and reports differences. Failures name any file left behind; nothing is deleted.
- Missing file or unavailable Templater: say so and use the built-in template. Renaming the template file does not update the stored path.

- Create note asks for `Folder` (optional, `AbstractInputSuggest` over vault folders without dot folders; empty means `fileManager.getNewFileParent`) and `Note name`. A template may move the note (`tp.file.move`): use the returned file's current path and do not move it back. The same suggester serves the Documentation folder.

### Task 12: Coloured value picker in note properties (T41)

- Obsidian's native property widgets stay; no property type is registered or changed. Rows whose `data-property-key` matches (ignoring case) a dictionary property with options show each registered value's colour and icon, plus a button (`aria-label`) that opens a fuzzy picker of non-archived values with label, value, description, colour and icon. Archived values still style existing ones; unregistered values stay untouched.
- Text values are replaced or cleared. List, tags, multi-select and any value already stored as a list toggle membership without duplicating or dropping other entries. The note's key spelling is kept.
- A note is written only after a pick, through `processFrontMatter` on the view's file (markdown views and the file properties view). No file, no button. Embedded notes are skipped.
- Nothing is inserted into a contenteditable value: it gets an attribute and a CSS variable; the icon and colour dot sit in the button or in the pill outside its content.
- Command **Set property value** (property, then value) covers source mode and mobile.
- Only text, list and tags storage get the picker. Before writing, focus leaves the edited value (Obsidian would otherwise write the old text back on blur). A note with two spellings of the key is refused. The property page hides its Values section for number, date, datetime and checkbox storage unless options are stored.
- `src/domain/Values.ts` holds the value rules; `src/ui/PropertyValues.ts` watches the views (debounced, idempotent), reloads after a dictionary save and removes everything on unload. Its styles are scoped by `unitie-value-` classes, since notes are outside `.unitie-view`.

### Task 13: Note values shown by type (T42)

- The property page and the unmanaged property page share one renderer (`src/ui/NoteValues.ts`) over a pure summary (`src/domain/NoteValues.ts`). The type is Unitie's storage for managed properties, else Obsidian's type, else `inferStorage`.
- text, list, tags: table Value, Notes (plus Action for select and multi-select editors), by count, top 50. number: smallest, largest, distinct values, notes with a value. date, datetime: earliest, latest, notes per year. checkbox: checked, unchecked.
- Every type counts notes with an empty value, and lists values that do not match the type (audit rules; dates must also be real dates) in their own table, outside the summaries.
- Tables have captions and header cells with `scope`, and scroll inside their own wrapper.

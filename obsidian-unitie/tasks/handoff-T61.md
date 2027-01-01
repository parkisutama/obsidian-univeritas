# T61 · Perombakan UI/UX Settings Unitie

Design contract for the implementing agents. UI text stays English. Base commit: eff0584.

## Shared system (agent A owns styles.css and defines every class here)

- Type scale: `.unitie-view` text is `--font-ui-small`; field labels `--font-medium`; hints, meta and `label small` are `--text-muted` `--font-ui-smaller`. Tables follow the same size. Page title and h3 stay as they are.
- `.unitie-header` is sticky at top 0 of the settings scroller, with the pane's background and a z-index, so Save stays reachable. Focus outlines must not be clipped.
- Cards (`.unitie-row`): hover follows the card border (existing rule on li). Chevron is `setIcon(..., "lucide-chevron-right")`.
- `renderRow` gets optional `key` (muted text after the title) and `meta` (muted text at the right, before the badge; moves under the title in a narrow container). Descriptions in rows are one line with an ellipsis.
- `.unitie-facts`: one muted, wrapping line of facts under the header, items separated by `·` or gap; can hold `.unitie-link` buttons.
- `.unitie-inline-form`: a form laid out as label (grows) + button on one line aligned to the input's bottom edge, status below at full width; wraps when narrow.
- `.unitie-grid`: two equal columns, one when narrow. `.unitie-wide` inside it spans all columns.
- `.unitie-icon-action`: `button.clickable-icon` for row actions, with aria-label (Obsidian shows it as tooltip). Visible at all times, not only on hover.
- `.unitie-empty`: quiet empty state, muted text with padding and dashed border.
- `.unitie-notice`: a quiet bordered box for something needing action (type mismatch).

Theme variables only. No colour-only meaning. Everything works by keyboard. 560 px window must not overflow.

## Agent A: List.ts, Dictionary.ts, OverviewPage.ts, ObjectsPage.ts, ObjectForm.ts, PropertiesFirst.ts, routes.ts, Settings.ts, Shell.ts, styles.css and their tests

- **Properties list**: a card is at most two lines. Line 1: icon, label, key (only when it differs from the label ignoring case), right side meta `text · 6 notes` (Obsidian type, else the definition's storage; note count only after the scan), badge, chevron. Line 2: description or guidance, only when there is one. Values and users move to the detail page. Badge only for exceptions: `Unmanaged`, `No description`. Without an own icon show a type icon (text, list, tags, number, date, datetime, checkbox; unknown gets a question mark), muted, so titles align.
- **Filters** show counts (`Unmanaged 3`); counts depending on the scan appear after it. Add filter `No description` (managed, neither description nor guidance). Counts ignore the search text. The `aria-pressed` behaviour stays.
- **Status line** under filters stays one line, muted.
- **Overview**: four stat cards in `.unitie-grid` (number prominent, title, one-line description): Properties, Note standard, Objects, Missing description. Missing description opens Properties with the `No description` filter preset when properties lack one (route gets an optional `filter`, not part of routeKey), else Objects. At 0 it is not a button-like alarm, just 0. Below, h3 "Tools" and the four shortcuts as compact cards in `.unitie-grid`. Header action is the next step: no properties "Add a property" (properties), no objects "Add an object" (objects), else "Create note" (create).
- **Objects**: meta instead of badge for the property count; `.unitie-empty` "No objects yet." when there are properties but no objects; h3 "Editor trigger" with one hint sentence, checkbox, and a short symbol input with its save button in `.unitie-inline-form`.
- New property and New object forms: fields in `.unitie-grid`, buttons in one row with the submit as `mod-cta`... unless the header already shows a cta on the same page, then plain.

## Agent B: PropertyPage.ts, ValuePage.ts, VaultPropertyPage.ts, ObjectPage.ts, TemplaterFile.ts, UsageForm.ts, UsedBy.ts, CreateDialog.ts, AuditPage.ts, Exchange.ts, Generate.ts, IconPicker.ts, ColorPicker.ts, NoteValues.ts and their tests

Uses the classes above; does not edit styles.css. Passes `key`/`meta` to renderRow (agent A adds them).

- **Property**: `.unitie-facts` on top: key, note count after the scan, used-by links. Type mismatch with Obsidian becomes a `.unitie-notice` with the Apply button, shown only when types differ. Then h3 "Definition" (label, storage, editor, description, guidance), h3 "Values" (list, inline add form, values in notes), h3 "Appearance" (icon, visibility, date display, Bases). All definition and appearance fields are still saved by the one header Save and tracked by the one draft.
- Value rows: Move up / Move down become `.unitie-icon-action` with `lucide-arrow-up` / `lucide-arrow-down`, same aria-labels, same focus behaviour.
- **Value**: preview first; then `.unitie-grid` Label + Stored value; description; when to use; colour; icon; archived. Delete moves to the header through `secondaryAction` as on the property page, with the same fallback.
- **Object**: `.unitie-facts` with marker, and an Edit object button; guidance text below only when set (no Guidance heading, no "No guidance yet."). h3 "Properties": rows with key, icon actions for move and a `lucide-pencil` for Edit usage. h3 "New notes": default folder, Templater template (both `.unitie-inline-form`, buttons labelled "Save" with an aria-label naming the field), Markdown template. Delete object moves to the header through `secondaryAction`, same fallback.
- **Create note**: Object full width, Note name then Folder in `.unitie-grid`, template textarea at least 8 rows. The final Create note button is `mod-cta`; conflicts are readable rows.
- **Data quality**: before a scan `.unitie-empty`: "Scan the vault to check notes against the dictionary. Notes are not changed." Findings first; the usage table goes last in a closed `details` "Property usage".
- **Packages**: export select + button in `.unitie-inline-form` style, textareas 8 rows, one hint sentence under each heading.
- **Docs**: one hint sentence on what Generate writes, folder, checkbox.

## Rules

Behaviour, drafts, focus return, save guards, delete checks and data format stay as they are. Tests first where behaviour changes; do not weaken assertions. No commits, no vault installs, no launching Obsidian, no subagents.

# Unitie metadata API v1

The enabled Unitie plugin instance exposes `api`. It is optional and read-only. Consumers select `version === 1` and feature-detect it at runtime. There is no runtime dependency, direct read of Unitie's files, or write access to notes.

```ts
const api = app.plugins.getPlugin("unitie")?.api;
if (api?.version === 1) {
  const snapshot = await api.getSnapshot();
  const property = snapshot?.getProperty("status");
  const orderedOptions = snapshot?.getOptions("status") ?? [];
  const display = snapshot?.getOption("status", "On hold");
}
```

Look up the plugin through the consumer's optional-plugin adapter. Obsidian's plugin registry is not in its public TypeScript API. Check the version and required functions before use.

- `getSnapshot()` returns an immutable point-in-time view or `undefined` when Unitie is disabled, has no saved dictionary, or cannot read one. Looking up metadata never initializes storage.
- `getProperty(key)` returns the property definition. Key matching is case-insensitive, trims outer whitespace, and normalizes Unicode to NFC.
- `getOptions(key)` returns options in dictionary order, including archived options. The empty result is an immutable array. Use active options when presenting choices for new data. Existing notes can still use archived values.
- `getOption(key, value)` returns an option containing stored value, display label, colors, icon, description, and guidance when configured. Text values match by NFC. Tags match case-insensitively with or without an initial hash.
- `subscribe(callback)` returns an idempotent unsubscribe function. Callbacks signal invalidation after verified local writes, external settings changes, and unload. Read a fresh snapshot after a signal. Keep the most recent request when reads overlap. A callback is not invoked on registration.
- When watching the provider lifecycle, listen for `unitie:metadata-api-changed` on the Obsidian workspace. This event carries no data. Resolve the live plugin instance again to handle enable, disable, or reload and release the previous subscription.

Match note data using the stored value and use the label for display. Keep unmatched values available as they appear in the note. The consumer controls how it presents options, applies user preferences, and handles a missing API or snapshot.

The API exposes `icon` as the stored Obsidian icon id on a property or option, not the icon markup or the local SVG folder path. Custom ids starting with `unitie-` resolve only while Unitie is enabled and its configured vault folder has loaded; consumers should keep unknown ids readable as text. The icon folder setting is vault-local and is never included in packages.

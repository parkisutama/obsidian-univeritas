import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import { renderVaultPropertyPage } from "../src/ui/VaultPropertyPage";
import { fakeContext } from "./helpers/context";
import { fakeVault } from "./helpers/vault";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const notes = {
  "a.md": { Rating: 3, seen: "2027-01-01" },
  "b.md": { rating: 3, seen: "2027-01-02" },
  "c.md": { rating: 5 },
};

function render(key: string, app: unknown = fakeVault(notes, { Rating: "number" }), payload: Dictionary = emptyDictionary()) {
  const page = fakeContext(payload);
  (page.context as { app: unknown }).app = app;
  renderVaultPropertyPage(page.element, page.context, { page: "vaultProperty", key });
  const items = () => page.root.all().filter((element) => element.tag === "li").map((element) => element.text);
  const scanned = () => vi.waitFor(() => expect(page.root.texts().some((text) => /^\d+ notes?$/.test(text))).toBe(true));
  return { ...page, items, scanned };
}

describe("unmanaged property page", () => {
  it("shows the Obsidian type, note count and values with counts", async () => {
    const page = render("rating");
    await page.scanned();
    expect(page.root.texts()).toContain("Obsidian type: number");
    expect(page.root.texts()).toContain("3 notes");
    expect(page.items()).toEqual(["3 · 2", "5 · 1"]);
    expect(page.save).not.toHaveBeenCalled();
  });

  it("lists the 50 most used values and says how many are left", async () => {
    const page = render("tags", fakeVault({ "a.md": { tags: Array.from({ length: 53 }, (_, i) => `t${i}`) } }));
    await page.scanned();
    expect(page.items()).toHaveLength(50);
    expect(page.root.texts()).toContain("3 more not shown.");
  });

  it("manages the property with the type Obsidian knows, and opens it", async () => {
    const page = render("Rating");
    await page.run("Manage");
    await vi.waitFor(() => expect(page.go).toHaveBeenCalled());
    const [added] = page.payload().properties;
    expect(added).toMatchObject({ key: "Rating", label: "Rating", storage: "number", editor: "number" });
    expect(page.go).toHaveBeenCalledWith({ page: "property", id: added.id });
  });

  it.each([["multitext", "list"], ["aliases", "list"], ["checkbox", "checkbox"]])(
    "maps the Obsidian type %s to %s", async (widget, storage) => {
      const page = render("rating", fakeVault(notes, { rating: widget }));
      page.run("Manage");
      await vi.waitFor(() => expect(page.go).toHaveBeenCalled());
      expect(page.payload().properties[0].storage).toBe(storage);
    });

  it.each([["unknown to Obsidian", undefined], ["a type Unitie has no match for", { seen: "file" }]])(
    "guesses the type from the notes when it is %s", async (_, types) => {
      const page = render("seen", fakeVault(notes, types as Record<string, string> | undefined));
      page.run("Manage");
      await vi.waitFor(() => expect(page.go).toHaveBeenCalled());
      expect(page.payload().properties[0].storage).toBe("date");
    });

  it.each([
    ["infers from all values when the type is only guessed", null, "date"],
    ["keeps the type that was assigned", "text", "text"],
  ])("%s", async (_, assigned, storage) => {
    const app = fakeVault(notes, { seen: "text" });
    Object.assign(app.metadataTypeManager!, { getAssignedWidget: () => assigned });
    const page = render("seen", app);
    page.run("Manage");
    await vi.waitFor(() => expect(page.go).toHaveBeenCalled());
    expect(page.payload().properties[0].storage).toBe(storage);
  });

  it("opens the property another writer added instead of adding it twice", async () => {
    const page = render("rating");
    page.replace({ ...emptyDictionary(), properties: [
      { id: "r", key: "rating", label: "R", storage: "text", editor: "text", options: [] }] });
    page.run("Manage");
    await vi.waitFor(() => expect(page.go).toHaveBeenCalledWith({ page: "property", id: "r" }));
    expect(page.save).not.toHaveBeenCalled();
  });

  it("links to the property when the key is already managed", () => {
    const page = render("RATING", undefined, { ...emptyDictionary(), properties: [
      { id: "r", key: "rating", label: "R", storage: "text", editor: "text", options: [] }] });
    expect(page.actions.size).toBe(0);
    page.root.button("Open property").fire("click");
    expect(page.go).toHaveBeenCalledWith({ page: "property", id: "r" });
  });

  it("refuses to manage a key the vault does not have", async () => {
    const page = render("gone");
    page.run("Manage");
    await vi.waitFor(() => expect(page.root.texts()).toContain("This property was not found."));
    expect(page.save).not.toHaveBeenCalled();
  });

  it("says why when the scan fails, and adds nothing of an unknown type", async () => {
    const page = render("seen", { vault: { getMarkdownFiles: () => { throw new Error("Vault is busy."); } } });
    await vi.waitFor(() => expect(page.root.texts()).toContain("Could not scan the vault: Vault is busy."));
    page.run("Manage");
    await vi.waitFor(() => expect(page.root.texts())
      .toContain("Not added: the vault could not be scanned, so the type is unknown."));
    expect(page.save).not.toHaveBeenCalled();
  });
});

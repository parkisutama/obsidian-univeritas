import { setIcon } from "obsidian";
import type { Dictionary } from "../domain/Model";
import { crumbsOf, PAGE_TITLES, sectionOf, titleOf, type Route } from "./routes";

const SECTIONS = [
  { page: "overview", icon: "layout-dashboard" },
  { page: "properties", icon: "list" },
  { page: "standard", icon: "file-check" },
  { page: "objects", icon: "boxes" },
  { page: "create", icon: "file-plus" },
  { page: "quality", icon: "shield-check" },
  { page: "packages", icon: "package" },
  { page: "docs", icon: "book-open" },
] as const;

export function renderShell(container: HTMLElement, go: (route: Route, viaCrumb?: boolean) => void): {
  body: HTMLElement;
  show(route: Route, dictionary: Dictionary): void;
  /** Refreshes the sidebar, title and breadcrumbs, keeping the page's body and action. */
  retitle(route: Route, dictionary: Dictionary): void;
  /** While a run() that returns a promise is pending, the button is disabled and ignores clicks. */
  action(text: string, run: () => unknown): HTMLElement;
  /** Removes the page's body and header action; the title stays until the next show(). */
  clear(): void;
  /** Focuses the heading on the next show(). */
  focusTitle(): void;
} {
  const shell = container.createDiv({ cls: "unitie-shell" });
  const sidebar = shell.createEl("nav", { cls: "unitie-sidebar" });
  // Narrow panes show this instead of the sidebar (see styles.css).
  const select = shell.createEl("select", {
    cls: "dropdown unitie-section-select", attr: { "aria-label": "Unitie section" },
  });
  const items = SECTIONS.map(({ page, icon }) => {
    const button = sidebar.createEl("button", { cls: "unitie-nav-item", attr: { type: "button" } });
    setIcon(button.createSpan({ cls: "unitie-nav-icon", attr: { "aria-hidden": "true" } }), icon);
    button.createSpan({ text: PAGE_TITLES[page] });
    button.addEventListener("click", () => go({ page }));
    select.createEl("option", { text: PAGE_TITLES[page], value: page });
    return { page, button };
  });
  select.addEventListener("change", () => {
    const section = SECTIONS.find((entry) => entry.page === select.value);
    if (section) go({ page: section.page });
  });

  const main = shell.createDiv({ cls: "unitie-main" });
  const header = main.createDiv({ cls: "unitie-header" });
  const crumbs = header.createEl("nav", { cls: "unitie-crumbs" });
  const titleRow = header.createDiv({ cls: "unitie-title-row" });
  const title = titleRow.createEl("h1", { attr: { tabindex: "-1" } });
  const actions = titleRow.createDiv();
  const body = main.createDiv({ cls: "unitie-body" });
  // A followed crumb is removed by the next show(), which would drop focus.
  let focusTitle = false;
  const clear = (): void => {
    actions.empty();
    body.empty();
  };

  function retitle(route: Route, dictionary: Dictionary): void {
    for (const { page, button } of items) {
      if (page === sectionOf(route)) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    select.value = sectionOf(route);
    title.setText(titleOf(route, dictionary));
    crumbs.empty();
    const ancestors = crumbsOf(route, dictionary);
    ancestors.forEach((crumb, index) => {
      const middle = index > 0 && index < ancestors.length - 1;
      const button = crumbs.createEl("button", {
        cls: middle ? "unitie-crumb unitie-crumb-middle" : "unitie-crumb", attr: { type: "button" },
      });
      button.createSpan({ text: crumb.label, cls: "unitie-crumb-label" });
      if (middle) button.createSpan({ text: "…", cls: "unitie-crumb-more", attr: { "aria-hidden": "true" } });
      button.addEventListener("click", () => {
        focusTitle = true;
        go(crumb.route, true);
      });
      crumbs.createSpan({ text: "›", cls: "unitie-crumb-separator", attr: { "aria-hidden": "true" } });
    });
  }

  return {
    body,
    clear,
    focusTitle() {
      focusTitle = true;
    },
    retitle,
    show(route, dictionary) {
      retitle(route, dictionary);
      clear();
      if (focusTitle) title.focus();
      focusTitle = false;
    },
    action(text, run) {
      actions.empty();
      const button = actions.createEl("button", { text, cls: "mod-cta", attr: { type: "button" } });
      let running = false;
      button.addEventListener("click", () => {
        if (running) return;
        const work = run();
        if (!(work instanceof Promise)) return;
        running = true;
        // Not the disabled attribute, which would drop focus.
        button.setAttribute("aria-disabled", "true");
        void work.finally(() => {
          running = false;
          button.removeAttribute("aria-disabled");
        });
      });
      return button;
    },
  };
}

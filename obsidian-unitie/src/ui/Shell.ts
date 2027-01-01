import type { Dictionary } from "../domain/Model";
import { crumbsOf, PAGE_TITLES, sectionOf, titleOf, type Route } from "./routes";

export function renderShell(container: HTMLElement, go: (route: Route, viaCrumb?: boolean) => void): {
  body: HTMLElement;
  show(route: Route, dictionary: Dictionary): void;
  /** Refreshes the section, title and breadcrumbs, keeping the page contents. */
  retitle(route: Route, dictionary: Dictionary): void;
  /** While a run() that returns a promise is pending, the button is disabled and ignores clicks. */
  action(text: string, run: () => unknown): HTMLButtonElement;
  secondaryAction(text: string, run: () => unknown): HTMLButtonElement;
  /** Removes the page's body and header action; the title stays until the next show(). */
  clear(): void;
  /** Focuses the heading on the next show(). */
  focusTitle(): void;
} {
  const panelId = "unitie-settings-panel";
  const tabList = container.createDiv({
    cls: "unitie-tabs", attr: { role: "tablist", "aria-label": "Unitie sections" },
  });
  const tabs = (Object.keys(PAGE_TITLES) as (keyof typeof PAGE_TITLES)[]).map((page) => {
    const button = tabList.createEl("button", {
      cls: "unitie-tab",
      text: PAGE_TITLES[page],
      attr: {
        id: `unitie-settings-tab-${page}`, type: "button", role: "tab",
        "aria-controls": panelId, "aria-selected": "false", tabindex: "-1",
      },
    });
    button.addEventListener("click", () => go({ page }));
    return { page, button };
  });

  for (const [index, { button }] of tabs.entries()) {
    button.addEventListener("keydown", (event) => {
      let next: number;
      switch (event.key) {
        case "ArrowLeft": next = (index - 1 + tabs.length) % tabs.length; break;
        case "ArrowRight": next = (index + 1) % tabs.length; break;
        case "Home": next = 0; break;
        case "End": next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
      button.setAttribute("tabindex", "-1");
      tabs[next].button.setAttribute("tabindex", "0");
      tabs[next].button.focus();
    });
  }

  tabList.addEventListener("focusout", (event) => {
    if (event.relatedTarget && tabs.some(({ button }) => button === event.relatedTarget)) return;
    for (const { button } of tabs) {
      button.setAttribute("tabindex", button.getAttribute("aria-selected") === "true" ? "0" : "-1");
    }
  });

  const panel = container.createDiv({ attr: { id: panelId, role: "tabpanel", tabindex: "0" } });
  const header = panel.createDiv({ cls: "unitie-header" });
  const crumbs = header.createEl("nav", { cls: "unitie-crumbs" });
  const titleRow = header.createDiv({ cls: "unitie-title-row" });
  const title = titleRow.createEl("h1", { attr: { tabindex: "-1" } });
  const actions = titleRow.createDiv({ cls: "unitie-actions" });
  const primary = actions.createDiv();
  const secondary = actions.createDiv();
  const body = panel.createDiv({ cls: "unitie-body" });
  // A followed crumb is removed by the next show(), which would drop focus.
  let focusTitle = false;
  const clear = (): void => {
    primary.empty();
    secondary.empty();
    body.empty();
  };

  function retitle(route: Route, dictionary: Dictionary): void {
    const section = sectionOf(route);
    const focusedTab = tabs.find(({ button }) => button === container.ownerDocument.activeElement);
    for (const { page, button } of tabs) {
      const selected = page === section;
      button.setAttribute("aria-selected", String(selected));
      button.setAttribute("tabindex", (focusedTab ? focusedTab.page === page : selected) ? "0" : "-1");
    }
    panel.setAttribute("aria-labelledby", `unitie-settings-tab-${section}`);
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
      primary.empty();
      const button = primary.createEl("button", { text, cls: "mod-cta", attr: { type: "button" } });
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
    secondaryAction(text, run) {
      secondary.empty();
      const button = secondary.createEl("button", { text, cls: "mod-warning", attr: { type: "button" } });
      button.addEventListener("click", () => { void run(); });
      return button;
    },
  };
}

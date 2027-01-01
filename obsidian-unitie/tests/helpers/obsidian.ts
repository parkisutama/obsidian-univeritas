/** Stands in for the parts of "obsidian" the pickers use: vi.mock("obsidian", () => import("./helpers/obsidian")). */
import type { ElementStub } from "./dom";

export const setIcon = (element: ElementStub, id: string): void => { element.dataset.icon = id; };
export const getIconIds = (): string[] => ["lucide-flag", "lucide-clock", "custom-mark"];

export class FuzzySuggestModal {
  static last?: any;
  placeholder = "";
  constructor(readonly app: unknown) {}
  setPlaceholder(text: string): void { this.placeholder = text; }
  open(): void { FuzzySuggestModal.last = this; }
  renderSuggestion(this: any, match: { item: string }, element: ElementStub): void {
    element.setText(this.getItemText(match.item));
  }
}

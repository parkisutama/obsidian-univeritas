import type { ValueOption } from "../domain/Model";

export function renderValuePage(
  container: HTMLElement,
  option: ValueOption,
  save: (option: ValueOption) => void,
  back: () => void,
): void {
  container.createEl("button", { text: "Back to property" }).addEventListener("click", back);
  container.createEl("h3", { text: option.label || option.value || "New option" });
  const form = container.createEl("form");
  const guidance = form.createEl("label", { text: "When to use this value" }).createEl("textarea");
  guidance.value = option.guidance ?? "";
  form.createEl("button", { text: "Keep guidance", attr: { type: "submit" } });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    save({ ...option, guidance: guidance.value });
  });
}

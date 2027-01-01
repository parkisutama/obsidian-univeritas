export function captureListPosition(list: HTMLElement, control: HTMLElement): () => void {
  const scrollParent = list.closest<HTMLElement>(".view-content") ?? list;
  const scrollTop = scrollParent.scrollTop;
  return () => {
    if (control.isConnected) control.focus({ preventScroll: true });
    scrollParent.scrollTop = scrollTop;
  };
}

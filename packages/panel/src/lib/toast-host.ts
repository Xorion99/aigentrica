// F169-UX-02: the open sheets, so the notices can show inside the topmost one. A modal sheet keeps the focus in itself: a
// notice left outside could be read but not reached from the keyboard, and a click on it would close the sheet.
let hosts: HTMLElement[] = [];
const listeners = new Set<() => void>();
const set = (next: HTMLElement[]) => {
  hosts = next;
  listeners.forEach((l) => l());
};

/** The ref of a sheet: there from its opening to its removal. */
export const toastHost = (el: HTMLElement | null) => {
  if (!el) return;
  set([...hosts, el]);
  return () => set(hosts.filter((h) => h !== el));
};

export const topHost = (): HTMLElement | undefined => hosts.at(-1);
export const onHosts = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

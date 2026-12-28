// #115: a question that arrives is said by its notice (use-panel.ts, toaster.tsx), in every view. The Dev Room's live
// region says only what no notice says: a question already open when the page is loaded, and the next one after an answer.

/** The questions and design requests a notice has said. */
export const saidByNotice = new Set<string>();

export interface Announced {
  ids: readonly string[];
  text: string;
}

/** What the region says now that `items` wait, the first being the one to answer; `before` is what it said last. */
export function announcement(before: Announced, items: readonly { id: string; text: string }[], said: ReadonlySet<string> = saidByNotice): Announced {
  const ids = items.map((item) => item.id);
  const first = items[0];
  if (!first) return { ids, text: "" };
  if (first.id === before.ids[0]) return { ids, text: before.text };
  // Just arrived and said by its notice; one that was already waiting comes up now because the one before it is closed.
  return { ids, text: said.has(first.id) && !before.ids.includes(first.id) ? "" : first.text };
}

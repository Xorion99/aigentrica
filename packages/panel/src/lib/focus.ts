// #116: the Design Studio and the preview are modal and in the address. While one is there, moving the focus to the page
// below puts it behind the window, or on a button there whose tooltip opens over it.
import { parseHash, previewOpen, studioOpen } from "@/lib/route";

/** The address has the studio or the preview over the page («prototypes» becomes the studio a moment later). */
export function sheetInAddress(hash = location.hash): boolean {
  const route = parseHash(hash);
  return route.view === "prototypes" || studioOpen(route) || previewOpen(route);
}

/** The title of the view takes the focus, unless the studio or the preview is over it. */
export function focusViewTitle(): void {
  if (!sheetInAddress()) document.getElementById("view-title")?.focus();
}

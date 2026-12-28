// F169: what the sheets over the Dev Room share, the Design Studio and the full-view preview: the handle that closes them and
// where the focus goes back.
import { GripHorizontalIcon, GripVerticalIcon } from "lucide-react";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { parseHash, previewOpen, studioOpen } from "@/lib/route";
import { cn } from "@/lib/utils";

/**
 * The handle on the sheet's edge (F153-A11Y-03): dragged away from it the sheet follows the pointer and beyond a third of
 * its size it closes, else it goes back; a click, Enter or Space closes it. On the left edge of the studio, on the top one of
 * the preview, inside its bar.
 */
export function SheetHandle({ edge, label, onClose }: { edge: "left" | "top"; label: string; onClose: () => void }) {
  const drag = useRef<{ from: number; by: number } | null>(null);
  const dragged = useRef(false);
  const left = edge === "left";
  const at = (e: ReactPointerEvent<HTMLElement>) => (left ? e.clientX : e.clientY);
  const sheet = (e: ReactPointerEvent<HTMLElement>) => e.currentTarget.closest<HTMLElement>("[data-slot=sheet-content]")!;
  const Icon = left ? GripVerticalIcon : GripHorizontalIcon;
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "absolute z-30 grid cursor-grab touch-none place-items-center border bg-sidebar text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
        left ? "top-1/2 left-0 h-16 w-6 -translate-y-1/2 rounded-r-md border-l-0" : "top-0 left-1/2 h-6 w-16 -translate-x-1/2 rounded-b-md border-t-0",
      )}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { from: at(e), by: 0 };
        dragged.current = false;
        sheet(e).style.transition = "none";
        // Over a frame of another origin the pointer's events go to that page, captured or not.
        sheet(e).dataset.dragging = "";
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        drag.current.by = Math.max(0, at(e) - drag.current.from);
        sheet(e).style.transform = left ? `translateX(${drag.current.by}px)` : `translateY(${drag.current.by}px)`;
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        const el = sheet(e);
        el.style.transition = "";
        delete el.dataset.dragging;
        if (!d || d.by < 4) {
          el.style.transform = "";
          return; // a click: onClick closes
        }
        dragged.current = true;
        if (d.by > (left ? el.offsetWidth : el.offsetHeight) / 3) onClose();
        else el.style.transform = "";
      }}
      onPointerCancel={(e) => {
        drag.current = null;
        delete sheet(e).dataset.dragging;
        sheet(e).style.transition = "";
        sheet(e).style.transform = "";
      }}
      onClick={() => {
        if (dragged.current) dragged.current = false;
        else onClose();
      }}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

/**
 * F153-A11Y-04: at the close the focus goes back where the sheet was opened from, taken when it opens; an address opened
 * directly goes back to the view's title. The studio inside the Dev Room leaves the page meanwhile, so what opened the
 * sheet from there is found again by its id (R54). From one sheet to the other (a notice's link in the preview, Back) the
 * focus is the new one's: false leaves it there, and what was in the old sheet is no opener (F169-A11Y-01).
 */
export function useOpener(open: boolean) {
  const [wasOpen, setWasOpen] = useState(open);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    const from = document.activeElement;
    if (open && !from?.closest("[data-slot=sheet-content]")) setOpener(from instanceof HTMLElement && from !== document.body ? from : null);
  }
  return () => {
    const now = parseHash(location.hash);
    if (studioOpen(now) || previewOpen(now)) return false;
    return opener?.isConnected ? opener : (opener?.id && document.getElementById(opener.id)) || document.getElementById("view-title");
  };
}

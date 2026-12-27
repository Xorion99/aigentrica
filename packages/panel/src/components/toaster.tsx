// Short notices (F66-UX-08): our own instead of Sonner, which injects an inline <style> that the CSP 'self' blocks. One
// live region, read by screen readers; each notice stays 6 s or until closed, 10 s when it has a link (F169, R52), and the
// time stops under the pointer or the focus. With the page in the background and the browser's permission, also a system
// notification.
import { XIcon } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { onHosts, topHost } from "@/lib/toast-host";

interface Action {
  text: string;
  /** The link's name, with what it opens (2.4.4). */
  label: string;
  href: string;
}

interface Toast {
  id: number;
  text: string;
  /** It says something of the project shown (F168). */
  own: boolean;
  action: Action | undefined;
}

let toasts: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function dismiss(id: number) {
  toasts = toasts.filter((x) => x.id !== id);
  emit();
}

/** `own`: about the project shown, such as a new question or its answer; it goes away with the project (dropOwnToasts). */
export function toast(text: string, notifyInBackground = false, own = notifyInBackground, action?: Action) {
  toasts = [...toasts.slice(-2), { id: next++, text, own, action }];
  emit();
  if (notifyInBackground && document.visibilityState !== "visible" && "Notification" in window && Notification.permission === "granted") {
    const notification = new Notification(t.title, { body: text });
    notification.onclick = () => {
      window.focus();
      if (action) location.hash = action.href;
      notification.close();
    };
  }
}

/** Another project opens: the notices of the one left do not follow there (F168, R66). */
export function dropOwnToasts() {
  if (!toasts.some((x) => x.own)) return;
  toasts = toasts.filter((x) => !x.own);
  emit();
}

/** The studio opens: the notices that lead there have nothing left to say, and would cover the answer (F169-UX-04). */
export function dropLinkToasts() {
  if (!toasts.some((x) => x.action)) return;
  toasts = toasts.filter((x) => !x.action);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function Notice({ notice: { id, text, action } }: { notice: Toast }) {
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = pointed || focused;
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => dismiss(id), action ? 10_000 : 6000);
    return () => clearTimeout(timer);
  }, [held, id, action]);
  return (
    <div
      data-slot="toast"
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className="flex items-start gap-3 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg animate-in fade-in-0 slide-in-from-bottom-2"
    >
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <p className="[overflow-wrap:anywhere]">{text}</p>
        {action && (
          <a href={action.href} aria-label={action.label} className={buttonVariants({ size: "sm" })} onClick={() => dismiss(id)}>
            {action.text}
          </a>
        )}
      </div>
      <Button variant="ghost" size="icon-sm" onClick={() => dismiss(id)} aria-label={t.close}>
        <XIcon />
      </Button>
    </div>
  );
}

/** The region that says the notices says each one alone (a status is atomic by itself), and stays where it is, so it is heard over a modal too; the notices go in the topmost open sheet (F169-UX-02). */
export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  const host = useSyncExternalStore(onHosts, topHost);
  const notices = list.length > 0 && (
    <div className="fixed right-(--toast-right,1rem) bottom-(--toast-bottom,1rem) left-(--toast-left,auto) z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {list.map((x) => (
        <Notice key={x.id} notice={x} />
      ))}
    </div>
  );
  return (
    <>
      <div role="status" aria-live="polite" aria-atomic="false" className="sr-only">
        {list.map((x) => (
          <p key={x.id}>{x.text}</p>
        ))}
      </div>
      {host ? createPortal(notices, host) : notices}
    </>
  );
}

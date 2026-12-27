// The full-view preview over the Dev Room (F169-06, f169-design.md §5): the app, the prototype or both at their real size,
// without zoom, and the clicks go straight to the page. It rises from the bottom and covers the window; the terminals go on
// below. It opens with «preview=1» in the address, so Back closes it, and device and view are the Dev Room's own. Opening and
// closing it the app starts again from the address written (the user's choice, 2026-12-27): a frame moved in the page reloads.
import { ExternalLinkIcon, RefreshCwIcon, XIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { SheetHandle, useOpener } from "@/components/sheet-edge";
import { usePanelContext } from "@/components/panel-context";
import { AppBadge, AppFrame, AppMessage, AppNote, stateText } from "@/components/studio/app";
import { Devices } from "@/components/studio/bar";
import { CanvasMessage, Frame, noPrototype } from "@/components/studio/canvas";
import { blockedText, Views } from "@/components/studio/environment";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDesigns } from "@/hooks/use-designs";
import { besideFits, deviceChange, modeChange, PREVIEW_MARGIN } from "@/lib/app";
import { t } from "@/lib/i18n";
import { navigate, previewOpen, studioLink, withoutPreview } from "@/lib/route";
import { GAP, type Device } from "@/lib/studio";
import { cn } from "@/lib/utils";
import { useDevRoomCanvas, useSelection } from "@/views/prototypes";

const TITLE = "preview-title";
type Side = "prototype" | "app";

const Hint = ({ text, children }: { text: string; children: React.ReactElement }) => (
  <Tooltip>
    <TooltipTrigger render={children} />
    <TooltipContent>{text}</TooltipContent>
  </Tooltip>
);

function Preview({ onClose }: { onClose: () => void }) {
  const { route } = usePanelContext();
  const designs = useDesigns();
  const params = Object.fromEntries(route.params);
  const { selection } = useSelection(designs.data ?? [], params);
  const { choice, shows, device, app } = useDevRoomCanvas(true, params, selection, designs.data && designs.data.length);
  const go = (changes: Record<string, string>) => navigate(studioLink({ ...params, ...changes }));
  const { version, screen, rev, project } = selection;
  const chooseDevice = (d: Device) => {
    const changes = deviceChange(shows, selection, d);
    if (!changes) return;
    area?.scrollTo(0, 0);
    go(changes);
  };

  const [area, setArea] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    if (!area) return;
    const observer = new ResizeObserver(() => setWidth(area.clientWidth));
    observer.observe(area);
    return () => observer.disconnect();
  }, [area]);
  // Side by side only if both fit at their real size, else one at a time (the user's choice, 2026-12-27).
  const [side, setSide] = useState<Side>("app");
  const oneOfTwo = shows === "compare" && !besideFits(device, width);
  const seen = (which: Side) => (shows === "compare" ? !oneOfTwo || side === which : shows === which);
  const full = device === "desktop";
  const withApp = seen("app");

  const none = shows === "app" ? null : noPrototype(designs, selection);
  // The one not in view stays loaded, out of the page: it takes no focus (A10).
  const place = (which: Side, frame: ReactNode) => (
    <div key={which} hidden={!seen(which)} className={cn(full && "size-full")}>
      {frame}
    </div>
  );
  const reason = blockedText(choice);
  const command = cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline");
  const word = "@max-[72rem]:sr-only";
  return (
    <div className="@container flex h-full flex-col bg-canvas">
      <header className="relative flex h-12 shrink-0 items-center justify-between gap-2 border-b bg-sidebar px-2">
        <h1 id={TITLE} tabIndex={-1} className="sr-only">
          {t.app.previewName}
        </h1>
        {/* First in the order of Tab, with ×, before the page in the frame (A7). */}
        <SheetHandle edge="top" label={t.app.closePreview} onClose={onClose} />
        <div className="flex shrink-0 items-center gap-2">
          <Devices device={device} group={version?.group} free={shows === "app"} onDevice={chooseDevice} column="bar" />
          <Views label={t.app.view} reason="preview-reason" mode={shows} choice={choice} onMode={(next) => go(modeChange(next, choice, version))} />
          <span id="preview-reason" className="sr-only">
            {reason}
          </span>
          {oneOfTwo && (
            <ToggleGroup aria-label={t.app.seen} variant="outline" size="sm" spacing={0} value={[side]} onValueChange={([next]) => next && setSide(next as Side)}>
              <ToggleGroupItem value="prototype">{t.app.views.prototype}</ToggleGroupItem>
              <ToggleGroupItem value="app">{t.app.views.app}</ToggleGroupItem>
            </ToggleGroup>
          )}
        </div>
        <div className="flex min-w-0 items-center justify-end gap-2 pl-10">
          {withApp ? (
            <>
              <span className="min-w-0 truncate font-mono text-body-sm">{app.label}</span>
              <AppBadge app={app} />
              {app.address && (
                <>
                  <Hint text={t.app.reload}>
                    <Button variant="outline" size="sm" onClick={app.reload}>
                      <RefreshCwIcon aria-hidden />
                      <span className={word}>{t.app.reload}</span>
                    </Button>
                  </Hint>
                  <Hint text={`${t.app.openBrowser} ${t.app.newTab}`}>
                    <a href={app.url} target="_blank" rel="noopener noreferrer" className={command}>
                      <ExternalLinkIcon aria-hidden />
                      <span className={word}>{t.app.openBrowser}</span>
                      <span className="sr-only"> {t.app.newTab}</span>
                    </a>
                  </Hint>
                </>
              )}
            </>
          ) : (
            screen &&
            rev !== undefined && (
              <span className="min-w-0 truncate text-body-sm">
                {screen.name} · {t.design.revision(rev)}
              </span>
            )
          )}
          <Hint text={t.app.closePreview}>
            <Button variant="ghost" size="icon-sm" aria-label={t.app.closePreview} onClick={onClose}>
              <XIcon aria-hidden />
            </Button>
          </Hint>
        </div>
      </header>
      <p role="status" className="sr-only">
        {withApp && app.address && app.state ? t.app.announce(stateText(app)) : ""}
      </p>
      <div className="relative min-h-0 flex-1">
        {/* A9: a frame taller than the window scrolls, from the keyboard too. */}
        <div ref={setArea} {...(!full && { tabIndex: 0, role: "region", "aria-label": t.app.previewArea })} className="flex size-full overflow-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
          {none ? (
            none
          ) : shows === "app" && !app.shown ? (
            <CanvasMessage>
              <AppMessage app={app} />
            </CanvasMessage>
          ) : (
            <div className={cn("m-auto flex", full && "size-full")} style={full ? undefined : { gap: GAP, padding: PREVIEW_MARGIN }}>
              {shows !== "app" && project && version && screen && rev !== undefined && place("prototype", <Frame key={`${version.id}/${rev}`} project={project.id} screen={version.id} name={screen.name} n={rev} device={device} scale={1} interact full />)}
              {shows !== "prototype" && place("app", <AppFrame app={app} device={device} scale={1} interact full />)}
            </div>
          )}
        </div>
        {withApp && <AppNote app={app} />}
      </div>
    </div>
  );
}

export function PreviewSheet() {
  const { route } = usePanelContext();
  const open = previewOpen(route);
  const back = useOpener(open);
  const close = () => navigate(withoutPreview(route));
  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        initialFocus={() => document.getElementById(TITLE)}
        finalFocus={back}
        aria-labelledby={TITLE}
        className="h-dvh! gap-0 p-0 data-[side=bottom]:border-t-0 data-[side=bottom]:data-ending-style:translate-y-full data-[side=bottom]:data-starting-style:translate-y-full"
      >
        {open && <Preview onClose={close} />}
      </SheetContent>
    </Sheet>
  );
}

// The panel's restart (F147-05), from the sidebar, the common settings and «Update now»: one step for every button, so
// two never restart it together.
import { LoaderIcon, RotateCwIcon } from "lucide-react";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { OFF } from "@/components/form-parts";
import { usePanelContext } from "@/components/panel-context";
import { panelRestarted, terminalsElsewhere } from "@/components/terminals";
import { toast } from "@/components/toaster";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UnsavedDialog } from "@/components/unsaved";
import { getJson, post } from "@/lib/api";
import { t } from "@/lib/i18n";
import { discardAll, unsaved } from "@/lib/settings-store";
import { termHeaders } from "@/lib/terminal";
import { cn } from "@/lib/utils";

/** How long the page waits for the restarted panel before saying it did not come back. */
const RESTART_WAIT_MS = 20_000;

/** `asking`: the panel has not said yet whether it restarts; it may answer with open terminals. */
type Step = "idle" | "asking" | "restarting" | "lost";
let step: Step = "idle";
const listeners = new Set<() => void>();
const setStep = (next: Step) => {
  step = next;
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useRestartStep = (): Step => useSyncExternalStore(subscribe, () => step);

/**
 * The panel starts the installed version with the same port and token and closes; the page waits until the panel answers
 * with that version, then reloads. F153-08: with open terminals the panel answers 409 with how many, which this gives
 * back; only `force`, after the question, closes them. `running`: the version of the panel that restarts.
 */
export async function restartPanel(running: string | undefined, force = false): Promise<number | null> {
  if (step === "asking" || step === "restarting") return null;
  setStep("asking");
  const reply = await post("/api/panel/restart", force ? { force: true } : {}, termHeaders());
  const open = (reply.json as { terminals?: unknown } | null)?.terminals;
  if (reply.status === 409 && typeof open === "number") {
    setStep("idle");
    return open;
  }
  if (reply.status !== 202) {
    setStep("idle");
    toast(t.restart.refused(reply.text || t.noResponse));
    return null;
  }
  setStep("restarting");
  if (force) panelRestarted();
  const to = (reply.json as { version: string }).version;
  const back = async () =>
    (await getJson<{ version: string }>("/api/state"))?.version === to && (to !== running || (await getJson<{ restart: boolean }>("/api/settings"))?.restart === false);
  for (const end = Date.now() + RESTART_WAIT_MS; Date.now() < end; ) {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    if (await back()) {
      discardAll();
      location.reload();
      return null;
    }
  }
  setStep("lost");
  return null;
}

export const sidebarButton =
  "h-7 justify-start gap-1.5 border-warn/50 text-warn hover:text-warn group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0";

/**
 * «Restart with vX.Y.Z». No confirmation while nothing is lost; with open terminals the page asks before restarting.
 * F161-23: without `version` it is «Restart the panel» of the common settings, which may start this same version again;
 * the page then waits until the panel works with the saved entries. Changes not saved there are asked about first.
 * `children`: the button of «Update now» (F176-07), which is not the sidebar's.
 */
export function RestartButton({ version, children }: { version?: string; children?: ReactNode }) {
  const { panel, project } = usePanelContext();
  const [unsavedAsk, setUnsavedAsk] = useState(false);
  const [ask, setAsk] = useState<number | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const now = useRestartStep();
  const restart = async (force: boolean) => {
    setAsk(null);
    const open = await restartPanel(panel?.version, force);
    if (open === null) return;
    // Forced and refused again: the terminals are another browser's, which this page cannot close (SEC-153-08).
    if (force) toast(t.restart.refused(t.restart.elsewhere));
    else setAsk(open);
  };
  if (now === "lost")
    return (
      <p role="alert" className="text-body-sm text-destructive group-data-[collapsible=icon]:sr-only">
        {t.restart.lost}
      </p>
    );
  const busy = now !== "idle";
  return (
    <>
      <Button
        variant={children ? "default" : "outline"}
        size="sm"
        title={version && !children ? t.restart.hint : undefined}
        focusableWhenDisabled
        disabled={busy}
        className={cn(OFF, version && !children && sidebarButton)}
        onClick={() => (unsaved().length > 0 ? setUnsavedAsk(true) : void restart(false))}
      >
        {busy ? <LoaderIcon aria-hidden className="animate-spin" /> : <RotateCwIcon aria-hidden />}
        <span className="group-data-[collapsible=icon]:sr-only">{busy ? t.restart.restarting : (children ?? (version ? t.restart.label(version) : t.settings.restart))}</span>
      </Button>
      <UnsavedDialog
        restart
        open={unsavedAsk}
        onStay={() => setUnsavedAsk(false)}
        onConfirm={() => {
          setUnsavedAsk(false);
          void restart(false);
        }}
      />
      <Dialog open={ask !== null} onOpenChange={(open) => !open && setAsk(null)}>
        <DialogContent initialFocus={cancel}>
          <DialogHeader>
            <DialogTitle>{t.restart.askTitle}</DialogTitle>
            <DialogDescription>{ask !== null ? t.restart.askText(ask, terminalsElsewhere(project)) : ""}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button ref={cancel} variant="outline" onClick={() => setAsk(null)}>
              {t.restart.askCancel}
            </Button>
            <Button variant="destructive" onClick={() => void restart(true)}>
              {t.restart.askConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

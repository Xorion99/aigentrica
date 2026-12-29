// The version in the sidebar and the automatic update (F150-09, in place of F118's «Update to vX.Y.Z», which wrote the
// pinned version in Claude Code's configuration). With the launcher the sidebar shows «Restart with vX.Y.Z» or, when
// something stopped the automatic update, a signal that leads to System, where AutoUpdateCard shows update.json, the
// switch and «Update now» (F176-07, update-now.tsx). Without the launcher «Update to vX.Y.Z» only gives the install command: the page writes no configuration.
import { AlertTriangleIcon, ArrowUpCircleIcon, CheckIcon, CopyIcon, ExternalLinkIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { sidebarButton } from "@/components/restart";
import { toast } from "@/components/toaster";
import { UpdateNow } from "@/components/update-now";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { loadUpdate, useAutoUpdate } from "@/hooks/use-auto-update";
import { post } from "@/lib/api";
import { date, t, time } from "@/lib/i18n";
import { href } from "@/lib/route";
import { updateBox, type AutoUpdate } from "@/lib/update";

type Scope = "user" | "project" | "local";
/** /api/client (F118-04): Stitch only since F150-09. */
export interface ClientState {
  /** Where the key in effect is; `common`: without the project's own (F166-06). */
  stitch: Scope | null;
  common: Scope | null;
  /** The git repository the project's own key is for, subfolders and worktrees included (K10); null outside git. */
  repository: string | null;
  /** The Stitch notice of F108-03, in the server's language (F118-07). */
  notice: string;
}

const when = (iso: string | null) => (iso ? `${date(iso)} ${time(iso)}` : t.auto.never);

function Command({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-md border bg-muted p-2">
      <code className="min-w-0 flex-1 font-mono text-mono-sm break-all">{text}</code>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={copied ? t.upgrade.copied : t.upgrade.copy}
        onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
      >
        {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
      </Button>
    </div>
  );
}

const NOTICE_KEY = "aigentrica.panel.autoUpdateNotice";

/**
 * PRIV-150-05 (F150-05): once per browser, the panel says that AIgentrica updates by itself and where to turn it off.
 * Closed, it does not come back; the setting itself stays in System.
 */
function AutoNotice() {
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem(NOTICE_KEY) === "1";
    } catch {
      return true;
    }
  });
  if (seen) return null;
  const close = () => {
    try {
      localStorage.setItem(NOTICE_KEY, "1");
    } catch {
      // without storage it comes back at the next load: harmless
    }
    setSeen(true);
  };
  return (
    <div className="flex items-start gap-1 rounded-md border p-2 text-body-sm text-muted-foreground group-data-[collapsible=icon]:hidden">
      <p className="min-w-0 flex-1">
        {t.upgrade.notice}{" "}
        <a href={href("system")} className="underline">
          {t.upgrade.noticeLink}
        </a>
      </p>
      <Button variant="ghost" size="icon-sm" aria-label={t.upgrade.noticeClose} onClick={close}>
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}

/** A signal of the sidebar that leads to System, where the card says what to do. */
function SystemSignal({ text, title }: { text: string; title?: string }) {
  return (
    <Button variant="outline" size="sm" className={sidebarButton} title={title} nativeButton={false} render={<a href={href("system")} />}>
      <AlertTriangleIcon aria-hidden />
      <span className="group-data-[collapsible=icon]:sr-only">{text}</span>
    </Button>
  );
}

/**
 * The sidebar under the version: a problem with the automatic update first, then a Node to update (F161-15), then
 * «Update to vX.Y.Z» without the launcher; otherwise nothing.
 */
export function UpdateSignal() {
  const update = useAutoUpdate();
  const [open, setOpen] = useState(false);
  if (!update) return null;
  if (update.problem) return <SystemSignal text={t.upgrade.problem} title={t.upgrade.problemHint} />;
  if (update.node) return <SystemSignal text={t.nodeUpdate.signal} />;
  if (update.launcher) return update.launcher.autoUpdate ? <AutoNotice /> : null;
  const { latest } = update;
  if (!latest) return null;
  return (
    <>
      <Button variant="outline" size="sm" className={sidebarButton} onClick={() => setOpen(true)}>
        <ArrowUpCircleIcon aria-hidden />
        <span className="group-data-[collapsible=icon]:sr-only">{t.upgrade.label(latest)}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.upgrade.title(latest)}</DialogTitle>
            <DialogDescription>{update.oldNpm ? t.auto.oldNpm(update.oldNpm) : update.install ? t.upgrade.install : t.upgrade.source}</DialogDescription>
          </DialogHeader>
          {update.install && <Command text={update.install} />}
          <DialogFooter>
            <Button variant="outline" autoFocus onClick={() => setOpen(false)}>
              {t.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * System, at the top (SEC-161-23): this panel's Node has known vulnerabilities. A section with its heading, not an alert
 * repeated at every opening (A11Y-161-34); it goes away by itself when Node is updated.
 */
export function NodeCard() {
  const node = useAutoUpdate()?.node;
  if (!node) return null;
  const n = t.nodeUpdate;
  return (
    <Alert role="region" aria-labelledby="node-update" className="gap-3 border-warn/50 bg-warn/10 p-4 lg:col-span-2">
      <h2 id="node-update" className="flex items-center gap-2 text-headline-md font-semibold text-warn">
        <AlertTriangleIcon aria-hidden className="size-4 shrink-0" />
        {n.head}
      </h2>
      <p>{(node.own ? n.own : n.user)(node.version, node.minimum)}</p>
      {node.own && (
        <Button className="justify-self-start" nativeButton={false} render={<a href={n.url} target="_blank" rel="noreferrer" />}>
          {n.download}
          <ExternalLinkIcon aria-hidden />
          <span className="sr-only">{t.app.newTab}</span>
        </Button>
      )}
    </Alert>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
      <dt className="text-body-md text-muted-foreground">{label}</dt>
      <dd className="text-body-md">{children}</dd>
    </div>
  );
}

/** Why this installation does not update by itself, without the launcher. */
const noLauncher = (oldNpm: string | null) => (oldNpm ? t.auto.oldNpm(oldNpm) : t.auto.noLauncher);

type Launcher = NonNullable<AutoUpdate["launcher"]>;

/** What stopped the automatic update. */
function Problems({ l, version, refused }: { l: Launcher; version: string; refused: Launcher["refused"] }) {
  const a = t.auto;
  const inactive = l.autoUpdate && l.inactive !== "off" ? l.inactive : null;
  if (refused.length === 0 && !l.deprecated && !inactive) return null;
  return (
    <div role="status" className="flex flex-col gap-1 rounded-md border border-warn/50 p-3 text-body-md">
      {refused.map((r) => (
        <p key={r.version}>
          {a.refused(r.version, l.current ?? version)} <span className="font-mono text-mono-sm text-muted-foreground">{r.reason}</span>
        </p>
      ))}
      {l.deprecated && <p>{a.deprecated(l.current ?? version)}</p>}
      {inactive && <p>{a.inactive[inactive]}</p>}
    </div>
  );
}

/** update.json as it is. */
function Facts({ l, version }: { l: Launcher; version: string }) {
  const a = t.auto;
  return (
    <dl className="divide-y">
      <Line label={a.inUse}>
        <span className="font-mono">v{version}</span>
        {/* F176-07: the panel restarts without waiting for the sessions, which move on at a quiet moment. */}
        {l.current && l.current !== version && <span className="text-muted-foreground"> · {a.sessions(l.current)}</span>}
        {l.previous && <span className="text-muted-foreground"> · {a.previous(l.previous)}</span>}
      </Line>
      <Line label={a.lastCheck}>
        {when(l.lastCheck)}
        {l.lastCheck && l.lastCheck !== l.lastCheckOk && <span className="text-muted-foreground"> · {a.notReached}</span>}
        {l.latestSeen && <span className="text-muted-foreground"> · {a.latestSeen(l.latestSeen)}</span>}
      </Line>
      <Line label={a.lastUpdate}>{l.lastUpdate ? a.updated(l.lastUpdate.version, when(l.lastUpdate.at)) : a.never}</Line>
      {l.lastError && (
        <Line label={a.lastError}>
          {when(l.lastError.at)} · <span className="font-mono text-mono-sm break-all">{l.lastError.message}</span>
        </Line>
      )}
    </dl>
  );
}

/** System › «Automatic update» (F150-09): update.json as it is, the switch (autoUpdate in config.json) and «Update now». */
export function AutoUpdateCard() {
  const update = useAutoUpdate();
  const [saving, setSaving] = useState(false);
  const a = t.auto;
  if (!update) return null;
  const l = update.launcher;
  // «Update now» says it already, in its place.
  const box = update.canUpdate ? updateBox(update) : null;
  const refused = l?.refused.filter((r) => box?.kind !== "refused" || r.version !== box.version) ?? [];

  const turn = async (on: boolean) => {
    setSaving(true);
    const reply = await post("/api/update/auto", { on });
    setSaving(false);
    if (reply.status === 200) {
      toast(a.saved(on));
      await loadUpdate();
    } else toast(a.failed(reply.text || t.noResponse));
  };

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>
          <h2 className="text-headline-md font-semibold">{a.head}</h2>
        </CardTitle>
        <CardDescription>{l ? a.hint(l.waitHours) : noLauncher(update.oldNpm)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!l && (update.install ? <Command text={update.install} /> : <p className="text-body-md">{t.upgrade.source}</p>)}
        {l && (
          <>
            {update.canUpdate && <UpdateNow update={update} />}
            {l.updateCheck && !l.configLocked ? (
              <Field orientation="horizontal" className="items-start justify-between gap-4">
                <FieldContent>
                  <FieldLabel id="auto-update-label" htmlFor="auto-update">
                    {a.switchLabel}
                  </FieldLabel>
                  <FieldDescription id="auto-update-hint">{a.switchHint}</FieldDescription>
                </FieldContent>
                <Switch id="auto-update" aria-labelledby="auto-update-label" aria-describedby="auto-update-hint" checked={l.autoUpdate} disabled={saving} onCheckedChange={(on) => void turn(on)} />
              </Field>
            ) : (
              <p className="text-body-md text-warn">{l.configLocked ? a.locked : a.checkOff}</p>
            )}
            <Problems l={l} version={update.version} refused={refused} />
            <Facts l={l} version={update.version} />
            {!update.canUpdate && (
              <div className="flex flex-col gap-2">
                <p className="text-body-md">{update.install ? a.byHand : a.now}</p>
                <Command text={update.install ?? "aigentrica-mcp update"} />
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

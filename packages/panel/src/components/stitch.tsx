// Stitch in the Design Studio (F118-07, spec in plan/118 §5–6, PRIV-STITCH-01..03): a status line in three states and,
// when Stitch is not configured, a guided activation in two steps: first the F108-03 notice (the server's own text, in
// its language), then the key, which goes once to POST /api/client/stitch and from there to `claude mcp add-json` at user
// scope. The key lives only in this component's state for the length of the dialog: the field is emptied after every
// write, failed or not, and nothing echoes it back. Accepting the notice per project stays in design.json, at the first
// screen (F108-03): the dialog records nothing.
// Since F166-07 the same two steps also add or change the key of one project, at local scope, from System (StitchKey).
import { CircleAlertIcon, CircleCheckIcon, CircleDashedIcon, EyeIcon, EyeOffIcon, LoaderIcon } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { HINT } from "@/components/form-parts";
import { toast } from "@/components/toaster";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useResource } from "@/hooks/use-panel";
import { post } from "@/lib/api";
import { serverLang, t } from "@/lib/i18n";
import { href } from "@/lib/route";
import type { ClientState } from "@/components/upgrade";

/** The same rule as the server's (client-config.ts, SEC-CFG-03), only to say what is wrong before sending. */
const KEY = /^[\x21-\x7E]{10,512}$/;

/** The key of one project: the repository it is for, and whether it takes the place of one already there. */
interface Own {
  repository: string | null;
  replace: boolean;
}
type Refusal = { reason: string; scope?: ClientState["stitch"] };

/** Why the configuration was not written; `half`: the old key is gone, and what is in effect now. */
function refusalText({ reason, scope }: Refusal, own: Own | null): string {
  const s = t.studio;
  if (reason === "half") return scope ? s.half : s.halfNone;
  if (reason === "ambiguous") return s.ambiguous;
  if (reason === "not-there") return s.notThere;
  if (own && (reason === "failed" || reason === "no-claude")) return own.replace ? s.changeFailed : s.ownFailed;
  return s.failed(reason);
}
/** `half` too changed the configuration: the state shown is read again. */
const refusalOf = (reply: { status: number; json: unknown }): Refusal => {
  const result = reply.json as Partial<Refusal> | null;
  return { ...result, reason: result?.reason ?? (reply.status === 0 ? "offline" : "failed") };
};

function Activation({ notice, onlyNotice, own = null, open, onOpenChange, onWritten, onHalf }: { notice: string; onlyNotice: boolean; own?: Own | null; open: boolean; onOpenChange: (open: boolean) => void; onWritten: () => void; onHalf?: () => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [key, setKey] = useState("");
  const [shown, setShown] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [failed, setFailed] = useState<Refusal | null>(null);
  const [writing, setWriting] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  // A new step moves the focus to its title (spec §6). Each opening is a new component (key in StitchStatus): step 1,
  // empty field.
  useEffect(() => {
    if (open) title.current?.focus();
  }, [open, step]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!KEY.test(key)) return setInvalid(key === "" ? t.studio.keyEmpty : t.studio.keyInvalid);
    setInvalid(null);
    setFailed(null);
    setWriting(true);
    const reply = await post("/api/client/stitch", own ? { key, scope: "local", replace: own.replace } : { key });
    // Emptied after every write, failed or not (PRIV-STITCH-03).
    setKey("");
    setWriting(false);
    if ((reply.json as { ok?: boolean } | null)?.ok) {
      onOpenChange(false);
      onWritten();
      toast(t.studio.written);
      return;
    }
    const refused = refusalOf(reply);
    setFailed(refused);
    if (refused.reason === "half") onHalf?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" initialFocus={title}>
        {step === 1 ? (
          <>
            <DialogHeader>
              {!onlyNotice && <p className="text-label-sm text-muted-foreground">{t.studio.step(1)}</p>}
              <DialogTitle ref={title} tabIndex={-1} className="outline-none">
                {t.studio.noticeTitle}
              </DialogTitle>
              <DialogDescription lang={serverLang} className="text-body-md">
                {notice}
              </DialogDescription>
            </DialogHeader>
            {onlyNotice && <p className="text-body-md text-muted-foreground">{t.studio.noticeOnly}</p>}
            <DialogFooter>
              {onlyNotice ? (
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  {t.close}
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={() => onOpenChange(false)}>
                    {own ? t.gh.cancel : t.studio.skip}
                  </Button>
                  <Button onClick={() => setStep(2)}>{t.studio.read}</Button>
                </>
              )}
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
            <DialogHeader>
              <p className="text-label-sm text-muted-foreground">{t.studio.step(2)}</p>
              <DialogTitle ref={title} tabIndex={-1} className="outline-none">
                {t.studio.keyTitle}
              </DialogTitle>
              <DialogDescription className="text-body-md">{own ? t.projectSettings.stitchPrivacy : t.studio.keyPrivacy}</DialogDescription>
              {own?.repository && <p className="text-body-md wrap-anywhere text-muted-foreground">{t.projectSettings.stitchRepository(own.repository)}</p>}
            </DialogHeader>
            <Field data-invalid={invalid ? true : undefined}>
              <FieldLabel htmlFor="stitch-key">{t.studio.keyLabel}</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="stitch-key"
                  type={shown ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  autoCapitalize="off"
                  value={key}
                  onChange={(event) => setKey(event.target.value)}
                  aria-invalid={invalid ? true : undefined}
                  aria-describedby={invalid ? "stitch-key-help stitch-key-error" : "stitch-key-help"}
                  className="font-mono"
                />
                <Button type="button" variant="outline" size="icon" aria-label={shown ? t.studio.hide : t.studio.show} aria-pressed={shown} onClick={() => setShown(!shown)}>
                  {shown ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
                </Button>
              </div>
              <FieldDescription id="stitch-key-help">
                {t.studio.keyHelp}{" "}
                <a href="https://stitch.google.com/settings" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  {t.studio.keyLink}
                </a>
              </FieldDescription>
              {invalid && <FieldError id="stitch-key-error">{invalid}</FieldError>}
            </Field>
            {failed && (
              <div role="alert" className="grid gap-2 text-body-md text-destructive">
                <p>{refusalText(failed, own)}</p>
                {(failed.reason === "failed" || failed.reason === "no-claude") && !own?.replace && (
                  <code className="rounded-md border bg-muted p-2 font-mono text-mono-sm break-all text-foreground">{own ? t.studio.manual.replace("--scope user", "--scope local") : t.studio.manual}</code>
                )}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStep(1)} disabled={writing}>
                {t.studio.back}
              </Button>
              <Button type="submit" disabled={writing}>
                {writing && <LoaderIcon aria-hidden className="animate-spin" />}
                {writing ? t.studio.writing : t.studio.write}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The status line at the top of the Design Studio: not configured, configured with the notice still to accept, in use
 * (notice accepted in n projects). Not a live region (spec §5): the toast announces a change. Without /api/client
 * (a panel started without the client's configuration) there is no line.
 */
export function StitchStatus({ accepted }: { accepted: number }) {
  const client = useResource<ClientState>("/api/client", true);
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  const [written, setWritten] = useState(false);
  const data = client.data;
  if (!data) return null;
  const scope = data.stitch;
  const Icon = scope === null ? CircleDashedIcon : accepted > 0 ? CircleCheckIcon : CircleAlertIcon;
  const tone = scope === null ? "" : accepted > 0 ? "text-ok" : "text-warn";
  const text = written ? t.studio.written : scope === null ? t.studio.none : accepted > 0 ? t.studio.inUse(accepted) : t.studio.configured(t.upgrade.scopes[scope]);
  return (
    // Not a live region (F118-02 spec): the status is read where it is, not announced on load.
    <Alert role={undefined}>
      <Icon aria-hidden className={tone} />
      <AlertDescription className="text-body-md text-foreground">
        {text}
        {/* F166-07: the key of this project is added, changed or removed in System. */}
        {scope !== null && (
          <a href={href("system")} className="mt-1 block w-fit underline underline-offset-4">
            {t.projectSettings.title}
          </a>
        )}
      </AlertDescription>
      {(scope === null || accepted === 0) && (
        <AlertAction>
          <Button variant={scope === null ? "default" : "link"} size="sm" onClick={() => {
              setRound(round + 1);
              setOpen(true);
            }}
          >
            {scope === null ? t.studio.use : t.studio.readNotice}
          </Button>
        </AlertAction>
      )}
      <Activation
        key={round}
        notice={data.notice}
        onlyNotice={scope !== null}
        open={open}
        onOpenChange={setOpen}
        onWritten={() => {
          setWritten(true);
          client.reload();
        }}
      />
    </Alert>
  );
}

/** «Go back to the common key», or «Remove the key» without one: what it changes, then `remove`. */
function DropKey({ name, common, open, onOpenChange, onDropped, finalFocus }: { name: string; common: boolean; open: boolean; onOpenChange: (open: boolean) => void; onDropped: () => void; finalFocus: () => HTMLElement | true }) {
  const p = t.projectSettings;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Refusal | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const drop = async () => {
    setBusy(true);
    setFailed(null);
    const reply = await post("/api/client/stitch", { scope: "local", remove: true });
    setBusy(false);
    if (!(reply.json as { ok?: boolean } | null)?.ok) return setFailed(refusalOf(reply));
    onDropped();
    onOpenChange(false);
    toast(p.savedToast(name, p.saved.noStitch));
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" initialFocus={title} finalFocus={finalFocus}>
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1} className="outline-none">
            {common ? p.stitchBackTitle : p.stitchRemoveTitle}
          </DialogTitle>
          <DialogDescription className="text-body-md">{common ? p.stitchBackText(name) : p.stitchRemoveText(name)}</DialogDescription>
        </DialogHeader>
        {failed && (
          <p role="alert" className="text-body-md text-destructive">
            {refusalText(failed, { repository: null, replace: true })}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t.gh.cancel}
          </Button>
          <Button onClick={() => void drop()} disabled={busy}>
            {busy && <LoaderIcon aria-hidden className="animate-spin" />}
            {common ? p.stitchBack : p.stitchRemove}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** F166-07: the row of «This project's settings»: which key is in effect, and the project's own over the common one. */
export function StitchKey({ name }: { name: string }) {
  const p = t.projectSettings;
  const client = useResource<ClientState>("/api/client", true);
  const [dialog, setDialog] = useState<"key" | "drop" | null>(null);
  const [round, setRound] = useState(0);
  const main = useRef<HTMLButtonElement>(null);
  const dropped = useRef(false);
  const data = client.data;
  if (!data) return null;
  const own = data.stitch === "local";
  const show = (which: "key" | "drop") => {
    dropped.current = false;
    setRound(round + 1);
    setDialog(which);
  };
  const close = (open: boolean) => !open && setDialog(null);
  return (
    <div className="grid items-start gap-x-6 gap-y-2 py-3.5 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex min-w-0 flex-col gap-0.5">
        <p id="project-stitch" className="text-title-md font-medium">
          {p.stitch}
        </p>
        <p className={HINT}>{p.stitchHelp}</p>
        <p id="project-stitch-now" className="text-body-sm">
          {data.stitch === "project" && <CircleAlertIcon aria-hidden className="mr-1.5 inline size-3.5 align-[-2px] text-warn" />}
          {p.stitchNow[data.stitch ?? "none"]}
        </p>
      </div>
      <div role="group" aria-labelledby="project-stitch" aria-describedby="project-stitch-now" className="flex flex-wrap gap-2 lg:justify-end">
        {own && (
          <Button variant="ghost" size="sm" onClick={() => show("drop")}>
            {data.common ? p.stitchBack : p.stitchRemove}
          </Button>
        )}
        <Button key="main" ref={main} variant="outline" size="sm" onClick={() => show("key")}>
          {own ? p.stitchChange : p.stitchAdd}
        </Button>
      </div>
      <Activation key={`key-${round}`} notice={data.notice} onlyNotice={false} own={{ repository: data.repository, replace: own }} open={dialog === "key"} onOpenChange={close} onWritten={client.reload} onHalf={client.reload} />
      <DropKey
        key={`drop-${round}`}
        name={name}
        common={data.common !== null}
        open={dialog === "drop"}
        onOpenChange={close}
        onDropped={() => {
          dropped.current = true;
          client.reload();
        }}
        // The button that opened it goes with the key: the focus moves to the one that stays.
        finalFocus={() => (dropped.current && main.current) || true}
      />
    </div>
  );
}

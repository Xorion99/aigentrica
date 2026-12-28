// GitHub writes from the page (F142-05): the inspector's «On GitHub» section and one Dialog for every operation of the
// closed list (F142-01). The page sends only the operation's ids; the server (writes.ts) validates them, writes the text
// and keeps the approval. The Dialog shows what prepare returns, word for word: the state repository of the registry,
// the exact lines, the rows skipped and the keychain notice (W9), then writes only after «Approve and write».
// Since F171 also the note of the Plan that brings a whole phase to GitHub with one approval, or what is missing of it.
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { CheckIcon, CloudUploadIcon, KeyRoundIcon, TriangleAlertIcon } from "lucide-react";
import type { TokenStatus } from "@/components/github-token";
import { usePanelContext } from "@/components/panel-context";
import { toast } from "@/components/toaster";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { useResource } from "@/hooks/use-panel";
import { post } from "@/lib/api";
import { operation as body, outcome, refusal, type Executed, type Gap, type Outcome, type WriteArgs, type WriteOp } from "@/lib/operation";
import { day, serverLang, t } from "@/lib/i18n";
import type { Phase } from "@/lib/model";
import { href } from "@/lib/route";
import { cn } from "@/lib/utils";

const OPEN_STATES = ["todo", "inProgress", "blocked", "inReview"] as const;

interface Prepared {
  approval: string;
  fingerprint: string;
  repository: string;
  /** F166 K6: the repository's owner, and whether the write token is theirs or the common one. */
  owner: string;
  ownToken: boolean;
  lines: string[];
  skipped: string[];
  notice: string;
  /** F171 (writes.ts Texts): what else the approval shows. */
  texts?: {
    milestone?: { title: string; description: string };
    issue?: string;
    counts?: { tasks: number; dependencies: number; labels: number; left: number };
    warnings: string[];
  };
}
type Step = { at: "input" } | { at: "preparing" } | { at: "review"; prepared: Prepared } | { at: "writing"; prepared: Prepared } | ({ at: "done" } & Outcome);

/** The «On GitHub» section: shown only when the registry gives the project a state repository. */
export function GitHubActions({ ops, args, what, phase, gap }: { ops: readonly WriteOp[]; args: WriteArgs; what: string; phase?: Phase | undefined; gap?: Gap | null }) {
  const { state, offline } = usePanelContext();
  const [op, setOp] = useState<WriteOp | null>(null);
  // A write can take away the last operation: its Dialog stays until it is closed, with the outcome.
  if (!state?.source?.repo || (ops.length === 0 && !op)) return null;
  const label = (o: WriteOp) => (o === "O8" ? bringLabel(gap) : t.gh.ops[o]);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="eyebrow">{t.gh.section}</h3>
      <div className="flex flex-wrap gap-2">
        {ops.map((o) => (
          // F171: bringing the phase is the main action, where it is offered next to others.
          <Button key={o} variant={o === "O8" && ops.length > 1 ? "default" : "outline"} size="sm" disabled={offline} onClick={() => setOp(o)}>
            {label(o)}
          </Button>
        ))}
      </div>
      {offline && <p className="text-body-sm text-muted-foreground">{t.gh.offline}</p>}
      {op && (
        <WriteDialog
          key={op}
          op={op}
          args={op === "O8" && phase ? { phase: phase.id } : args}
          what={op === "O8" && phase ? phase.id : what}
          label={label(op)}
          phase={phase}
          onClose={() => setOp(null)}
        />
      )}
    </section>
  );
}

const bringLabel = (gap: Gap | null | undefined) => (gap && !gap.whole ? t.gh.complete : t.gh.ops.O8);

/**
 * F171 (docs/f171-design.md §1): the note above the backlog of a phase not wholly on GitHub, with one button: bring it,
 * complete it, or go and save the write token. A group named by its title, not an alert (A1). Without a gap nothing
 * shows, but a Dialog already open stays with its outcome; then the focus goes to `fallback` (A7).
 */
export function PhaseToGitHub({ phase, gap, fallback }: { phase: Phase; gap: Gap | null; fallback: RefObject<HTMLElement | null> }) {
  const { offline } = usePanelContext();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { data, failed } = useResource<TokenStatus>("/api/github/token", gap !== null);
  const token = data?.tools["github.write"];
  const owner = data?.owner ?? "";
  const noToken = !token ? null : !token.present ? t.gh.tokenMissing(owner) : token.expired && token.expires ? t.gh.tokenExpired(owner, day(token.expires)) : null;
  const Icon = noToken ? KeyRoundIcon : CloudUploadIcon;
  return (
    <>
      {gap && (
        <Alert role="group" aria-labelledby={id}>
          <Icon aria-hidden className="text-brand!" />
          <AlertTitle id={id}>{gap.whole ? t.gh.noteTitle : t.gh.partTitle}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2 text-foreground">
            <span>
              {gap.whole ? t.gh.noteRead(gap.total) : t.gh.part(gap.tasks, gap.dependencies)}
              {gap.whole && !noToken && ` ${t.gh.noteBring(gap.tasks)}`}
            </span>
            {noToken && <span className="wrap-anywhere">{noToken}</span>}
            {noToken ? (
              <a href={href("system", "", { github: "1" })} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full no-underline! sm:w-auto")}>
                {t.gh.toSystem}
              </a>
            ) : (
              // Until the token is known the button waits: it could become the link to System under the pointer.
              <Button
                ref={button}
                size="sm"
                className="w-full sm:w-auto"
                disabled={offline || (!data && !failed)}
                onClick={() => setOpen(true)}
              >
                {bringLabel(gap)}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      {open && <WriteDialog op="O8" args={{ phase: phase.id }} what={phase.id} label={bringLabel(gap)} phase={phase} finalFocus={() => button.current ?? fallback.current} onClose={() => setOpen(false)} />}
    </>
  );
}

interface WriteDialogProps {
  op: WriteOp;
  args: WriteArgs;
  what: string;
  label: string;
  /** For O8: the phase brought, whose file the outcome names. */
  phase?: Phase | undefined;
  finalFocus?: () => HTMLElement | null;
  onClose: () => void;
}
function WriteDialog({ op, args, what, label, phase, finalFocus, onClose }: WriteDialogProps) {
  const { refresh, offline } = usePanelContext();
  const title = useRef<HTMLHeadingElement>(null);
  // The name it opened with: while it writes, «Bring the phase» must not become «Complete the phase» (MIRFAK-171-02).
  const [name] = useState(label);
  const needsInput = op === "O2" || op === "O3";
  const [step, setStep] = useState<Step>({ at: needsInput ? "input" : "preparing" });
  // The field O2 and O3 ask for: the new state, the link to the evidence.
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  // Every setState after the answer, so the first request can start from an effect.
  const request = async () => {
    const operation = body(op, args, op === "O2" ? { state: value } : op === "O3" ? { evidence: value.trim() } : {});
    const reply = await post("/api/github/prepare", { operation });
    if (reply.status === 200) return setStep({ at: "review", prepared: reply.json as Prepared });
    // A refusal before any approval: back to the fields to correct them, or the reason with «Prepare again».
    const refused = refusal(reply, t);
    if (needsInput) {
      setError(refused.text);
      setStep({ at: "input" });
    } else setStep({ at: "done", ...refused });
  };
  // The button pressed («Prepare», «Prepare again») is gone with the next step: the focus moves to the title before, so
  // the Dialog's own handling of a removed focus does not run after the effect below and win the race (#56).
  const prepare = () => {
    title.current?.focus();
    setError("");
    setStep({ at: "preparing" });
    void request();
  };
  const again = () => {
    if (!needsInput) return prepare();
    title.current?.focus();
    setError("");
    setStep({ at: "input" });
  };
  // Operations without arguments are prepared as the Dialog opens, once (the ref survives StrictMode's second run).
  const started = useRef(false);
  useEffect(() => {
    if (needsInput || started.current) return;
    started.current = true;
    void request();
  });
  // The button pressed is gone with the review or the outcome: the focus goes back to the title, which is read next.
  useEffect(() => {
    if (step.at === "review" || step.at === "done") title.current?.focus();
  }, [step.at]);

  const approve = async (prepared: Prepared) => {
    // The button is disabled while writing: the focus moves to the title first, so it is not lost to the page.
    title.current?.focus();
    setStep({ at: "writing", prepared });
    const reply = await post("/api/github/approve", { approval: prepared.approval, fingerprint: prepared.fingerprint });
    const result = reply.status === 200 ? (reply.json as Executed | null) : null;
    if (!result) return setStep({ at: "done", ...refusal(reply, t) });
    if (result.done > 0) void refresh(true);
    if (!result.failed) toast(t.gh.toast(what));
    const bring = op === "O8" ? { phase: what, file: phase?.file ?? null, left: prepared.texts?.counts?.left ?? 0 } : undefined;
    setStep({ at: "done", ...outcome(result, t, bring) });
  };

  const writing = step.at === "writing";
  return (
    // While writing the Dialog stays open: the keychain may wait up to 2 minutes and the outcome must be seen.
    <Dialog open onOpenChange={(open) => !open && !writing && onClose()}>
      <DialogContent className="sm:max-w-lg" initialFocus={title} finalFocus={finalFocus} showCloseButton={!writing}>
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1} className="outline-none">
            {name}
          </DialogTitle>
          <DialogDescription>{what}</DialogDescription>
        </DialogHeader>

        {step.at === "input" && <OperationInput op={op} value={value} onChange={setValue} onSubmit={prepare} />}
        <Progress step={step} error={error} items={op === "O8" && writing ? step.prepared.lines.length : 0} />
        {(step.at === "review" || (writing && op !== "O8")) && <Review prepared={step.prepared} />}

        <DialogFooter>
          {!writing && <DialogClose render={<Button variant="outline" />}>{step.at === "done" ? t.gh.close : t.gh.cancel}</DialogClose>}
          {step.at === "input" && (
            <Button type="submit" form="gh-input" disabled={offline || (op === "O2" && !value)}>
              {t.gh.prepare}
            </Button>
          )}
          {(step.at === "review" || step.at === "writing") && (
            <Button disabled={writing || offline} onClick={() => void approve(step.prepared)}>
              {writing && <Spinner aria-hidden />}
              {t.gh.approve}
            </Button>
          )}
          {step.at === "done" && step.failed && (
            // Written in part: «Resume» prepares only what is missing (F171, C10), also while GitHub asks to wait (A8).
            <Button variant={step.title ? "default" : "outline"} disabled={offline} onClick={again}>
              {step.title ? t.gh.resume : t.gh.again}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The field of the operations that need one: the new state (O2) or the link to the evidence (O3). */
function OperationInput({ op, value, onChange, onSubmit }: { op: WriteOp; value: string; onChange: (value: string) => void; onSubmit: () => void }) {
  return (
    <form
      id="gh-input"
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {op === "O2" ? (
        <FieldSet>
          <FieldLegend variant="label">{t.gh.newState}</FieldLegend>
          <RadioGroup value={value} onValueChange={(v) => onChange(String(v))}>
            {OPEN_STATES.map((s) => (
              <div key={s} className="flex items-center gap-2">
                <RadioGroupItem id={`gh-state-${s}`} value={s} />
                <Label htmlFor={`gh-state-${s}`} className="font-normal">
                  {t.states[s]}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </FieldSet>
      ) : (
        <Field>
          <FieldLabel htmlFor="gh-evidence">{t.gh.evidence}</FieldLabel>
          <Input id="gh-evidence" type="url" required value={value} placeholder="https://github.com/…" onChange={(e) => onChange(e.target.value)} />
          <FieldDescription>{t.gh.evidenceHint}</FieldDescription>
        </Field>
      )}
    </form>
  );
}

/** What is happening, announced to the screen reader: the wait, why prepare refused the fields, the outcome. */
function Progress({ step, error, items }: { step: Step; error: string; items: number }) {
  return (
    <div aria-live="polite" className="flex flex-col gap-3">
      {(step.at === "preparing" || step.at === "writing") && (
        <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
          <Spinner aria-hidden />
          {step.at !== "writing" ? t.gh.preparing : items > 0 ? t.gh.waitingItems(items) : t.gh.waiting}
        </p>
      )}
      {error && step.at === "input" && (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden />
          <AlertDescription lang={serverLang}>{error}</AlertDescription>
        </Alert>
      )}
      {step.at === "done" && (
        <Alert variant={step.failed ? "destructive" : "default"}>
          {step.failed ? <TriangleAlertIcon aria-hidden /> : <CheckIcon aria-hidden />}
          {step.title && <AlertTitle>{step.title}</AlertTitle>}
          <AlertDescription lang={step.server ? serverLang : undefined}>
            {step.text}
            {step.note && <span className="mt-1 block break-words">{step.note}</span>}
            {step.detail && <span className="mt-1 block font-mono text-xs break-all">{step.detail}</span>}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

/** A list that scrolls: named and reached with the keyboard (F171, A4). */
function ScrollBox({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <p id={id} className="eyebrow">
        {label}
      </p>
      <div role="region" aria-labelledby={id} tabIndex={0} lang={serverLang} className="max-h-64 overflow-y-auto rounded-md border px-3 py-2 text-body-sm break-words outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {children}
      </div>
    </div>
  );
}

/** A text as GitHub will get it: selectable, its link wrapped and not active, because it is a preview (F171, A5). */
function Preview({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="eyebrow">{label}</p>
      <div className="flex flex-col gap-1 rounded-md border px-3 py-2 text-body-sm whitespace-pre-wrap wrap-anywhere">{children}</div>
    </div>
  );
}

/**
 * What prepare returned: the repository with its owner and token, for a phase the texts of its milestone and issues, the
 * warnings and the counts (F171), the exact lines, the rows skipped, the W9 notice right above the buttons.
 */
function Review({ prepared }: { prepared: Prepared }) {
  const { milestone, issue, counts, warnings = [] } = prepared.texts ?? {};
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="eyebrow">{t.gh.repository}</p>
        <p className="rounded-md bg-muted px-3 py-2 font-mono text-body-sm break-all">{prepared.repository}</p>
        <p className="text-body-sm break-words">
          {t.gh.owner}: <strong className="font-medium">{prepared.owner}</strong> · {t.gh.token}: <strong className="font-medium">{prepared.ownToken ? t.gh.ownToken : t.gh.commonToken}</strong>
        </p>
      </div>
      {milestone && (
        <Preview label={t.gh.milestoneText}>
          <strong className="font-medium">{milestone.title}</strong>
          {milestone.description && <span>{milestone.description}</span>}
        </Preview>
      )}
      {issue && <Preview label={t.gh.issueText}>{issue}</Preview>}
      {warnings.map((warning) => (
        <Alert key={warning} role="note">
          <TriangleAlertIcon aria-hidden className="text-warn!" />
          <AlertDescription lang={serverLang} className="text-foreground wrap-anywhere">
            {warning}
          </AlertDescription>
        </Alert>
      ))}
      {counts && <p className="text-body-sm">{t.gh.counts(counts.tasks, counts.dependencies, counts.labels)}</p>}
      <ScrollBox label={t.gh.lines}>
        <ol className="list-decimal space-y-1 pl-5">
          {prepared.lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
      </ScrollBox>
      {prepared.skipped.length > 0 && (
        <ScrollBox label={t.gh.skipped}>
          <ul className="space-y-1">
            {prepared.skipped.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </ScrollBox>
      )}
      <p className="text-body-sm text-muted-foreground">{t.gh.validity}</p>
      <Alert>
        <TriangleAlertIcon aria-hidden />
        <AlertDescription lang={serverLang}>{prepared.notice}</AlertDescription>
      </Alert>
    </div>
  );
}

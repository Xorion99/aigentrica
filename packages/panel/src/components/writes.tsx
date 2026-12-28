// GitHub writes from the page (F142-05): the inspector's «On GitHub» section and one Dialog for every operation of the
// closed list (F142-01). The page sends only the operation's ids; the server (writes.ts) validates them, writes the text
// and keeps the approval. The Dialog shows what prepare returns, word for word: the state repository of the registry,
// the exact lines, the rows skipped and the keychain notice (W9), then writes only after «Approve and write».
// Since F171 also the note of the Plan that brings a whole phase to GitHub with one approval, or what is missing of it;
// since F172 the one of the Findings view, for the open findings of a phase or an audit.
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { CheckIcon, CloudUploadIcon, KeyRoundIcon, TriangleAlertIcon } from "lucide-react";
import { CloseFields, EvidenceField, type Reason } from "@/components/finding-write";
import type { TokenStatus } from "@/components/github-token";
import { usePanelContext } from "@/components/panel-context";
import { toast } from "@/components/toaster";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldSet, FieldLegend } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { useResource } from "@/hooks/use-panel";
import { post } from "@/lib/api";
import { findingGap, operation as body, outcome, refusal, type Bring, type End, type Executed, type Gap, type Outcome, type WriteArgs, type WriteOp } from "@/lib/operation";
import { day, serverLang, t } from "@/lib/i18n";
import { filterFindings, type Finding, type Phase } from "@/lib/model";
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
    /** O13. */
    findings?: { findings: number; labels: number; left: number };
    warnings: string[];
  };
}
type Step = { at: "input" } | { at: "preparing" } | { at: "review"; prepared: Prepared } | { at: "writing"; prepared: Prepared } | ({ at: "done" } & Outcome);

/** The «On GitHub» section: shown only when the registry gives the project a state repository. */
export function GitHubActions({ ops, args, what, phase, gap, finding }: { ops: readonly WriteOp[]; args: WriteArgs; what: string; phase?: Phase | undefined; gap?: Gap | null; finding?: Finding }) {
  const { state, offline } = usePanelContext();
  const [op, setOp] = useState<WriteOp | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const buttons = useRef<HTMLDivElement>(null);
  // A write can take away the last operation: its Dialog stays until it is closed, with the outcome.
  if (!state?.source?.repo || (ops.length === 0 && !op)) return null;
  const label = (o: WriteOp) => (o === "O8" ? bringLabel(gap) : t.gh.ops[o]);
  return (
    <section className="flex flex-col gap-2">
      <h3 ref={heading} tabIndex={-1} className="eyebrow outline-none">
        {t.gh.section}
      </h3>
      <div ref={buttons} className="flex flex-wrap gap-2">
        {ops.map((o) => (
          // F171: bringing the phase is the main action, where it is offered next to others.
          <Button key={o} data-op={o} variant={o === "O8" && ops.length > 1 ? "default" : "outline"} size="sm" disabled={offline} onClick={() => setOp(o)}>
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
          finding={finding}
          // F172 (A9): the button pressed, or the one the write put in its place.
          finalFocus={() => buttons.current?.querySelector<HTMLElement>(`[data-op="${op}"]`) ?? buttons.current?.querySelector("button") ?? heading.current}
          onClose={() => setOp(null)}
        />
      )}
    </section>
  );
}

const bringLabel = (gap: Gap | null | undefined) => (gap && !gap.whole ? t.gh.complete : t.gh.ops.O8);

interface ToGitHubProps {
  /** Without it nothing shows, but a Dialog already open stays with its outcome. */
  shown: boolean;
  title: string;
  /** What the note says: `writable` without the token missing. */
  text: (writable: boolean) => ReactNode;
  label: string;
  /** False when there is nothing an approval can bring: the note alone. */
  action?: boolean;
  op: WriteOp;
  args: WriteArgs;
  what: string;
  phase?: Phase;
  fallback: RefObject<HTMLElement | null>;
}
/**
 * The note that brings to GitHub what is only in the files, with one button: bring it, or go and save the write token.
 * A group named by its title, not an alert (F171 A1, F172 A5). Closing the Dialog gives the focus back to the button, or
 * to `fallback` if the note is gone (F171, A7).
 */
function ToGitHub({ shown, title, text, label, action = true, op, args, what, phase, fallback }: ToGitHubProps) {
  const { offline } = usePanelContext();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { data, failed } = useResource<TokenStatus>("/api/github/token", shown);
  const token = data?.tools["github.write"];
  const owner = data?.owner ?? "";
  const noToken = !token ? null : !token.present ? t.gh.tokenMissing(owner) : token.expired && token.expires ? t.gh.tokenExpired(owner, day(token.expires)) : null;
  const Icon = noToken && action ? KeyRoundIcon : CloudUploadIcon;
  return (
    <>
      {shown && (
        <Alert role="group" aria-labelledby={id}>
          <Icon aria-hidden className="text-brand!" />
          <AlertTitle id={id}>{title}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2 text-foreground">
            {text(!noToken)}
            {action && noToken && <span className="wrap-anywhere">{noToken}</span>}
            {!action ? null : noToken ? (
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
                {label}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      {open && <WriteDialog op={op} args={args} what={what} label={label} phase={phase} finalFocus={() => button.current ?? fallback.current} onClose={() => setOpen(false)} />}
    </>
  );
}

/** F171 (docs/f171-design.md §1): the note above the backlog of a phase not wholly on GitHub: bring it, or complete it. */
export function PhaseToGitHub({ phase, gap, fallback }: { phase: Phase; gap: Gap | null; fallback: RefObject<HTMLElement | null> }) {
  return (
    <ToGitHub
      shown={gap !== null}
      title={gap?.whole ? t.gh.noteTitle : t.gh.partTitle}
      text={(writable) =>
        gap && (
          <span>
            {gap.whole ? t.gh.noteRead(gap.total) : t.gh.part(gap.tasks, gap.dependencies)}
            {gap.whole && writable && ` ${t.gh.noteBring(gap.tasks)}`}
          </span>
        )
      }
      label={bringLabel(gap)}
      op="O8"
      args={{ phase: phase.id }}
      what={phase.id}
      phase={phase}
      fallback={fallback}
    />
  );
}

/**
 * F172 (docs/f172-design.md §2): the same for the open findings of the source chosen in the Findings view. Without a
 * source, one line that says how many there are; when their issues could not be read, why, and no button.
 */
export function FindingsToGitHub({ source, fallback }: { source: string; fallback: RefObject<HTMLElement | null> }) {
  const { state } = usePanelContext();
  const f = t.gh.findings;
  const read = state?.source;
  const { inFile, bring } = findingGap(read, filterFindings(state?.project.findings ?? [], { source }));
  if (read?.findingsNotice)
    return (
      <Alert role="note" className="border-warn/50">
        <TriangleAlertIcon aria-hidden className="text-warn!" />
        <AlertDescription lang={serverLang} className="text-foreground">
          {read.findingsNotice}
        </AlertDescription>
      </Alert>
    );
  if (!source) return inFile > 0 ? <p className="text-body-sm text-muted-foreground">{f.noSource(inFile)}</p> : null;
  return (
    <ToGitHub
      key={source}
      shown={inFile > 0}
      title={f.noteTitle(inFile)}
      text={() => (
        <>
          {bring > 0 && <span>{f.note}</span>}
          {inFile > bring && <span>{f.cannot(inFile - bring)}</span>}
        </>
      )}
      label={t.gh.ops.O13}
      action={bring > 0}
      op="O13"
      args={{ source }}
      what={source}
      fallback={fallback}
    />
  );
}

interface WriteDialogProps {
  op: WriteOp;
  args: WriteArgs;
  what: string;
  label: string;
  /** For O8: the phase brought, whose file the outcome names. */
  phase?: Phase | undefined;
  /** For O10–O12: the finding whose issue is opened, closed or reopened. */
  finding?: Finding | undefined;
  finalFocus?: () => HTMLElement | null;
  onClose: () => void;
}
function WriteDialog({ op, args, what, label, phase, finding, finalFocus, onClose }: WriteDialogProps) {
  const { state, refresh, offline } = usePanelContext();
  const title = useRef<HTMLHeadingElement>(null);
  // The name it opened with: while it writes, «Bring the phase» must not become «Complete the phase» (MIRFAK-171-02).
  const [name] = useState(label);
  // And what the file said: after the write the state read again is GitHub's.
  const [inFile] = useState(finding && (finding.fileState ?? finding.state));
  const needsInput = INPUT.has(op);
  const [step, setStep] = useState<Step>({ at: needsInput ? "input" : "preparing" });
  // The field O2, O3 and O11 ask for: the new state, the link to the evidence, the original; and why O11 closes.
  const [value, setValue] = useState("");
  const [reason, setReason] = useState<Reason | null>(null);
  const originals = originalsFor(op, state?.project.findings, finding);
  const [error, setError] = useState("");

  // Every setState after the answer, so the first request can start from an effect.
  const request = async () => {
    const operation = body(op, args, fieldsOf(op, value.trim(), reason));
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
    setStep({ at: "done", ...outcome(result, t, endOf(op, what, { phase, prepared, reason, inFile })) });
  };

  const writing = step.at === "writing";
  // Many calls: while they run the Dialog says how many instead of the review.
  const many = MANY.has(op);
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

        {step.at === "input" && <OperationInput op={op} value={value} reason={reason} originals={originals} error={error} onChange={setValue} onReason={(next) => (setReason(next), setValue(""), setError(""))} onSubmit={prepare} />}
        <Progress step={step} error={error} items={many && writing ? step.prepared.lines.length : 0} />
        {(step.at === "review" || (writing && !many)) && <Review prepared={step.prepared} />}

        <DialogFooter>
          {!writing && <DialogClose render={<Button variant="outline" />}>{step.at === "done" ? t.gh.close : t.gh.cancel}</DialogClose>}
          {step.at === "input" && (
            <Button type="submit" form="gh-input" disabled={offline || incomplete(op, value, reason)}>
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

/** The operations that ask for something before they are prepared, and those that make many calls. */
const INPUT: ReadonlySet<WriteOp> = new Set(["O2", "O3", "O11"]);
const MANY: ReadonlySet<WriteOp> = new Set(["O8", "O13"]);

/** A choice still to make: «Prepare» waits. An empty link is left to the browser, which says so on the field. */
const incomplete = (op: WriteOp, value: string, reason: Reason | null) => (op === "O2" && !value) || (op === "O11" && (!reason || (reason === "duplicate" && !value)));

/** O11: the findings that can be the original, those with an issue other than this one's. */
const originalsFor = (op: WriteOp, findings: readonly Finding[] | undefined, finding: Finding | undefined) =>
  op === "O11" ? (findings ?? []).filter((f) => f.onGitHub && f.id !== finding?.id && f.onGitHub.number !== finding?.onGitHub?.number) : [];

/** The fields an operation sends besides its ids. */
function fieldsOf(op: WriteOp, value: string, reason: Reason | null): Record<string, string> {
  if (op === "O2") return { state: value };
  if (op === "O3") return { evidence: value };
  if (op !== "O11" || !reason) return {};
  return { reason, ...(reason === "completed" ? { evidence: value } : reason === "duplicate" ? { original: value } : {}) };
}

/** The words for the end of a write (operation.ts, `outcome`): the phase of O8, or what the findings are now (F172). */
function endOf(op: WriteOp, what: string, { phase, prepared, reason, inFile }: { phase: Phase | undefined; prepared: Prepared; reason: Reason | null; inFile: Finding["state"] | undefined }): Bring | End | undefined {
  const f = t.gh.findings;
  if (op === "O8") return { phase: what, file: phase?.file ?? null, left: prepared.texts?.counts?.left ?? 0 };
  if (op === "O13") return { text: f.done(prepared.texts?.findings?.findings ?? 0, what), note: f.stay, resume: true };
  const now = op === "O11" ? reason : op === "O12" ? "open" : null;
  if (!now) return undefined;
  const text = now === "open" ? f.reopened(what) : f.closed(what, t.findingStates[now]);
  return { text, ...(inFile && inFile !== now ? { note: f.fileSays(t.findingStates[inFile]) } : {}) };
}

interface InputProps {
  op: WriteOp;
  value: string;
  reason: Reason | null;
  originals: readonly Finding[];
  error: string;
  onChange: (value: string) => void;
  onReason: (reason: Reason) => void;
  onSubmit: () => void;
}
/** The field of the operations that need one: the new state (O2), the link to the evidence (O3), why a finding is closed (O11). */
function OperationInput({ op, value, reason, originals, error, onChange, onReason, onSubmit }: InputProps) {
  // A8: a value the server refused takes the focus back to its field, which the refusal describes.
  const refused = useRef(error !== "");
  useEffect(() => {
    if (refused.current) document.getElementById(reason === "duplicate" ? "gh-original" : "gh-evidence")?.focus();
    refused.current = false;
  }, [reason]);
  const described = error ? "gh-refused" : undefined;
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
      ) : op === "O11" ? (
        <CloseFields reason={reason} value={value} originals={originals} error={described} onReason={onReason} onValue={onChange} />
      ) : (
        <EvidenceField value={value} onChange={onChange} error={described} />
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
          <AlertDescription id="gh-refused" lang={serverLang}>
            {error}
          </AlertDescription>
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
      <div role="region" aria-labelledby={id} tabIndex={0} lang={serverLang} className="max-h-64 overflow-y-auto rounded-md border px-3 py-2 text-body-sm wrap-anywhere outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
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
  const { milestone, issue, counts, findings, warnings = [] } = prepared.texts ?? {};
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
      {findings && <p className="text-body-sm">{t.gh.findings.counts(findings.findings, findings.labels)}</p>}
      <ScrollBox label={t.gh.lines}>
        <ol className="list-decimal space-y-1 pl-5">
          {prepared.lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
      </ScrollBox>
      {prepared.skipped.length > 0 && (
        <ScrollBox label={findings ? t.gh.findings.skipped : t.gh.skipped}>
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

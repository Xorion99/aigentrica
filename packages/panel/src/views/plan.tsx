// Plan (F66-08, F78-04): the phase in progress with goal, its GitHub issue (F74), progress, its open findings opening in the
// inspector, backlog, criteria and the agents of the session (D4). Since F167 any phase, from the numbers above the card or
// from «?phase=F80»; the list of all of them is the Roadmap's.
import { CopyButton, DeptTag, Empty, Failed, Inline, LoadingRows, OnlyInFile, PriorityBadge, Readiness, StateBadge, StatusBadge } from "@/components/common";
import { PhaseFindings } from "@/components/inspector";
import { usePanelContext } from "@/components/panel-context";
import { CurrentDot, PhasePicker } from "@/components/phase-picker";
import { StateSource, ViewHeader } from "@/components/shell";
import { PhaseToGitHub } from "@/components/writes";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePlan } from "@/hooks/use-panel";
import { t } from "@/lib/i18n";
import { chain, dept, isAllInFile, isCompleted, isInProgress, isMixed, latestByAgent, phaseSteps, splitPriority, type PanelState, type Phase } from "@/lib/model";
import { gapOf } from "@/lib/operation";
import { composeResume } from "@/lib/resume";
import { href, navigate } from "@/lib/route";
import { cn } from "@/lib/utils";
import type { OpenPhase } from "../../../mcp/src/project.ts";
import { EllipsisIcon, TerminalIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * F128-03: resume the phase in a new Claude Code session. The link carries the served root and the message composed from
 * the plan, both shown before opening (SEC-127-05); Claude Code asks to confirm the folder and waits for Enter (F127-03).
 */
function ResumePhase({ state }: { state: PanelState }) {
  const [open, setOpen] = useState(false);
  const resume = composeResume(state.project, state.project.root, t.resumeLink);
  if (!resume) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <TerminalIcon aria-hidden />
        {t.resumeLink.button}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.resumeLink.title}</DialogTitle>
            <DialogDescription>{t.resumeLink.description}</DialogDescription>
          </DialogHeader>
          <dl className="flex flex-col gap-1 text-sm">
            <dt className="eyebrow">{t.resumeLink.folder}</dt>
            <dd className="font-mono break-all">{resume.folder}</dd>
          </dl>
          <label className="flex flex-col gap-1 text-sm">
            <span className="eyebrow">{t.resumeLink.message}</span>
            <Textarea readOnly value={resume.message} className="font-mono text-xs" />
          </label>
          {!resume.terminal && (
            <Alert>
              <AlertDescription>{t.resumeLink.tooLong}</AlertDescription>
            </Alert>
          )}
          <p className="text-xs text-muted-foreground">{t.resumeLink.hint}</p>
          <DialogFooter>
            <CopyButton text={resume.message} label={t.resumeLink.copy} />
            {/* ponytail: claude://code/new (resume.desktop) stays hidden until F128-04 tries it in Claude's desktop app. */}
            {resume.terminal && (
              // A plain <a> with the button style, as the issue link: it opens a URL, it is not a page action.
              <a href={resume.terminal} className={buttonVariants({ size: "sm" })}>
                {t.resumeLink.terminal}
              </a>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * F167-04: the numbers of the phases above the card. The one shown is filled, the one in progress has a dot; the dots
 * open the selector. On a phone fewer numbers, and the row wraps: the page never scrolls sideways.
 */
function PhaseNav({ state, shown }: { state: PanelState; shown: Phase | undefined }) {
  const mobile = useIsMobile();
  const nav = useRef<HTMLElement>(null);
  const { phases } = state.project;
  const openId = state.project.openPhase?.id;
  const byId = new Map(phases.map((p) => [p.id, p]));
  const steps = phaseSteps(
    phases.map((p) => p.id),
    shown?.id,
    ...(mobile ? ([2, 2] as const) : ([] as const)),
  );
  // After a choice the focus goes back to the dots; when they have left the row, to the phase shown (A11Y A5).
  const picked = useRef(false);
  const at = shown?.id;
  useEffect(() => {
    if (!picked.current) return;
    picked.current = false;
    if (document.activeElement === document.body || !document.activeElement?.isConnected) nav.current?.querySelector<HTMLElement>("[aria-current]")?.focus();
  }, [at]);
  const middle = steps.findIndex((s) => "id" in s && s.id === shown?.id);
  return (
    <nav ref={nav} aria-label={t.phaseNav.label} className="mb-4">
      <ol className="flex flex-wrap items-center gap-1">
        {steps.map((step, i) => {
          if ("from" in step) {
            return (
              // Before or after the phase shown: the same dots stay the same button when the phase changes.
              <li key={i < middle ? "before" : "after"}>
                <PhasePicker
                  phases={phases}
                  openId={openId}
                  value={shown?.id ?? ""}
                  label={t.phaseNav.goTo}
                  onChange={(id) => {
                    picked.current = true;
                    navigate(phaseHref(id, openId));
                  }}
                  trigger={
                    <Button variant="outline" className="min-w-10 px-2 text-muted-foreground" aria-label={t.phaseNav.dots(step.from, step.to)}>
                      <EllipsisIcon aria-hidden />
                    </Button>
                  }
                />
              </li>
            );
          }
          const current = step.id === shown?.id;
          return (
            <li key={step.id}>
              <a
                href={phaseHref(step.id, openId)}
                aria-current={current ? "page" : undefined}
                className={cn(buttonVariants({ variant: current ? "default" : "ghost" }), "min-w-10 px-2 font-mono no-underline")}
              >
                {step.id}
                {step.id === openId ? <CurrentDot /> : <span className="sr-only">, {byId.get(step.id)!.status}</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The phase in progress has the address without a phase, so it stays the one in progress when that changes. */
const phaseHref = (id: string, openId: string | undefined) => href("plan", "", { phase: id === openId ? "" : id });

/** No phase to show: none in progress and none chosen. */
function NoPhase({ state }: { state: PanelState }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.openPhase}</CardTitle>
      </CardHeader>
      <CardContent>
        <Empty>{state.project.notice ?? t.noOpenPhase}</Empty>
      </CardContent>
    </Card>
  );
}

/** Another phase than the one in progress, with the same content: its file is read with the whole plan (/api/plan). */
function OtherPhase({ state, phase }: { state: PanelState; phase: Phase }) {
  const { plan, loading, failed, reload } = usePlan(state.planAt);
  const detail = plan?.find((p) => p.id === phase.id)?.detail;
  if (failed) return <Failed text={t.planFailed} onRetry={reload} />;
  if (loading) return <LoadingRows rows={6} />;
  if (detail) return <PhaseCard state={state} phase={detail} />;
  return (
    <Card>
      <CardHeader>
        <PhaseHead state={state} phase={{ ...phase, title: `${phase.id} — ${phase.summary}` }} />
      </CardHeader>
      <CardContent>
        <Empty>{t.phaseNoFile}</Empty>
      </CardContent>
    </Card>
  );
}

function PhaseHead({ state, phase }: { state: PanelState; phase: Pick<OpenPhase, "id" | "title" | "status"> }) {
  const openId = state.project.openPhase?.id;
  const isOpen = phase.id === openId;
  return (
    // Not CardAction: its two columns split the title on a phone, where the button goes under it.
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
        <CardDescription className="eyebrow">{isOpen ? t.openPhase : isInProgress(phase) ? t.alsoInProgress : t.notOpenPhase}</CardDescription>
        <CardTitle className="text-xl">
          <h2>
            <Inline text={phase.title} />
          </h2>
        </CardTitle>
        <p className="text-sm text-muted-foreground">{phase.status}</p>
      </div>
      {isOpen ? (
        <ResumePhase state={state} />
      ) : (
        openId && (
          <a href={phaseHref(openId, openId)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-underline")}>
            {t.backToOpen(openId)}
          </a>
        )
      )}
    </div>
  );
}

function PhaseCard({ state, phase: open }: { state: PanelState; phase: OpenPhase }) {
  const { inspectHref } = usePanelContext();
  const openId = state.project.openPhase?.id;
  const done = open.tasks.filter((x) => x.done).length;
  // F171: what of this phase is still to bring to GitHub, and which rows say that they are only in the file.
  const row = state.project.phases.find((p) => p.id === open.id);
  const gap = gapOf(row, open.tasks);
  const mixed = isMixed(open.tasks);
  const backlog = useRef<HTMLHeadingElement>(null);
  const others = open.id === openId ? state.project.phases.filter((p) => p.id !== openId && isInProgress(p)) : [];
  return (
    <Card>
      <CardHeader>
        <PhaseHead state={state} phase={open} />
        {/* F87-01: with more phases in progress the card shows the session's one, the others are listed with a link. */}
        {others.length > 0 && (
          <p className="text-sm">
            <span className="text-muted-foreground">{t.alsoInProgress}: </span>
            {others.map((p, i) => (
              <span key={p.id}>
                {i > 0 && " · "}
                <a href={phaseHref(p.id, openId)} className="font-mono">
                  {p.id}
                </a>
              </span>
            ))}
          </p>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {open.goal && (
          <section className="flex flex-col gap-1">
            <h3 className="eyebrow">{t.goal}</h3>
            <p>
              <Inline text={open.goal} />
            </p>
          </section>
        )}
        {open.issue && (
          <section className="flex flex-col gap-1">
            <h3 className="eyebrow">{t.issue}</h3>
            <p>
              {open.issue.url ? (
                // A plain <a> with the link style: Button with render would give it role="button".
                <a href={open.issue.url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "link" }), "h-auto px-0")}>
                  {t.issueLink(open.issue.label)}
                </a>
              ) : (
                open.issue.label
              )}
            </p>
          </section>
        )}
        <PhaseFindings state={state} phase={open.id} />
        <section className="flex flex-col gap-3">
          <h3 ref={backlog} tabIndex={-1} className="font-medium outline-none">
            {t.backlog}
          </h3>
          {open.tasks.length === 0 ? (
            <Empty>{t.noBacklog}</Empty>
          ) : (
            <>
              <Progress value={(done / open.tasks.length) * 100} aria-label={t.tasksProgress(done, open.tasks.length)}>
                <span className="text-sm text-muted-foreground">{t.tasksProgress(done, open.tasks.length)}</span>
              </Progress>
              {row && <PhaseToGitHub key={row.id} phase={row} gap={gap} fallback={backlog} />}
              {!gap && isAllInFile(open.tasks) && <p className="text-sm text-muted-foreground">{t.gh.allInFile}</p>}
              <Table>
                <TableHeader>
                  <TableRow>
                    {t.taskHead.map((h, i) => (
                      <TableHead key={h} className={i === 1 ? "w-full" : ""}>
                        {h}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {open.tasks.map((task, i) => {
                    const [code, why] = splitPriority(task.priority);
                    return (
                      <TableRow key={`${task.id}~${i}`}>
                        <TableHead scope="row" className="font-mono text-xs font-normal">
                          <a href={inspectHref({ kind: "task", id: task.id })}>{task.id}</a>
                        </TableHead>
                        <TableCell className="whitespace-normal">
                          <Inline text={task.task} />
                          {why && (
                            <span className="block text-xs text-muted-foreground">
                              <Inline text={why} />
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{/^P[0-3]$/.test(code) ? <PriorityBadge priority={code} /> : code}</TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            {/* F96-05: the written state, as in Backlog and Kanban, so «Blocked» is not read as «To do». */}
                            <StateBadge state={task.state} />
                            {mixed && task.onlyInFile && <OnlyInFile />}
                            <Readiness task={task} inspectHref={inspectHref} />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </>
          )}
        </section>
        {open.criteria.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">{t.criteria}</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {open.criteria.map((c) => (
                <li key={c}>
                  <Inline text={c} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>
    </Card>
  );
}

/** The agents called in the session, by department (D4): the server does not know which agents belong to a phase. */
function SessionAgents({ state }: { state: PanelState }) {
  const { inspectHref } = usePanelContext();
  const agents = latestByAgent(chain(state.activity, state.questions));
  const departments = [...new Set(agents.map(dept))].sort();
  return (
    <section aria-labelledby="session-agents" className="mt-8 flex flex-col gap-3">
      <h2 id="session-agents" className="text-lg font-semibold">
        {t.sessionAgents}
      </h2>
      <p className="text-sm text-muted-foreground">{t.sessionAgentsHint}</p>
      {agents.length === 0 ? (
        <Empty>{t.noSessionAgents}</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {departments.map((d) => (
            <section key={d} aria-labelledby={`plan-dept-${d}`} className="flex flex-col gap-2 rounded-lg border bg-card p-3">
              <h3 id={`plan-dept-${d}`}>
                <DeptTag code={d} />
              </h3>
              <ul className="flex flex-col gap-2">
                {agents
                  .filter((a) => dept(a) === d)
                  .map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <a href={inspectHref({ kind: "agent", id: a.id })}>{a.codeName}</a>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

/** How far the plan is, with the way to the whole list: the Roadmap has it with its search (the user's choice, F167-01). */
function AllPhases({ state }: { state: PanelState }) {
  const { phases } = state.project;
  const completed = phases.filter(isCompleted).length;
  return (
    <section aria-labelledby="all-phases" className="mt-8 flex flex-col gap-3">
      <h2 id="all-phases" className="text-lg font-semibold">
        {t.allPhases}
      </h2>
      {phases.length === 0 ? (
        <Empty>{t.noPhases}</Empty>
      ) : (
        <>
          <Progress value={(completed / phases.length) * 100} aria-label={t.phasesProgress(completed, phases.length)}>
            <span className="text-sm text-muted-foreground">{t.phasesProgress(completed, phases.length)}</span>
          </Progress>
          <a href={href("roadmap")} className="self-start text-sm">
            {t.phaseNav.roadmap}
          </a>
        </>
      )}
    </section>
  );
}

function PlanOf({ state, wanted }: { state: PanelState; wanted: string }) {
  const { phases, openPhase } = state.project;
  const id = wanted || openPhase?.id;
  const chosen = phases.find((p) => p.id === id);
  const missing = wanted !== "" && !chosen;
  const shown = chosen ?? phases.find((p) => p.id === openPhase?.id);
  return (
    <>
      {/* Always in the page: a screen reader hears the phase when it changes, and the notice when it appears. */}
      <p role="status" className="sr-only">
        {shown && t.phaseNav.shown(shown.id, shown.status)}
      </p>
      <div role="status">
        {missing && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-warn/50 bg-warn/10 py-1.5 pr-1.5 pl-3 text-body-md">
            <p>{t.phaseNav.missing(wanted, openPhase?.id)}</p>
            <Button variant="ghost" size="icon-sm" aria-label={t.phaseNav.close} onClick={() => navigate(href("plan"))}>
              <XIcon aria-hidden />
            </Button>
          </div>
        )}
      </div>
      {phases.length > 0 && <PhaseNav state={state} shown={shown} />}
      {shown && shown.id !== openPhase?.id ? <OtherPhase key={shown.id} state={state} phase={shown} /> : openPhase ? <PhaseCard key={openPhase.id} state={state} phase={openPhase} /> : <NoPhase state={state} />}
      <SessionAgents state={state} />
      <AllPhases state={state} />
    </>
  );
}

export function Plan() {
  const { state, route } = usePanelContext();
  return (
    <>
      <ViewHeader view="plan">
        <StateSource />
      </ViewHeader>
      {state ? <PlanOf state={state} wanted={route.params.get("phase") ?? ""} /> : <LoadingRows rows={6} />}
    </>
  );
}

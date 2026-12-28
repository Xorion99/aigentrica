// Kanban (F80-06): the tasks by state, of the phase in progress, of one phase or of the whole project, optionally in lanes
// by phase or department (projects_kanban_board of Stitch, adapted). Read-only, as decided in F79: no dragging, no «New
// task». Since F142-05 the writes to GitHub are in the inspector, after an approval in the page. Every column is a section with a heading and a list of
// links, so keyboard and screen readers read the board as lists without a separate view.
import { Assignees, DeptTag, Empty, Failed, Filter, Inline, LoadingRows, OnlyInFile, PriorityBadge, Readiness, StateBadge } from "@/components/common";
import { usePanelContext } from "@/components/panel-context";
import { PhaseFilter } from "@/components/phase-picker";
import { StateSource, ViewHeader } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePlan } from "@/hooks/use-panel";
import { t } from "@/lib/i18n";
import { byState, citedFindings, DEPARTMENTS, filterTasks, findingKey, isAllInFile, KANBAN_GROUPS, lanes, planTasks, PRIORITIES, splitPriority, taskCounts, type Finding, type PlanTask } from "@/lib/model";
import { href, navigate, pick, pickOrAll } from "@/lib/route";

const ALL = "all";

function TaskCard({ task, findings, showPhase }: { task: PlanTask; findings: readonly Finding[]; showPhase: boolean }) {
  const { inspectHref } = usePanelContext();
  const [code] = splitPriority(task.priority);
  const cited = citedFindings(task, findings);
  return (
    <Card size="sm" className="gap-2 px-3 py-3 transition-transform duration-(--duration-state) ease-(--ease-state) hover:-translate-y-0.5">
      <a href={inspectHref({ kind: "task", id: task.id })} className="font-mono text-xs">
        {task.id}
        {showPhase && <span className="text-muted-foreground"> · {task.phase}</span>}
      </a>
      <p className="line-clamp-3 text-body-sm">
        <Inline text={task.task} />
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {task.marked && <OnlyInFile />}
        {/^P[0-3]$/.test(code) && <PriorityBadge priority={code} />}
        {(task.agents.length > 0 || task.departments.length > 0) && <Assignees task={task} inspectHref={inspectHref} />}
      </div>
      <Readiness task={task} inspectHref={inspectHref} />
      {cited.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-xs">
          {cited.map((f) => (
            <li key={findingKey(f, findings)}>
              <a href={inspectHref({ kind: "finding", id: findingKey(f, findings) })} className="font-mono">
                {t.cites(f.id)}
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Board({ tasks, findings, showPhase, label, title: Title }: { tasks: PlanTask[]; findings: readonly Finding[]; showPhase: boolean; label: string; title: "h2" | "h3" }) {
  return (
    // The six columns wrap (one, two, three, six per row) instead of scrolling sideways: no hidden column, no page scroll.
    <div role="region" aria-label={label}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {byState(tasks).map(({ state, items }) => {
          const id = `kanban-${label.replace(/\W+/g, "-")}-${state}`;
          return (
            <section key={state} aria-labelledby={Title === "h2" ? id : undefined} className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-2">
              <Title id={id} className="flex items-center justify-between gap-2 px-1" aria-label={t.columnCount(t.states[state]!, items.length)}>
                <StateBadge state={state} />
                <span aria-hidden className="font-mono text-xs text-muted-foreground tabular-nums">
                  {items.length}
                </span>
              </Title>
              {items.length === 0 ? (
                <p className="px-1 text-xs text-muted-foreground">{t.emptyColumn}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {items.map((task) => (
                    <li key={task.key}>
                      <TaskCard task={task} findings={findings} showPhase={showPhase} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Where the states come from: the issues, plan/, or both in a phase not wholly on GitHub (F171). */
function ColumnsFrom({ tasks, phase, github }: { tasks: readonly PlanTask[]; phase: readonly PlanTask[]; github: boolean }) {
  if (isAllInFile(phase)) return t.gh.allInFile;
  return (
    <>
      {github ? t.kanbanReadOnlyGitHub : t.kanbanReadOnly}
      {tasks.some((x) => x.marked) && ` ${t.gh.fileStates}`}
    </>
  );
}

export function Kanban() {
  const { state, route, inspectHref } = usePanelContext();
  const { plan, loading, failed, reload } = usePlan(state?.planAt);
  const openId = state?.project.openPhase?.id;
  const phases = state?.project.phases ?? [];
  // Scope: a phase from the address, the whole project («all», or a phase that is not in the plan), or by default the
  // phase in progress.
  const wanted = route.params.get("phase") || openId || ALL;
  const scope = phases.some((p) => p.id === wanted) ? wanted : ALL;
  const group = pick(route.params.get("group"), KANBAN_GROUPS);
  const filter = { phase: scope === ALL ? "" : scope, dept: pickOrAll(route.params.get("dept"), DEPARTMENTS), prio: pickOrAll(route.params.get("prio"), PRIORITIES) };
  const go = (patch: { phase?: string; group?: string; dept?: string; prio?: string }) => navigate(href("kanban", "", { dept: filter.dept, prio: filter.prio, phase: scope, group, ...patch }));
  const all = planTasks(plan ?? []);
  const tasks = filterTasks(all, filter);
  // A task of two departments is in both lanes: with one chosen, only its lane.
  const shownLanes = lanes(tasks, group).filter((lane) => group !== "dept" || !filter.dept || lane.key === filter.dept);
  const findings = state?.project.findings ?? [];

  return (
    <>
      <ViewHeader view="kanban">
        <StateSource />
      </ViewHeader>
      <p className="mb-4 text-sm text-muted-foreground">
        <ColumnsFrom tasks={tasks} phase={scope === ALL ? [] : all.filter((x) => x.phase === scope)} github={state?.source?.kind === "github"} />
        {state?.source?.repo && scope !== ALL && (
          <>
            {" "}
            <a href={inspectHref({ kind: "phase", id: scope })}>{t.gh.phaseLink(scope)}</a>
          </>
        )}
      </p>
      <div className="mb-6 flex flex-col gap-3">
        <PhaseFilter phases={phases} openId={openId} value={scope} all={ALL} onChange={(phase) => go({ phase })} />
        <Filter label={t.byDepartment} value={filter.dept} options={DEPARTMENTS} counts={taskCounts(all, filter, "dept", DEPARTMENTS)} onChange={(dept) => go({ dept })} />
        <Filter label={t.byPriority} value={filter.prio} options={PRIORITIES} counts={taskCounts(all, filter, "prio", PRIORITIES)} onChange={(prio) => go({ prio })} />
        <Filter
          label={t.groupBy}
          value={group}
          options={KANBAN_GROUPS}
          all={false}
          labels={{ "": t.groupNone, phase: t.groupPhase, dept: t.groupDept }}
          onChange={(v) => go({ group: v })}
        />
      </div>
      {failed ? (
        <Failed text={t.planFailed} onRetry={reload} />
      ) : loading || !plan ? (
        <LoadingRows rows={4} />
      ) : tasks.length === 0 ? (
        filter.dept || filter.prio ? (
          <div className="flex flex-col items-start gap-3">
            <Empty>{t.noTasks}</Empty>
            <Button variant="outline" size="sm" onClick={() => go({ dept: "", prio: "" })}>
              {t.clearFilters}
            </Button>
          </div>
        ) : (
          <Empty>{t.noPlanTasks}</Empty>
        )
      ) : (
        <div className="flex flex-col gap-8">
          {shownLanes.map((lane) => (
            <section key={lane.key || "all"} aria-labelledby={lane.key ? `lane-${lane.key}` : undefined} className="flex flex-col gap-3">
              {group !== "" && (
                <h2 id={`lane-${lane.key}`} className="flex items-center gap-2 text-lg font-semibold">
                  {group === "dept" ? lane.key ? <DeptTag code={lane.key} className="text-base" /> : t.noDept : lane.key}
                  <span className="font-mono text-sm font-normal text-muted-foreground">{t.tasksTotal(lane.items.length, lane.items.length)}</span>
                </h2>
              )}
              <Board tasks={lane.items} findings={findings} showPhase={scope === ALL && group !== "phase"} title={group === "" ? "h2" : "h3"} label={group === "" ? t.kanbanBoard : `${t.kanbanBoard} ${lane.key || t.noDept}`} />
            </section>
          ))}
        </div>
      )}
    </>
  );
}

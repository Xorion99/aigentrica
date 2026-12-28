// Backlog (F80-05): every task of every phase in one table, with search and filters for phase, state, department and
// priority in the address, each option with its count. The id opens the task in the inspector, the phase filters by it.
import { useState } from "react";
import { Assignees, Empty, Failed, Filter, Inline, LoadingRows, OnlyInFile, PriorityBadge, Readiness, StateBadge } from "@/components/common";
import { usePanelContext } from "@/components/panel-context";
import { PhaseFilter } from "@/components/phase-picker";
import { StateSource, ViewHeader } from "@/components/shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePlan } from "@/hooks/use-panel";
import { t } from "@/lib/i18n";
import { DEPARTMENTS, filterTasks, isAllInFile, OPEN_TASKS, planTasks, PRIORITIES, splitPriority, TASK_STATES, taskCounts, type TaskFilter } from "@/lib/model";
import { href, navigate, pickOrAll } from "@/lib/route";
import { cn } from "@/lib/utils";

const STATES = [OPEN_TASKS, ...TASK_STATES] as const;

export function Backlog() {
  const { state, route, inspectHref } = usePanelContext();
  const { plan, loading, failed, reload } = usePlan(state?.planAt);
  const param = (name: string) => route.params.get(name) ?? "";
  const phases = state?.project.phases ?? [];
  const phaseIds = phases.map((p) => p.id);
  const filter: TaskFilter = { q: param("q"), phase: pickOrAll(param("phase"), phaseIds), state: pickOrAll(param("state"), STATES), dept: pickOrAll(param("dept"), DEPARTMENTS), prio: pickOrAll(param("prio"), PRIORITIES) };
  const address = (patch: Partial<TaskFilter>) => href("backlog", "", { ...filter, ...patch });
  const go = (patch: Partial<TaskFilter>) => navigate(address(patch));
  // The search box keeps its own text and replaces the address (no history entry per letter), as in Findings.
  const [query, setQuery] = useState(filter.q);
  const [fromAddress, setFromAddress] = useState(filter.q);
  if (fromAddress !== filter.q) {
    setFromAddress(filter.q);
    setQuery(filter.q);
  }
  const all = planTasks(plan ?? []);
  const shown = filterTasks(all, filter);
  const filtered = Boolean(filter.q || filter.phase || filter.state || filter.dept || filter.prio);
  const stateLabels = { "": t.all, [OPEN_TASKS]: t.openTasks, ...t.states };
  const order = new Map((plan ?? []).map((p, i) => [p.id, i]));

  return (
    <>
      <ViewHeader view="backlog">
        <StateSource />
      </ViewHeader>
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="task-search" className="w-20 text-sm font-normal text-muted-foreground">
            {t.searchTasks}
          </Label>
          <Input
            id="task-search"
            type="search"
            value={query}
            placeholder={t.searchTasksHint}
            className="max-w-xs"
            onChange={(e) => {
              setQuery(e.target.value);
              window.location.replace(address({ q: e.target.value }));
            }}
          />
        </div>
        <PhaseFilter phases={phases} openId={state?.project.openPhase?.id} value={filter.phase} all="" onChange={(phase) => go({ phase })} />
        <Filter label={t.stateFilter} value={filter.state} options={STATES} labels={stateLabels} hints={{ [OPEN_TASKS]: t.openTasksHint }} counts={taskCounts(all, filter, "state", STATES)} onChange={(v) => go({ state: v })} />
        <Filter label={t.byDepartment} value={filter.dept} options={DEPARTMENTS} counts={taskCounts(all, filter, "dept", DEPARTMENTS)} onChange={(v) => go({ dept: v })} />
        <Filter label={t.byPriority} value={filter.prio} options={PRIORITIES} counts={taskCounts(all, filter, "prio", PRIORITIES)} onChange={(v) => go({ prio: v })} />
      </div>
      {plan && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <p role="status" className="font-mono text-sm text-muted-foreground">
            {t.tasksTotal(shown.length, all.length)}
          </p>
          {filtered && (
            <Button variant="outline" size="sm" onClick={() => go({ q: "", phase: "", state: "", dept: "", prio: "" })}>
              {t.clearFilters}
            </Button>
          )}
        </div>
      )}
      {filter.phase && isAllInFile(all.filter((x) => x.phase === filter.phase)) && <p className="mb-2 text-sm text-muted-foreground">{t.gh.allInFile}</p>}
      {failed ? (
        <Failed text={t.planFailed} onRetry={reload} />
      ) : loading || !plan ? (
        <LoadingRows rows={6} />
      ) : shown.length === 0 ? (
        <Empty>{filtered ? t.noTasks : t.noPlanTasks}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {t.backlogHead.map((h, i) => (
                <TableHead key={h} className={i === 1 ? "w-full" : ""}>
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* The most recent phases first, tasks in plan order inside each (the sort is stable). */}
            {[...shown].sort((a, b) => order.get(b.phase)! - order.get(a.phase)!).map((task) => {
              const [code, why] = splitPriority(task.priority);
              return (
                <TableRow key={task.key}>
                  <TableHead scope="row" className="font-mono text-xs font-normal">
                    <a href={inspectHref({ kind: "task", id: task.id })}>{task.id}</a>
                  </TableHead>
                  <TableCell className="min-w-64 whitespace-normal">
                    <Inline text={task.task} />
                    {why && (
                      <span className="block text-xs text-muted-foreground">
                        <Inline text={why} />
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <a href={address({ phase: task.phase })} className={cn(buttonVariants({ variant: "link", size: "xs" }), "px-0 font-mono")}>
                      {task.phase}
                    </a>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <StateBadge state={task.state} />
                      {task.marked && <OnlyInFile />}
                      <Readiness task={task} inspectHref={inspectHref} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Assignees task={task} inspectHref={inspectHref} />
                  </TableCell>
                  <TableCell>{/^P[0-3]$/.test(code) ? <PriorityBadge priority={code} /> : code || "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </>
  );
}

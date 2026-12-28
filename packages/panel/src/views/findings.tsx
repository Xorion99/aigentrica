// Findings (F66-09, F78-03): filters for status, source, department and priority and a search in the address, each option
// with its count (D1); the view opens on the open findings (F172, R7); one table per priority, P0 first (D2). The title opens the finding in the inspector, the source
// opens its phase or copies the audit file (F66-IA-06, F66-UX-09).
import { useRef, useState } from "react";
import { CopyButton, DeptTag, Empty, Filter, FindingBadge, Inline, LoadingRows, OnlyInFile, PriorityBadge } from "@/components/common";
import { usePanelContext } from "@/components/panel-context";
import { ViewHeader } from "@/components/shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FindingsToGitHub } from "@/components/writes";
import { t } from "@/lib/i18n";
import { isFindingInFile } from "@/lib/operation";
import { DEPARTMENTS, filterFindings, FINDING_FILTERS, findingKey, groupFindings, isPhaseSource, optionCounts, PRIORITIES, sourceCounts, sourceOf, type FindingFilter } from "@/lib/model";
import { href, navigate, pick, pickOrAll } from "@/lib/route";
import { cn } from "@/lib/utils";

/** Department and source leave the table under 640 px (F172, A4): the filters and the inspector have them. */
const WIDE = "max-sm:hidden";

export function Findings() {
  const { state, route, inspectHref } = usePanelContext();
  const param = (name: string) => route.params.get(name) ?? "";
  const all = state?.project.findings ?? [];
  const filter: FindingFilter = {
    q: param("q"),
    dept: pickOrAll(param("dept"), DEPARTMENTS),
    prio: pickOrAll(param("prio"), PRIORITIES),
    status: pick(param("status"), FINDING_FILTERS),
    source: sourceOf(param("source")),
  };
  const address = (patch: Partial<FindingFilter>) => {
    const next = { ...filter, ...patch };
    // The open ones are the view without a parameter.
    return href("findings", "", { ...next, status: next.status === "open" ? "" : next.status });
  };
  const go = (patch: Partial<FindingFilter>) => navigate(address(patch));
  // The search box keeps its own text and replaces the address (no history entry per letter), as in the agent directory.
  const [query, setQuery] = useState(filter.q);
  const [fromAddress, setFromAddress] = useState(filter.q);
  if (fromAddress !== filter.q) {
    setFromAddress(filter.q);
    setQuery(filter.q);
  }
  const shown = filterFindings(all, filter);
  const filtered = Boolean(filter.q || filter.dept || filter.prio || filter.status !== "open" || filter.source);
  const sources = sourceCounts(all, filter);
  const count = useRef<HTMLParagraphElement>(null);

  return (
    <>
      <ViewHeader view="findings" />
      <div className="mb-4 flex flex-col gap-3">
        <Filter label={t.statusLabel} value={filter.status} all={false} options={FINDING_FILTERS} labels={t.findingFilters} counts={optionCounts(all, filter, "status", FINDING_FILTERS)} onChange={(v) => go({ status: pick(v, FINDING_FILTERS) })} />
        <Filter label={t.source} value={filter.source} menu options={Object.keys(sources).filter(Boolean)} labels={{ "": t.allSources }} counts={sources} onChange={(v) => go({ source: v })} />
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="finding-search" className="w-20 text-sm font-normal text-muted-foreground">
            {t.searchFindings}
          </Label>
          <Input
            id="finding-search"
            type="search"
            value={query}
            placeholder={t.searchFindingsPlaceholder}
            className="max-w-xs"
            onChange={(e) => {
              setQuery(e.target.value);
              window.location.replace(address({ q: e.target.value }));
            }}
          />
        </div>
        <Filter label={t.byDepartment} value={filter.dept} options={DEPARTMENTS} counts={optionCounts(all, filter, "dept", DEPARTMENTS)} onChange={(v) => go({ dept: v })} />
        <Filter label={t.byPriority} value={filter.prio} options={PRIORITIES} counts={optionCounts(all, filter, "prio", PRIORITIES)} onChange={(v) => go({ prio: v })} />
      </div>
      <div className="mb-4 empty:hidden">
        <FindingsToGitHub source={filter.source} fallback={count} />
      </div>
      {state && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <p ref={count} tabIndex={-1} role="status" className="font-mono text-sm text-muted-foreground outline-none">
            {t.findingsShownOf(shown.length, all.length)}
          </p>
          {filtered && (
            <Button variant="outline" size="sm" onClick={() => go({ q: "", dept: "", prio: "", status: "open", source: "" })}>
              {t.resetFilters}
            </Button>
          )}
        </div>
      )}
      {!state ? (
        <LoadingRows rows={5} />
      ) : shown.length === 0 ? (
        <Empty>{filtered ? t.noFindingsHere : t.noFindings}</Empty>
      ) : (
        <div className="flex flex-col gap-8">
          {groupFindings(shown).map((g) => (
            <section key={g.priority || "none"} aria-labelledby={`prio-${g.priority || "none"}`} className="flex flex-col gap-2">
              <h2 id={`prio-${g.priority || "none"}`} className="flex items-center gap-2 text-lg font-semibold">
                {t.priorities[g.priority]}
                <span className="font-mono text-sm font-normal text-muted-foreground">{g.items.length}</span>
              </h2>
              <Table>
                <TableHeader>
                  <TableRow>
                    {t.findingHead.map((h, i) => (
                      <TableHead key={h} className={i === 1 ? "w-full" : i > 2 ? WIDE : ""}>
                        {h}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.items.map((f) => {
                    const key = findingKey(f, all);
                    return (
                      <TableRow key={key}>
                        <TableCell className="font-mono text-xs">{f.id || "—"}</TableCell>
                        <TableHead scope="row" className="font-normal whitespace-normal [overflow-wrap:anywhere] sm:min-w-48">
                          {/* A phase finding is its whole text: three lines here, all of it in the inspector. */}
                          <a href={inspectHref({ kind: "finding", id: key })} className="line-clamp-3">
                            <Inline text={f.title} />
                          </a>
                        </TableHead>
                        <TableCell>
                          <span className="flex flex-wrap items-center gap-1">
                            <FindingBadge state={f.state} />
                            {isFindingInFile(state.source, f) && <OnlyInFile />}
                          </span>
                        </TableCell>
                        <TableCell className={WIDE}>{f.department ? <DeptTag code={f.department} /> : "—"}</TableCell>
                        <TableCell className={WIDE}>
                          {isPhaseSource(f.source) ? (
                            // A plain <a> with the link style: Button with render would give it role="button" (#109).
                            <a href={inspectHref({ kind: "phase", id: f.source })} className={cn(buttonVariants({ variant: "link", size: "xs" }), "px-0 font-mono")}>
                              {f.source}
                            </a>
                          ) : (
                            <span className="flex items-center gap-2">
                              <span className="max-w-56 truncate font-mono text-xs" title={f.source}>
                                {f.source}
                              </span>
                              <CopyButton text={`audit/${f.source}`} />
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </section>
          ))}
        </div>
      )}
      <p className="mt-6 text-sm text-muted-foreground">{t.findingsHint}</p>
      <PriorityLegend />
    </>
  );
}

/** Kept small: the priorities read as text next to the badges. */
function PriorityLegend() {
  return (
    <p className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
      {PRIORITIES.map((p) => (
        <span key={p} className="flex items-center gap-1">
          <PriorityBadge priority={p} />
          {t.priorities[p]!.split(" · ")[1]}
        </span>
      ))}
    </p>
  );
}

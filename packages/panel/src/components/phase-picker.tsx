// The phase selector (F167): one search for the three places that choose a phase. In Plan the dots of the navigation open
// it, in Backlog and Kanban a button with the phase chosen, where the first entry is «All phases».
import { ChevronDownIcon } from "lucide-react";
import { useId, useState, type ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { t } from "@/lib/i18n";
import { searchPhases, type Phase } from "@/lib/model";

/** The content of a phase as plain text, on one line: plan/README.md writes it with links and code. */
const plain = (summary: string) => summary.replace(/[`*]/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");

/** The mark of the phase in progress: a dot, with its word for who does not see it. */
export function CurrentDot({ word = "hidden" }: { word?: "hidden" | "shown" }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      <span className={word === "hidden" ? "sr-only" : undefined}>{t.current}</span>
    </span>
  );
}

export function PhasePicker({
  phases,
  openId,
  value,
  onChange,
  label,
  all,
  trigger,
}: {
  phases: readonly Phase[];
  /** The phase in progress. */
  openId: string | undefined;
  value: string;
  onChange: (id: string) => void;
  label: string;
  /** The value of «All phases», when it can be chosen. */
  all?: string;
  trigger: ReactElement;
}) {
  const [q, setQ] = useState("");
  const field = useId();
  const shown = searchPhases(phases, q, openId);
  const items = [...(all !== undefined && !q.trim() ? [all] : []), ...shown.map((p) => p.id)];
  const byId = new Map(phases.map((p) => [p.id, p]));
  return (
    <Combobox
      items={items}
      // The order is ours (searchPhases): the number typed first, then the latest.
      filter={null}
      autoHighlight
      value={value}
      onValueChange={(id) => id !== null && onChange(id)}
      inputValue={q}
      onInputValueChange={(text, { reason }) => reason === "input-change" && setQ(text)}
      onOpenChange={(open) => open && setQ("")}
    >
      <ComboboxTrigger render={trigger} />
      <ComboboxContent aria-label={label}>
        <label htmlFor={field} className="text-body-sm font-medium">
          {label}
        </label>
        <ComboboxInput
          id={field}
          placeholder={t.phaseNav.hint}
          onKeyDown={(event) => {
            // With nothing found Enter would close the popup, and with it the message that says so.
            if (event.key !== "Enter" || shown.length > 0) return;
            event.preventDefault();
            event.preventBaseUIHandler();
          }}
        />
        <ComboboxEmpty>{phases.length > 0 && t.phaseNav.none(q.trim(), phases[0]!.id, phases.at(-1)!.id)}</ComboboxEmpty>
        <ComboboxList>
          {(id: string) => {
            const phase = byId.get(id);
            return (
              <ComboboxItem key={id || "all"} value={id}>
                {phase ? (
                  <>
                    <span className="w-11 shrink-0 font-mono">{id}</span>
                    <span className="min-w-0 flex-1 truncate">{plain(phase.summary)}</span>
                    <span className="max-w-28 shrink-0 truncate text-body-sm text-muted-foreground">{id === openId ? <span className="text-brand"><CurrentDot word="shown" /></span> : phase.status}</span>
                  </>
                ) : (
                  t.allPhasesOption
                )}
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** The selector as a filter, in line with those of Filter. */
export function PhaseFilter({ phases, openId, value, all, onChange }: { phases: readonly Phase[]; openId: string | undefined; value: string; all: string; onChange: (id: string) => void }) {
  const phase = phases.find((p) => p.id === value);
  const text = phase ? `${phase.id} · ${plain(phase.summary)}` : t.allPhasesOption;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 text-sm text-muted-foreground" aria-hidden>
        {t.phaseFilter}
      </span>
      <PhasePicker
        phases={phases}
        openId={openId}
        value={value}
        all={all}
        label={t.phaseFilter}
        onChange={onChange}
        trigger={
          <Button variant="outline" size="sm" className="max-w-full" aria-label={`${t.phaseFilter}: ${text}${phase && value === openId ? `, ${t.current}` : ""}`}>
            <span className="min-w-0 max-w-60 truncate" title={text}>
              {text}
            </span>
            {phase && value === openId && <CurrentDot />}
            <ChevronDownIcon aria-hidden />
          </Button>
        }
      />
    </div>
  );
}

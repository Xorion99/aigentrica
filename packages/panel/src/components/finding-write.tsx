// The fields of O11 (F172-07, aigentrica-state docs/f172-design.md §4): why the issue of a finding is closed, then only
// the field that reason needs, right after the choices in the Tab order (A7). The finding chosen as the original must
// already have an issue: GitHub links the two issues, not the findings.
import { useId, useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { t } from "@/lib/i18n";
import { plain, type Finding } from "@/lib/model";

const REASONS = ["completed", "not_planned", "duplicate"] as const;
export type Reason = (typeof REASONS)[number];

/** The link to the evidence, for O3 and for a finding completed; `invalid` after the server refused it (A8). */
export function EvidenceField({ value, onChange, error }: { value: string; onChange: (value: string) => void; error?: string | undefined }) {
  return (
    <Field>
      <FieldLabel htmlFor="gh-evidence">{t.gh.evidence}</FieldLabel>
      <Input
        id="gh-evidence"
        type="url"
        required
        value={value}
        placeholder="https://github.com/…"
        aria-invalid={error ? true : undefined}
        aria-describedby={`gh-evidence-hint${error ? ` ${error}` : ""}`}
        onChange={(e) => onChange(e.target.value)}
      />
      <FieldDescription id="gh-evidence-hint">{t.gh.evidenceHint}</FieldDescription>
    </Field>
  );
}

export function CloseFields({ reason, value, originals, error, onReason, onValue }: { reason: Reason | null; value: string; originals: readonly Finding[]; error?: string | undefined; onReason: (reason: Reason) => void; onValue: (value: string) => void }) {
  const id = useId();
  return (
    <>
      <FieldSet>
        <FieldLegend id={`${id}-q`} variant="label">
          {t.gh.findings.reason}
        </FieldLegend>
        <RadioGroup aria-labelledby={`${id}-q`} required value={reason} onValueChange={(v) => onReason(v as Reason)}>
          {REASONS.map((r) => (
            <div key={r} className="flex items-start gap-2">
              <RadioGroupItem id={`${id}-${r}`} value={r} aria-describedby={`${id}-${r}-help`} className="mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <Label htmlFor={`${id}-${r}`} className="font-normal">
                  {t.findingStates[r]}
                </Label>
                <span id={`${id}-${r}-help`} className="text-body-sm text-muted-foreground">
                  {t.gh.findings.reasons[r]}
                </span>
              </div>
            </div>
          ))}
        </RadioGroup>
      </FieldSet>
      {reason === "completed" && <EvidenceField value={value} onChange={onValue} error={error} />}
      {reason === "duplicate" && <OriginalField value={value} originals={originals} error={error} onChange={onValue} />}
    </>
  );
}

/** The original of a duplicate: a list with a search, only the findings that already have an issue. */
function OriginalField({ value, originals, error, onChange }: { value: string; originals: readonly Finding[]; error?: string | undefined; onChange: (id: string) => void }) {
  const [q, setQ] = useState("");
  const id = useId();
  const f = t.gh.findings;
  const text = (x: Finding) => `${x.id} — ${plain(x.title)}`;
  const chosen = originals.find((x) => x.id === value);
  const wanted = q.trim().toLowerCase();
  const byId = new Map(originals.map((x) => [x.id, x]));
  if (originals.length === 0) return <p className="text-body-sm text-muted-foreground">{f.noOriginal}</p>;
  return (
    <Field>
      <FieldLabel id={`${id}-label`} htmlFor="gh-original">
        {f.original}
      </FieldLabel>
      <Combobox
        items={originals.filter((x) => text(x).toLowerCase().includes(wanted)).map((x) => x.id)}
        filter={null}
        autoHighlight
        value={value || null}
        onValueChange={(v) => v !== null && onChange(v)}
        inputValue={q}
        onInputValueChange={(next, { reason }) => reason === "input-change" && setQ(next)}
        onOpenChange={(open) => open && setQ("")}
      >
        <ComboboxTrigger
          render={
            <Button
              id="gh-original"
              variant="outline"
              className="w-full min-w-0 justify-between font-normal"
              aria-labelledby={`${id}-label ${id}-value`}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${id}-hint${error ? ` ${error}` : ""}`}
            >
              <span id={`${id}-value`} className="min-w-0 truncate">
                {chosen ? text(chosen) : f.choose}
              </span>
              <ChevronDownIcon aria-hidden />
            </Button>
          }
        />
        <ComboboxContent aria-label={f.original}>
          <ComboboxInput aria-label={f.search} placeholder={f.search} />
          <ComboboxEmpty>{f.none}</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item} className="items-start">
                <span className="shrink-0 font-mono">{item}</span>
                <span className="min-w-0 flex-1 truncate">{plain(byId.get(item)?.title ?? "")}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription id={`${id}-hint`}>{f.originalHint}</FieldDescription>
    </Field>
  );
}

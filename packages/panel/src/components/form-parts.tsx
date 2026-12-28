// The parts of the page's forms, shared by «Common settings» (F161-23) and «New project» (F161-06).
import { CONTROL } from "@/components/forms";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { t } from "@/lib/i18n";

export { Reveal } from "@/components/reveal";

export const HINT = "text-body-sm text-muted-foreground";
/** A button that keeps the focus while it is off: «Save» after a save. */
export const OFF = "data-disabled:cursor-not-allowed data-disabled:opacity-50";
/** The ids of aria-describedby: only those shown. */
export const ids = (...list: (string | false | undefined)[]) => list.filter(Boolean).join(" ") || undefined;

/** The error of a field, under it: read through aria-describedby, without role="alert" (A151-02). */
export function FieldError({ id, text }: { id: string; text: string | undefined }) {
  return text ? (
    <p id={id} className="text-body-sm text-destructive">
      {text}
    </p>
  ) : null;
}

/** A few choices on one line, as radio buttons. */
export function Choices({ base, value, options, labelledBy, describedBy, onChange }: { base: string; value: string; options: readonly (readonly [string, string])[]; labelledBy: string; describedBy?: string | undefined; onChange: (value: string) => void }) {
  return (
    <RadioGroup value={value} onValueChange={(v) => onChange(String(v))} aria-labelledby={labelledBy} aria-describedby={describedBy} className="flex w-auto flex-wrap gap-x-5 gap-y-1">
      {options.map(([v, label]) => (
        <span key={v} className="flex min-h-6 items-center gap-2">
          <RadioGroupItem id={`${base}-${v || "none"}`} value={v} className={CONTROL} />
          <FieldLabel htmlFor={`${base}-${v || "none"}`} className="font-normal">
            {label}
          </FieldLabel>
        </span>
      ))}
    </RadioGroup>
  );
}

/**
 * F170 (R39): one repository for everything, or a second one for the tasks and findings: the same choice in «New project»,
 * «Common settings» and the link to GitHub. The whole option is a target; its name is the title, the rest its description.
 */
export function RepoChoice({ base, separate, describedBy, onChange }: { base: string; separate: boolean; describedBy?: string | undefined; onChange: (separate: boolean) => void }) {
  const r = t.repoChoice;
  const options = [["one", r.one, r.oneHelp], ["two", r.two, r.twoHelp]] as const;
  return (
    <div className="flex flex-col gap-1.5">
      <p id={`${base}-label`} className="text-sm font-medium">
        {r.title}
      </p>
      <RadioGroup value={separate ? "two" : "one"} onValueChange={(v) => onChange(v === "two")} aria-labelledby={`${base}-label`} aria-describedby={describedBy}>
        {options.map(([value, title, help]) => (
          <FieldLabel key={value} htmlFor={`${base}-${value}`} className="transition-colors duration-(--duration-state)">
            <Field orientation="horizontal" role="none">
              <RadioGroupItem id={`${base}-${value}`} value={value} aria-labelledby={`${base}-${value}-title`} aria-describedby={`${base}-${value}-help`} className={CONTROL} />
              <FieldContent>
                <FieldTitle id={`${base}-${value}-title`}>{title}</FieldTitle>
                <p id={`${base}-${value}-help`} className={`font-normal ${HINT}`}>
                  {help}
                </p>
              </FieldContent>
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </div>
  );
}

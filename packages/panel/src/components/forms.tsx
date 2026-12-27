// The form that answers the session: a question from ask_user (F66-05). Its values are drafts in the page context: the
// same form in two places shows the same thing, and updates do not reset it.
// Built from shadcn Field (choice cards, labels, errors), not native form elements.
import { MessageCircleQuestionIcon } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { CopyButton } from "@/components/common";
import { answerOf, usePanelContext } from "@/components/panel-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { t, time } from "@/lib/i18n";
import { asker, optionLabel, sessionStart, type PanelQuestion } from "@/lib/model";
import { cn } from "@/lib/utils";

/** Submits with a pending state and an error line; the error is announced (FieldError has role="alert"). */
function useSubmit(send: () => Promise<string | null>, sent?: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const failed = await send();
    setError(failed);
    setBusy(false);
    if (failed === null) sent?.();
  };
  return { error, busy, onSubmit: (e: FormEvent) => void onSubmit(e) };
}

function Submit({ busy, disabled, className, children }: { busy: boolean; disabled: boolean; className?: string | undefined; children: ReactNode }) {
  return (
    // Still focusable while it sends: if it fails, the focus is where it was (F168, A3).
    <Button type="submit" size="lg" disabled={disabled || busy} focusableWhenDisabled={busy} className={cn("self-start", className)}>
      {busy ? (
        <>
          <Spinner />
          {t.sending}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

// The --input border of base-nova is below 3:1 on the cards: unchecked controls take the muted text colour (WCAG 1.4.11).
export const CONTROL = "border-muted-foreground";

/** One option as a choice card: the control, the label with «Recommended», the reason. */
function Choice({ id, label, description, control }: { id: string; label: string; description: string; control: ReactNode }) {
  const { text, recommended } = optionLabel(label);
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal">
        {control}
        <FieldContent>
          <FieldTitle>
            {text}
            {recommended && <Badge variant="secondary">{t.recommended}</Badge>}
          </FieldTitle>
          {description && <FieldDescription>{description}</FieldDescription>}
        </FieldContent>
      </Field>
    </FieldLabel>
  );
}

/** The questions of a section of the page (F168, R30–R32): its id, the level of their titles and what comes after an answer. */
interface InPage {
  titleId: string;
  Title: "h3" | "h4";
  sent: () => void;
}

export function QuestionForm({ question, page }: { question: PanelQuestion; page?: InPage }) {
  const ctx = usePanelContext();
  const draft = answerOf(ctx, question.id);
  const { error, busy, onSubmit } = useSubmit(() => ctx.sendAnswer(question), page?.sent);
  const id = useId();
  const off = ctx.offline || busy;
  const set = (patch: Partial<typeof draft>) => ctx.setAnswer(question.id, { ...draft, ...patch });
  const optionId = (i: number) => `${id}-o${i}`;
  const agent = page && asker(question, ctx.panel?.current?.sessions ?? []);

  return (
    <form onSubmit={onSubmit}>
      {page && (
        <p id={`${id}-meta`} className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-body-sm text-muted-foreground">
          <MessageCircleQuestionIcon aria-hidden className="size-4 text-warn" />
          <span className="font-medium text-foreground">{agent || t.ws.anAgent}</span>
          <span>{t.ws.asksAt(time(question.askedAt))}</span>
          <span>{t.ws.sessionOf(time(sessionStart(question.session)))}</span>
          {question.header && <span>{question.header}</span>}
        </p>
      )}
      <FieldGroup className={cn(page && "gap-4")}>
        <FieldSet disabled={off} aria-describedby={page && `${id}-meta`}>
          <FieldLegend className="flex flex-col gap-1">
            {page ? (
              <page.Title id={page.titleId} tabIndex={-1} className="scroll-mt-20 text-headline-sm font-semibold outline-none">
                {question.question}
              </page.Title>
            ) : (
              <>
                {question.header && <span className="eyebrow">{question.header}</span>}
                {question.question}
              </>
            )}
          </FieldLegend>
          {question.multiple ? (
            <FieldGroup className={cn("gap-2", page && "grid lg:grid-cols-2")}>
              {question.options.map((o, i) => (
                <Choice
                  key={o.label}
                  id={optionId(i)}
                  label={o.label}
                  description={o.description}
                  control={
                    <Checkbox
                      id={optionId(i)}
                      className={CONTROL}
                      checked={draft.choices.includes(o.label)}
                      onCheckedChange={(checked) => set({ choices: checked ? [...draft.choices, o.label] : draft.choices.filter((c) => c !== o.label) })}
                    />
                  }
                />
              ))}
            </FieldGroup>
          ) : (
            <RadioGroup value={draft.choices[0] ?? ""} onValueChange={(value) => set({ choices: value ? [String(value)] : [] })} className={cn(page && "lg:grid-cols-2")}>
              {question.options.map((o, i) => (
                <Choice key={o.label} id={optionId(i)} label={o.label} description={o.description} control={<RadioGroupItem id={optionId(i)} value={o.label} className={CONTROL} />} />
              ))}
            </RadioGroup>
          )}
        </FieldSet>
        <div className={cn("flex flex-col gap-4", page && "sm:flex-row sm:items-end sm:gap-2.5")}>
          <Field>
            <FieldLabel htmlFor={`${id}-note`}>{t.note}</FieldLabel>
            <Textarea id={`${id}-note`} disabled={off} value={draft.note} maxLength={2000} onChange={(e) => set({ note: e.target.value })} className={cn(page && "min-h-9")} />
          </Field>
          <Submit busy={busy} disabled={ctx.offline} className={page && "sm:self-end"}>
            {t.sendAnswer}
          </Submit>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </FieldGroup>
    </form>
  );
}

const titleOf = (question: PanelQuestion) => `question-${question.session}-${question.id}`;

/** Leads to a title of the page, below the top bar. */
export function goTo(id: string) {
  const title = document.getElementById(id);
  title?.scrollIntoView({ block: "start" });
  title?.focus({ preventScroll: true });
}

/**
 * The questions to answer in the page, oldest first: in Operations those of the project, in the Workspace those of a folder
 * not registered. After an answer the focus goes to the next one, or to the view's title when none is left (F168, A3).
 */
export function PageQuestions({ questions, title = "h3" }: { questions: readonly PanelQuestion[]; title?: InPage["Title"] }) {
  const after = (i: number) => {
    const next = questions[i + 1] ?? (i > 0 ? questions[0] : undefined);
    goTo(next ? titleOf(next) : "view-title");
  };
  return (
    <ol className="flex flex-col gap-4">
      {questions.map((q, i) => (
        <li key={q.id} className="rounded-xl border border-warn/40 bg-warn/5 p-4">
          <QuestionForm question={q} page={{ titleId: titleOf(q), Title: title, sent: () => after(i) }} />
        </li>
      ))}
    </ol>
  );
}

/** Answered or withdrawn questions (F66-UX-06): a line for a few seconds, the withdrawn note to copy. */
export function ClosedQuestions() {
  const { closed } = usePanelContext();
  if (closed.length === 0) return null;
  return (
    <div role="list" className="flex flex-col gap-2">
      {closed.map((c) => (
        <Item key={`${c.kind} ${c.question.id}`} role="listitem" variant="outline">
          <ItemContent>
            <ItemTitle>{c.kind === "answered" ? t.answerSent(c.text) : t.withdrawn}</ItemTitle>
            {c.kind === "withdrawn" && <ItemDescription>{c.question.question}</ItemDescription>}
            {c.kind === "withdrawn" && c.text && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">{t.withdrawnNote}</span>
                <q className="italic">{c.text}</q>
                <CopyButton text={c.text} />
              </div>
            )}
          </ItemContent>
        </Item>
      ))}
    </div>
  );
}

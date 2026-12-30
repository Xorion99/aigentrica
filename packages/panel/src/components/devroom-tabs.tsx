// F169-04 (f169-design.md §1): the right column of the Dev Room, 1/3 of the width at full height since F154. Three tabs:
// the agents' questions, answered here, then the essentials of Conversation and Decisions, with a link to the whole page.
// It opens on the questions and a new one never changes tab: the number says it, and the live region (DevRoomAnnouncer).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Failed, Inline, LoadingRows } from "@/components/common";
import { QuestionRow, QUESTIONS_TAB } from "@/components/devroom";
import { usePanelContext } from "@/components/panel-context";
import { DesignRequestRow, useDesignRequests } from "@/components/design-request";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { latestMessages } from "@/lib/conversation";
import { t, time } from "@/lib/i18n";
import { decisionRows, messageText, type Message } from "@/lib/model";
import { href } from "@/lib/route";
import { cn } from "@/lib/utils";
import { useDecisions } from "@/views/decisions";

const LATEST_ANSWERS = 5;

const Nothing = ({ children }: { children: ReactNode }) => <p className="p-3 text-body-sm text-muted-foreground">{children}</p>;

/** A tab's content scrolls; the link to the whole page stays at its bottom. */
function Panel({ value, link, children }: { value: string; link?: { href: string; text: string }; children: ReactNode }) {
  return (
    <TabsContent value={value} className="flex min-h-0 flex-col overflow-y-auto focus-visible:ring-inset">
      <div className="flex-1">{children}</div>
      {link && (
        <p className="sticky bottom-0 border-t bg-sidebar px-3 py-1">
          <a href={link.href} className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}>
            {link.text}
          </a>
        </p>
      )}
    </TabsContent>
  );
}

/** Two lines of text; «Show all» only when they cut it, so it is measured again when the column changes width. */
function TwoLines({ text, about }: { text: string; about: string }) {
  const box = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || open) return;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, text]);
  return (
    <>
      <p ref={box} className={cn("text-body-sm [overflow-wrap:anywhere]", open ? "whitespace-pre-wrap" : "line-clamp-2")}>
        {text}
      </p>
      {(cut || open) && (
        <Button variant="link" size="sm" className="h-auto min-h-6 self-start p-0" aria-expanded={open} aria-describedby={about} onClick={() => setOpen(!open)}>
          {open ? t.showLess : t.showAll}
        </Button>
      )}
    </>
  );
}

function MessageRow({ m }: { m: Message }) {
  const id = `devroom-${m.key.replace(/[^\w-]/g, "_")}`;
  return (
    <li className="flex flex-col gap-1 border-b px-3 py-2">
      <p id={id} className="flex items-baseline gap-2 text-body-sm">
        <span className="eyebrow">{t.msgKind[m.kind]}</span>
        <span className="min-w-0 truncate font-medium">{m.kind === "answer" ? t.you : (m.call?.codeName ?? t.ws.anAgent)}</span>
        <time dateTime={m.time} className="ml-auto font-mono text-mono-sm text-muted-foreground tabular-nums">
          {time(m.time)}
        </time>
      </p>
      <TwoLines text={messageText(m) || "—"} about={id} />
    </li>
  );
}

function DecisionsTab({ decisions }: { decisions: ReturnType<typeof useDecisions> }) {
  const { log, failed, reload } = decisions;
  if (failed)
    return (
      <div className="p-3">
        <Failed text={t.decisionsFailed} onRetry={reload} />
      </div>
    );
  if (!log) return <LoadingRows rows={4} className="p-3" />;
  const rows = decisionRows(log, log.answered);
  const proposed = rows.filter((r) => r.state === "proposed");
  const answers = rows.filter((r) => r.state === "answered").slice(0, LATEST_ANSWERS);
  if (proposed.length + answers.length === 0) return <Nothing>{t.devroom.noDecisions}</Nothing>;
  return (
    <>
      {proposed.length > 0 && (
        <section aria-labelledby="devroom-proposed">
          <h2 id="devroom-proposed" className="eyebrow px-3 pt-3 pb-1">
            {t.devroom.toDecide(proposed.length)}
          </h2>
          <ul>
            {proposed.map((r) => (
              <li key={r.key} className="flex flex-col gap-0.5 border-b px-3 py-2 text-body-sm [overflow-wrap:anywhere]">
                <span>
                  <Inline text={r.topic} />
                </span>
                {r.phase && <span className="text-muted-foreground">{t.proposalOf(r.phase)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {answers.length > 0 && (
        <section aria-labelledby="devroom-answers">
          <h2 id="devroom-answers" className="eyebrow px-3 pt-3 pb-1">
            {t.devroom.latestAnswers}
          </h2>
          <ul>
            {answers.map((r) => (
              <li key={r.key} className="flex flex-col gap-0.5 border-b px-3 py-2 text-body-sm [overflow-wrap:anywhere]">
                <span className="flex items-baseline gap-2">
                  {/* A question without a title is named by its text, on one line. */}
                  <span className="min-w-0 truncate font-medium">{r.topic || r.reason}</span>
                  <time dateTime={r.time} className="ml-auto font-mono text-mono-sm text-muted-foreground tabular-nums">
                    {time(r.time!)}
                  </time>
                </span>
                <span>{r.decision}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function DevRoomColumn() {
  const { panel, state } = usePanelContext();
  const decisions = useDecisions(state ? `${state.planAt}:${state.questions.length}` : undefined);
  const questions = panel?.questions ?? [];
  const requests = useDesignRequests();
  // The number counts what is answered here (R33): the design requests have theirs, on «Design Studio».
  const asked = questions.filter((q) => q.kind !== "design");
  const messages = latestMessages(panel?.current?.sessions ?? [], questions, decisions.log?.answered ?? []);
  const tab = "gap-1 px-1 text-body-sm";
  return (
    <aside aria-label={[t.devroom.questions, t.devroom.conversation, t.devroom.decisions].join(", ")} className="@container flex min-h-0 min-w-80 flex-1 flex-col border-l bg-sidebar">
      <Tabs defaultValue="questions" className="flex min-h-0 flex-1 flex-col gap-0">
        <div className="border-b p-2">
          <TabsList className="w-full">
            <TabsTrigger value="questions" id={QUESTIONS_TAB} className={tab} aria-label={asked.length > 0 ? t.devroom.questionsOpen(asked.length) : undefined}>
              <span className="@max-[21.25rem]:hidden">{t.devroom.questions}</span>
              <span className="@min-[21.25rem]:hidden">{t.devroom.questionsShort}</span>
              {/* The space keeps the words apart, as in the tab's name (2.5.3). A new key: the number enters again when it changes (R36). */}{" "}
              {asked.length > 0 && (
                <Badge key={asked.length} className="h-4.5 min-w-4.5 bg-warn px-1 text-background tabular-nums animate-in zoom-in-50">
                  {asked.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="conversation" className={tab}>
              {t.devroom.conversation}
            </TabsTrigger>
            <TabsTrigger value="decisions" className={tab}>
              {t.devroom.decisions}
            </TabsTrigger>
          </TabsList>
        </div>
        <Panel value="questions">
          {requests.map((q) => (
            <DesignRequestRow key={q.id} question={q} />
          ))}
          {asked.map((q, i) => (
            <QuestionRow key={q.id} question={q} index={i} count={asked.length} stacked />
          ))}
          {asked.length + requests.length === 0 && <Nothing>{t.devroom.noQuestions}</Nothing>}
        </Panel>
        <Panel value="conversation" link={{ href: href("conversation"), text: t.devroom.openConversation }}>
          {messages.length === 0 ? (
            <Nothing>{t.devroom.noMessages}</Nothing>
          ) : (
            <ol aria-label={t.devroom.conversation}>
              {messages.map((m) => (
                <MessageRow key={m.key} m={m} />
              ))}
            </ol>
          )}
        </Panel>
        <Panel value="decisions" link={{ href: href("decisions"), text: t.devroom.allDecisions }}>
          <DecisionsTab decisions={decisions} />
        </Panel>
      </Tabs>
    </aside>
  );
}

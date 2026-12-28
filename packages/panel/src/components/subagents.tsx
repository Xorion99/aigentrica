// «Agents as subagents» in the settings (F172-14): what the subagents use, whether the project has their files and, after
// a confirmation that lists them, the copy of the missing ones. The server works them out again when it writes
// (mcp/src/subagents.ts). Design, texts and accessibility: aigentrica-state docs/f172-subagent-design.md §2-§6.
import { CheckIcon, FilePlusIcon, TriangleAlertIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { CopyButton, Inline } from "@/components/common";
import { OFF } from "@/components/form-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useCatalog } from "@/hooks/use-panel";
import { post } from "@/lib/api";
import { serverLang, t } from "@/lib/i18n";
import { fableIn, type Value } from "@/lib/settings";
import type { ProjectSettingsView, SubagentsAdded } from "../../../mcp/src/settings-api.ts";

type Files = NonNullable<ProjectSettingsView["subagents"]["files"]>;

/** The plan's limits, and Fable's own if the squad has it; `squad` null while none is written. */
export function SubagentsUse({ squad }: { squad: Value }) {
  const f = t.subagentFiles;
  const { catalog } = useCatalog();
  const fable = catalog && typeof squad === "string" ? fableIn(catalog, squad) : [];
  return fable.length > 0 ? `${f.use} ${f.fable(fable)}` : f.use;
}

const LABEL = "text-label-sm text-muted-foreground";
const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

function FileList({ title, files }: { title: string; files: Files["missing"] }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p id={id} className={LABEL}>
        {title}
      </p>
      {/* It scrolls: reachable with the keyboard, with a name (A4). */}
      <div role="region" aria-labelledby={id} tabIndex={0} className="max-h-48 overflow-y-auto rounded-lg border px-3 py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <ul className="flex flex-col gap-1 text-body-sm">
          {files.map(({ id: agent, file }) => (
            <li key={file} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
              <span className="font-mono">{agent}</span>
              <span className="wrap-anywhere">{fileName(file)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** How a copy went; `reason` in the panel's language, null when every file was added. */
interface Result {
  added: number;
  total: number;
  reason: string | null;
}

function AddDialog({ open, name, files, reload, onClose, back }: { open: boolean; name: string; files: Files; reload: () => void; onClose: () => void; back: () => HTMLElement | null }) {
  const f = t.subagentFiles;
  // The list of the confirmation: the page reads the files again under the dialog.
  const [missing, setMissing] = useState(files.missing);
  const [result, setResult] = useState<Result | null>(null);
  const [writing, setWriting] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const done = result !== null && result.reason === null;

  const add = async () => {
    if (writing) return;
    setWriting(true);
    setResult(null);
    const reply = await post("/api/projects/subagents", {});
    setWriting(false);
    if (reply.status !== 200) return setResult({ added: 0, total: missing.length, reason: reply.text || t.noResponse });
    const { added, total, problem, settings } = reply.json as SubagentsAdded;
    setMissing(settings.subagents.files?.missing ?? []);
    setResult({ added, total, reason: problem });
    reload();
    // The end is read from the title; after a stop the focus stays on the button that tries again (A5).
    if (problem === null) title.current?.focus();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !writing && onClose()}>
      <DialogContent className="sm:max-w-lg" initialFocus={title} finalFocus={back}>
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1} className="wrap-anywhere outline-none">
            {done ? f.done(result.added, name) : f.title}
          </DialogTitle>
          <DialogDescription className="text-body-md wrap-anywhere">{done ? f.doneText : result ? name : `${name}. ${f.count(missing.length)}`}</DialogDescription>
        </DialogHeader>
        {result?.reason && (
          <Alert variant="destructive">
            <TriangleAlertIcon aria-hidden />
            <AlertTitle>{f.stopped(result.added, result.total)}</AlertTitle>
            <AlertDescription className="wrap-anywhere text-foreground!">
              <span lang={serverLang}>
                <Inline text={result.reason} />
              </span>
              {result.added > 0 && ` ${f.kept}`}
            </AlertDescription>
          </Alert>
        )}
        {!done && (
          <>
            <div className="flex min-w-0 flex-col gap-1">
              <p className={LABEL}>{f.folder}</p>
              <p className="rounded-lg border px-3 py-2 font-mono text-mono-sm wrap-anywhere">{files.folder}</p>
            </div>
            <FileList title={result ? f.left : f.list} files={missing} />
            <p className="text-body-sm">{f.safe}</p>
          </>
        )}
        <DialogFooter>
          {done ? (
            <Button variant="outline" onClick={onClose}>
              {t.close}
            </Button>
          ) : (
            <>
              <Button variant="outline" focusableWhenDisabled disabled={writing} className={OFF} onClick={onClose}>
                {t.cancel}
              </Button>
              <Button focusableWhenDisabled disabled={writing} className={OFF} onClick={() => void add()}>
                {writing && <Spinner aria-hidden />}
                {writing ? f.writing : result ? t.retry : f.confirm(missing.length)}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Under the entry when it is on: a note with what is missing, or a line that says all is there. */
export function SubagentFiles({ name, files, reload }: { name: string; files: Files; reload: () => void }) {
  const f = t.subagentFiles;
  const id = useId();
  // Each opening is a new dialog, with the list as it is then; it stays mounted to close with its movement.
  const [{ open, round }, setDialog] = useState({ open: false, round: 0 });
  const here = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const n = files.missing.length;
  // With the note gone, the choice in use of the same entry (A6).
  const back = () => (button.current?.isConnected ? button.current : (here.current?.closest("[data-entry]")?.querySelector<HTMLElement>('button[aria-pressed="true"]') ?? null));
  return (
    <div ref={here}>
      {n === 0 ? (
        <p className="flex items-center gap-1.5 text-body-sm">
          <CheckIcon aria-hidden className="size-4 shrink-0 text-ok" />
          {f.allThere}
        </p>
      ) : (
        <div role="group" aria-labelledby={id} className="flex gap-2.5 rounded-lg border px-3 py-2.5">
          <FilePlusIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1 text-body-sm">
            <p id={id} className="text-title-md font-medium">
              {f.missing(n)}
            </p>
            <p>{f.missingText(n)}</p>
            {files.linked ? (
              <>
                <p className="wrap-anywhere">
                  <Inline text={f.linked} />
                </p>
                <p className="my-1 w-full rounded-lg border px-3 py-2 font-mono text-mono-sm wrap-anywhere">{files.command}</p>
                <CopyButton text={files.command} />
              </>
            ) : (
              <Button ref={button} size="sm" aria-haspopup="dialog" className="mt-1" onClick={() => setDialog({ open: true, round: round + 1 })}>
                {f.open(n)}
              </Button>
            )}
          </div>
        </div>
      )}
      {round > 0 && <AddDialog key={round} open={open} name={name} files={files} reload={reload} onClose={() => setDialog({ open: false, round })} back={back} />}
    </div>
  );
}

// «Add project» (F151-06, F151-01 §1), since F177 a page of the Workspace, «#/workspace/add», in place of the Dialog. Two
// tabs, in the address: «Existing folder», the path written, checked by the server, then the real path it found, which is
// the only one registered (S151-05); «New project» (F161-06, new-project.tsx). The page never reads the disk: name and real
// path come from the server.
import { useEffect, useRef, useState } from "react";
import { foundTexts, NewProjectFields, NewProjectFound, useNewProject } from "@/components/new-project";
import { usePanelContext } from "@/components/panel-context";
import { adoptTerminals } from "@/components/terminals";
import { toast } from "@/components/toaster";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { keepFolder, keptFolder } from "@/lib/add-draft";
import { post } from "@/lib/api";
import { t } from "@/lib/i18n";
import { preparation, prepare } from "@/lib/preparation";
import { href, navigate, newProjectHref } from "@/lib/route";

interface Found {
  id: string;
  name: string;
  root: string;
  exists: boolean;
}
type Tab = "existing" | "new";

const HINT = "text-body-md text-muted-foreground";

/** The step after a check: its title takes the focus, so a second Enter registers nothing (A151-03). */
function StepTitle({ title, text }: { title: string; text: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="flex flex-col gap-1">
      <h2 ref={ref} tabIndex={-1} className="text-headline-md font-semibold outline-none">
        {title}
      </h2>
      <p className={HINT}>{text}</p>
    </div>
  );
}

/** «Existing folder»: the path, then the folder found. `start`: the page's title takes the focus, not the field. */
function ExistingFolder({ state, offline, onOpen }: { state: ReturnType<typeof useExisting>; offline: boolean; onOpen: (id: string) => void }) {
  const { input, path, setPath, found, error, busy } = state;
  const s = t.addProject;
  const errorId = "add-project-error";
  return (
    <>
      {!found ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void state.check();
          }}
          className="flex flex-col gap-4"
        >
          <p className={HINT}>{s.text}</p>
          <Field>
            <FieldLabel htmlFor="add-project-path">{s.label}</FieldLabel>
            <Input
              ref={input}
              id="add-project-path"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${errorId} add-project-hint` : "add-project-hint"}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="font-mono"
            />
            {/* A151-02: the error as text under the field, read through aria-describedby, without role="alert". */}
            {error && (
              <p id={errorId} className="text-body-sm text-destructive">
                {error}
              </p>
            )}
            <FieldDescription id="add-project-hint">{s.hint}</FieldDescription>
          </Field>
          <Button type="submit" className="self-start" disabled={busy !== "" || offline}>
            {busy === "checking" && <Spinner aria-hidden />}
            {busy === "checking" ? s.checking : s.check}
          </Button>
        </form>
      ) : (
        <>
          <StepTitle title={found.exists ? s.existsTitle : s.confirmTitle} text={found.exists ? s.existsText(found.name) : s.confirmText} />
          {/* A151-08: paths wrap, never cut, without horizontal scrolling. */}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body-sm">
            <dt className="eyebrow">{s.project}</dt>
            <dd className="break-words">{found.name}</dd>
            <dt className="eyebrow">{s.folder}</dt>
            <dd className="font-mono break-all">{found.root}</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy !== ""} onClick={() => state.back("")}>
              {s.change}
            </Button>
            {found.exists ? (
              <Button onClick={() => onOpen(found.id)}>{s.open}</Button>
            ) : (
              <Button focusableWhenDisabled disabled={busy !== "" || offline} onClick={() => void state.add(found)}>
                {busy === "adding" && <Spinner aria-hidden />}
                {busy === "adding" ? s.adding : s.add}
              </Button>
            )}
          </div>
        </>
      )}
      {/* A151-04: the wait announced without moving the focus. */}
      <p role="status" className="sr-only">
        {busy === "checking" ? s.checking : busy === "adding" ? s.adding : ""}
      </p>
    </>
  );
}

/** The steps of «Existing folder»; `onAdded` opens the project just registered. */
function useExisting(onAdded: (id: string, name: string) => void) {
  const [path, write] = useState(keptFolder);
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "checking" | "adding">("");
  const input = useRef<HTMLInputElement>(null);
  // An answer that arrives after a change of tab, a newer request or another page is not followed.
  const attempt = useRef(0);
  useEffect(() => () => void attempt.current++, []);

  const setPath = (text: string) => {
    write(text);
    keepFolder(text);
  };
  const stop = () => {
    attempt.current++;
    setBusy("");
  };
  /** Back to the path: the error under the field, the text written still there, the focus on the field (A151-02, A151-11). */
  const back = (text: string) => {
    setFound(null);
    setError(text);
    requestAnimationFrame(() => input.current?.focus());
  };
  const ask = async <T,>(step: "checking" | "adding", route: string, body: object, done: (json: T) => void) => {
    const n = ++attempt.current;
    setBusy(step);
    setError("");
    const reply = await post(route, body);
    if (n !== attempt.current) return;
    setBusy("");
    if (reply.status === 200 && reply.json) done(reply.json as T);
    // Changed, refused or not written: back to the path with the reason (F151-01 §1, step 6).
    else back((reply.status !== 0 && reply.status !== 200 && reply.text) || t.addProject.noAnswer);
  };
  const check = async () => (path.trim() ? ask<Found>("checking", "/api/projects/check", { path }, setFound) : back(t.addProject.empty));
  const add = (folder: Found) => ask<{ id: string }>("adding", "/api/projects/register", { root: folder.root }, ({ id }) => onAdded(id, folder.name));
  return { input, path, setPath, found, error, busy, stop, back, check, add };
}

export function AddProject() {
  const { route, panel, refresh, offline } = usePanelContext();
  const asked = route.params.get("tab");
  // With no project yet, most likely there is no folder either (F161-03 §2).
  const tab: Tab = asked === "new" || asked === "existing" ? asked : panel?.projects.length === 0 && !keptFolder() ? "new" : "existing";

  const finish = (id: string, name: string | null) => {
    keepFolder("");
    if (name) toast(t.ws.added(name));
    void refresh();
    navigate(href("overview", "", { project: id }));
  };
  const existing = useExisting(finish);
  // The room moves the focus to its title and opens the terminal (new-project-room.tsx).
  const created = useNewProject(() => navigate(newProjectHref()));

  const show = (next: Tab) => {
    existing.stop();
    created.stop();
    location.replace(href("workspace", "add", { tab: next }));
  };
  /** The project the form describes is in the registry: opening it ends its preparation (F161-01 §5). */
  const openCreated = (id: string) => {
    const kept = preparation();
    if (kept && kept.name === created.found?.form.name && kept.folder === created.found.form.folder) {
      adoptTerminals(id, kept.name);
      prepare(null);
    }
    finish(id, null);
  };
  /** The folder is already there with something in it: the same path, in the other tab. */
  const asExisting = (root: string) => {
    existing.setPath(root);
    show("existing");
    existing.back("");
  };
  const step = created.found;
  const texts = step && foundTexts(step, panel?.projects.find((p) => p.id === step.id)?.name ?? step.form.name);

  return (
    <Card className="max-w-2xl">
      <CardContent>
        <Tabs value={tab} onValueChange={(v) => show(v === "new" ? "new" : "existing")} className="min-w-0 gap-5">
          {/* On a step of its own the page asks one thing: the tabs come back with the form. */}
          {!(tab === "new" ? step : existing.found) && (
            <TabsList aria-label={t.addProject.title}>
              <TabsTrigger value="existing">{t.addProject.existingTab}</TabsTrigger>
              <TabsTrigger value="new">{t.addProject.newTab}</TabsTrigger>
            </TabsList>
          )}
          <TabsContent value="existing" className="flex flex-col gap-4">
            <ExistingFolder state={existing} offline={offline} onOpen={(id) => finish(id, null)} />
          </TabsContent>
          <TabsContent value="new" className="flex flex-col gap-4">
            {step && texts ? (
              <>
                <StepTitle key={step.kind} {...texts} />
                <NewProjectFound state={created} found={step} onOpen={() => openCreated(step.id)} />
              </>
            ) : (
              <>
                <p className={HINT}>{t.newProject.text}</p>
                <NewProjectFields state={created} offline={offline} asExisting={asExisting} />
              </>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

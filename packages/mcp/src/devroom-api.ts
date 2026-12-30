// F177-10: the routes /api/devroom/*, what the Dev Room reads of the project beside its terminals. One check for all of them,
// here: a paired browser, as for the terminal (SEC-177-01), because the panel's cookie alone reaches every port of 127.0.0.1
// while Claude Code's files are closed to the other users of the computer. The page sends ids and places in a file, never a
// path (SEC-177-02). Read only: the switch is an entry of the project's settings (settings-api.ts).
// Contract: aigentrica-state docs/f177-architettura.md §1.
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { listSessions, readMessages, readOutput, sessionFile, type DevSession } from "./conversation.ts";
import { send } from "./panel.ts";
import { resolveProject } from "./panel-api.ts";
import { ownSettings } from "./project-settings.ts";
import { otherSite, type TerminalService } from "./terminal.ts";
import { T } from "./texts/index.ts";

export interface ConversationView {
  /** The project's switch; null until the user answers. The sessions are read only when it is on (PRIV-177-06). */
  on: boolean | null;
  sessions: DevSession[];
}

type Reply = { status: number; result?: unknown; text?: string };
const Place = z.string().regex(/^\d{1,15}$/).transform(Number);
const MessagesQuery = z.object({ session: z.string().max(100), after: Place.optional(), before: Place.optional() });
const OutputQuery = z.object({ session: z.string().max(100), at: Place, id: z.string().min(1).max(200) });

async function answer(home: string, path: string, query: URLSearchParams): Promise<Reply> {
  const project = resolveProject(home, query.get("project"));
  if (!project) return { status: 404, text: T.panel.unknownProject };
  if (project.missing) return { status: 409, text: T.panel.folderMissing };
  const { root } = project;
  // Read at every request, so «off» holds from the next one.
  const on = ownSettings(home, project.id).conversation ?? null;
  if (path === "conversation") return { status: 200, result: { on, sessions: on ? await listSessions(root, home) : [] } satisfies ConversationView };
  const sent = Object.fromEntries(query);
  const asked = path === "messages" ? MessagesQuery.safeParse(sent) : path === "output" ? OutputQuery.safeParse(sent) : null;
  if (!asked) return { status: 404, text: T.panel.notFound };
  if (!asked.success) return { status: 400, text: T.panel.badRequest };
  if (!on) return { status: 403, text: T.devroom.off };
  const file = await sessionFile(root, asked.data.session, home);
  if (!file) return { status: 404, text: T.panel.notFound };
  const result = "at" in asked.data ? await readOutput(file, asked.data.at, asked.data.id) : await readMessages(file, root, asked.data);
  return result ? { status: 200, result } : { status: 404, text: T.panel.notFound };
}

/** Answers a request under /api/devroom/, already admitted by the panel (Host and panel cookie). */
export async function devroomRoute(home: string, terminal: Pick<TerminalService, "available" | "paired">, req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  if (otherSite(req)) return send(res, 403, T.panel.badOrigin);
  if (!terminal.available()) return send(res, 409, T.devroom.noTerminal);
  if (!terminal.paired(req)) return send(res, 403, T.terminal.notPaired);
  if (req.method !== "GET") return send(res, 404, T.panel.notFound);
  const { status, result, text } = await answer(home, url.pathname.slice("/api/devroom/".length), url.searchParams);
  if (result === undefined) send(res, status, text ?? T.panel.error);
  else send(res, status, JSON.stringify(result), "application/json; charset=utf-8");
}

// F158-09: the page's side of the hub: the messages it listens to, the opening of a terminal, the notice of an opening.
import { browserEnv, createHub, type FromHub, type OpenTerminal, type Port, type ToHub } from "./hub.ts";

type Kind = FromHub["t"];
type Message<K extends Kind> = Extract<FromHub, { t: K }>;
const listeners = new Map<Kind, Set<(message: never) => void>>();
/** The terminals asked for and not answered yet: the request, to send it again if the worker does not load (#104). */
const waiting = new Map<number, { message: ToHub; resolve: (reply: Message<"opened">) => void }>();
let port: MessagePort | null = null;
let heard = false;
let next = 1;

function receive({ data }: MessageEvent<FromHub>): void {
  heard = true;
  if (data.t === "opened") {
    waiting.get(data.n)?.resolve(data);
    waiting.delete(data.n);
  }
  listeners.get(data.t)?.forEach((listener) => listener(data as never));
}

/**
 * The hub is told of the page only once the page holds its lock: asked first, the hub would believe the page closed.
 * `again`: what the hub before this one never received.
 */
function join(to: MessagePort, again: readonly ToHub[] = []): void {
  port = to;
  to.onmessage = receive;
  const lock = `aigentrica-page-${crypto.randomUUID()}`;
  const hello = () => [{ t: "hello", lock } satisfies ToHub, ...again].forEach((message) => to.postMessage(message));
  if (!navigator.locks) return hello();
  void navigator.locks.request(lock, () => {
    hello();
    return new Promise(() => {});
  });
}

function here(): void {
  const { port1, port2 } = new MessageChannel();
  createHub(browserEnv)(port1 as unknown as Port);
  join(
    port2,
    [...waiting.values()].map(({ message }) => message),
  );
}

function start(): void {
  if (port) return;
  // ponytail: without a SharedWorker (or if its file does not load) each page keeps its own connections, as before F158.
  if (typeof SharedWorker === "undefined") return here();
  const worker = new SharedWorker(new URL("../hub-worker.ts", import.meta.url), { type: "module", name: "aigentrica" });
  worker.onerror = () => void (heard || here());
  join(worker.port);
}

/** Listens to one kind of message; the first listener starts the connections. Gives what stops listening. */
export function onHub<K extends Kind>(kind: K, listener: (message: Message<K>) => void): () => void {
  const set = listeners.get(kind) ?? new Set();
  listeners.set(kind, set);
  set.add(listener as (message: never) => void);
  start();
  return () => void set.delete(listener as (message: never) => void);
}

const send = (message: ToHub) => port?.postMessage(message);

/** Opens a terminal of this page: its output then arrives as «term» and «exit». */
export function openTerm(key: string, body: OpenTerminal): Promise<Message<"opened">> {
  start();
  const n = next++;
  return new Promise((resolve) => {
    const message: ToHub = { t: "open", n, key, body };
    waiting.set(n, { message, resolve });
    send(message);
  });
}

/** The notice for `project` was used or closed here: the other pages take theirs away. */
export const noticeTaken = (project: string): void => send({ t: "taken", project });

/** Tells the panel that this page shows the notice. Not post(): the server's schema refuses the project it adds. */
export const noticeSeen = (id: string): void => void fetch("/api/panel/seen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => {});

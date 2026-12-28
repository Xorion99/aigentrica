// #104: the worker's file does not load after the page has already asked for a terminal: the request must still get its
// answer. A browser with only what the module uses.
import assert from "node:assert/strict";
import { test } from "node:test";

test("#104: a terminal asked for before the worker fails to load is opened once by the page's own connections", async () => {
  let worker: { port: unknown; onerror: (() => void) | null } | undefined;
  const opened: unknown[] = [];
  class Port {
    other: Port | undefined;
    onmessage: ((event: { data: unknown }) => void) | null = null;
    postMessage(data: unknown) {
      queueMicrotask(() => this.other?.onmessage?.({ data }));
    }
  }
  const fake = {
    // `new` on a function that returns an object gives that object.
    SharedWorker: function () {
      return (worker = { port: new Port(), onerror: null });
    },
    MessageChannel: class {
      port1 = new Port();
      port2 = new Port();
      constructor() {
        this.port1.other = this.port2;
        this.port2.other = this.port1;
      }
    },
    EventSource: class {
      readyState = 1;
      url: string;
      constructor(url: string) {
        this.url = url;
      }
      addEventListener(type: string, listener: (event: { data: string }) => void) {
        if (type === "hello" && this.url.includes("/stream")) queueMicrotask(() => listener({ data: '{"stream":"s1"}' }));
      }
    },
    navigator: {},
    fetch: async (_: string, init: { body: string }) => {
      opened.push(JSON.parse(init.body));
      return new Response('{"id":"t1"}', { status: 201 });
    },
  };
  for (const [name, value] of Object.entries(fake)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const { openTerm } = await import("./hub-client.ts");
  const answer = openTerm("k", { project: "p", shell: "zsh", cols: 80, rows: 24 });
  worker!.onerror!();
  const reply = await Promise.race([answer, new Promise<null>((resolve) => setTimeout(resolve, 500, null))]);
  assert.deepEqual(reply, { t: "opened", n: 1, status: 201, id: "t1", text: "" });
  await openTerm("k", { project: "p", shell: "zsh", cols: 90, rows: 24 });
  assert.deepEqual(opened.map((body) => (body as { cols: number }).cols), [80, 90], "each one asked for once");
});

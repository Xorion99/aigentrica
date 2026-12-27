// The Markdown of the package's own texts (F167-12, F167-13): the changelog and the agents' instructions. It becomes data
// that the page draws as elements, never HTML.
// ponytail: only what those files use (headings, flat lists, paragraphs, code blocks; `code`, bold, https links). Anything
// else stays as it is written; the tests fail if the files start using more.

export type Inline = string | { code: string } | { bold: Inline[] } | { text: string; url: string };
export type Block = { kind: "heading"; content: Inline[] } | { kind: "text"; content: Inline[] } | { kind: "code"; text: string } | { kind: "list"; ordered: boolean; items: Inline[][] };

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g;

export function inline(text: string): Inline[] {
  const parts: Inline[] = [];
  let from = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > from) parts.push(text.slice(from, m.index));
    parts.push(m[1] ? { code: m[1] } : m[2] ? { bold: inline(m[2]) } : { text: m[3]!, url: m[4]! });
    from = m.index + m[0].length;
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

export function blocks(markdown: string): Block[] {
  const out: Block[] = [];
  const lines = markdown.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.startsWith("```")) {
      const end = lines.indexOf("```", i + 1);
      const stop = end < 0 ? lines.length : end;
      out.push({ kind: "code", text: lines.slice(i + 1, stop).join("\n") });
      i = stop;
      continue;
    }
    const heading = /^#{1,6} (.+)$/.exec(line);
    const item = /^(?:[-*]|(\d+)\.) (.+)$/.exec(line);
    if (heading) out.push({ kind: "heading", content: inline(heading[1]!) });
    else if (item) {
      const ordered = item[1] !== undefined;
      const last = out.at(-1);
      // A blank line between two items does not start a new list.
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(inline(item[2]!));
      else out.push({ kind: "list", ordered, items: [inline(item[2]!)] });
    } else if (line.trim()) out.push({ kind: "text", content: inline(line) });
  }
  return out;
}

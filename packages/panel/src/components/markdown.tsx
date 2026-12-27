// The package's Markdown as elements (F167-12, F167-13): the text is never inserted as HTML.
import { Fragment } from "react";
import { t } from "@/lib/i18n";
import { blocks, type Inline } from "@/lib/markdown";
import { cn } from "@/lib/utils";

function Parts({ parts }: { parts: readonly Inline[] }) {
  return parts.map((p, i) =>
    typeof p === "string" ? (
      <Fragment key={i}>{p}</Fragment>
    ) : "code" in p ? (
      <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
        {p.code}
      </code>
    ) : "bold" in p ? (
      <strong key={i} className="font-semibold">
        <Parts parts={p.bold} />
      </strong>
    ) : (
      <a key={i} href={p.url} target="_blank" rel="noreferrer">
        {p.text}
        <span className="sr-only"> {t.app.newTab}</span>
      </a>
    ),
  );
}

/** Its headings are h4: it always sits in an accordion whose items are h3 (A9, A11). */
export function Markdown({ text, lang, className }: { text: string; lang?: string; className?: string }) {
  return (
    <div lang={lang} className={cn("flex flex-col gap-2 text-body-md break-words", className)}>
      {blocks(text).map((b, i) => {
        if (b.kind === "heading")
          return (
            <h4 key={i} className="font-medium not-first:mt-2">
              <Parts parts={b.content} />
            </h4>
          );
        if (b.kind === "code")
          return (
            <pre key={i} className="rounded-md bg-muted p-3 font-mono text-mono-sm whitespace-pre-wrap">
              {b.text}
            </pre>
          );
        if (b.kind === "text")
          return (
            <p key={i} className="mb-0!">
              <Parts parts={b.content} />
            </p>
          );
        const List = b.ordered ? "ol" : "ul";
        return (
          <List key={i} className={cn("flex flex-col gap-1.5 pl-5", b.ordered ? "list-decimal" : "list-disc")}>
            {b.items.map((item, at) => (
              <li key={at}>
                <Parts parts={item} />
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}

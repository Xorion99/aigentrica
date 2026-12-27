// A design request outside the studio (F169, R49): what it asks in words and the address that opens the studio on it.
import type { DesignView } from "../../../mcp/src/design.ts";
import { t } from "./i18n.ts";
import type { PanelQuestion } from "./model.ts";
import { studioHref } from "./route.ts";

/** What a request asks, in a few words; the names of design/ when it is read, else the ids. */
export function requestTitle(list: readonly DesignView[], question: PanelQuestion): string {
  const d = question.design;
  if (!d) return question.header || question.question;
  const view = list.find((v) => v.id === d.project);
  const design = view && "design" in view ? view.design : undefined;
  if (d.action === "review") return t.design.studio.requests.review(d.revision, design?.screens[d.screen]?.name ?? d.screen);
  return t.design.studio.requests[d.action](design?.name ?? d.project);
}

/** The notice of a new request, with who asks. */
export function requestNotice(list: readonly DesignView[], question: PanelQuestion, agent: string): string {
  const title = requestTitle(list, question);
  return question.design?.action === "review" ? t.devroom.noticeReview(agent, title) : t.devroom.noticeRequest(agent, title);
}

/** The studio at full window on a request: its tab, its form and, for a review, its screen. `canvas` is the Dev Room's, kept for the return. */
export function requestHref({ id, design: d }: PanelQuestion, canvas = ""): string {
  return studioHref({ canvas, tab: "approve", ask: id, ...(d && { design: d.project }), ...(d?.action === "review" && { screen: d.screen, rev: String(d.revision) }) });
}

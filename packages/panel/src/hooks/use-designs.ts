import { useEffect, useRef } from "react";
import type { DesignView } from "../../../mcp/src/design.ts";
import { usePanelContext } from "@/components/panel-context";
import { useResource } from "@/hooks/use-panel";

/**
 * The design projects. F131-06: when design/ changes (the state is read at every server change and every 10 s in view)
 * they are read again; selection, zoom and pan live in the address and in memory, so they stay.
 */
export function useDesigns() {
  const { state, project } = usePanelContext();
  // Without a project (F161-07, «New project») there are no designs to ask for.
  const designs = useResource<DesignView[]>("/api/design", project !== "");
  const { reload } = designs;
  const designAt = state?.designAt;
  const seenAt = useRef(designAt);
  useEffect(() => {
    if (designAt === undefined || designAt === seenAt.current) return;
    if (seenAt.current !== undefined) reload();
    seenAt.current = designAt;
  }, [designAt, reload]);
  return designs;
}

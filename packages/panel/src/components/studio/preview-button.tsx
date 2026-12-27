import { ExpandIcon } from "lucide-react";
import { usePanelContext } from "@/components/panel-context";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { t } from "@/lib/i18n";
import { navigate, previewHref } from "@/lib/route";

/** «Full view» (F169, R55): on the canvas, where a narrow one leaves only the icon, and beside «Design Studio» with the terminals maximised. */
export function PreviewButton() {
  const { route } = usePanelContext();
  return (
    <Tooltip>
      <TooltipTrigger render={<Button id="preview-open" variant="outline" size="sm" className="bg-background!" aria-label={t.app.previewName} onClick={() => navigate(previewHref(route))} />}>
        <ExpandIcon aria-hidden />
        <span className="@max-[32rem]:hidden">{t.app.preview}</span>
      </TooltipTrigger>
      <TooltipContent>{t.app.previewName}</TooltipContent>
    </Tooltip>
  );
}

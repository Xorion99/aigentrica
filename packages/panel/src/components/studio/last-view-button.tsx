import { PanelBottomOpenIcon } from "lucide-react";
import { usePanelContext } from "@/components/panel-context";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { navigate, previewHref } from "@/lib/route";

/** «See the last view» (F177, RQ7), in the Dev Room's header beside «Design Studio»: what the studio last showed, from the bottom. */
export function LastViewButton() {
  const { route } = usePanelContext();
  return (
    <Button id="preview-open" variant="outline" size="sm" onClick={() => navigate(previewHref(route))}>
      <PanelBottomOpenIcon aria-hidden data-icon="inline-start" />
      {t.app.lastView}
    </Button>
  );
}

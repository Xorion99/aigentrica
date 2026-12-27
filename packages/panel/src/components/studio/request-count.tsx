import { Badge } from "@/components/ui/badge";

/** The number of open design requests, in the studio's pink; nothing at zero. `hidden` where the name already says it. */
export const RequestCount = ({ n, hidden }: { n: number; hidden?: boolean }) =>
  n > 0 ? (
    <Badge key={n} aria-hidden={hidden} className="h-4.5 min-w-4.5 bg-studio px-1 text-background tabular-nums animate-in zoom-in-50">
      {n}
    </Badge>
  ) : null;

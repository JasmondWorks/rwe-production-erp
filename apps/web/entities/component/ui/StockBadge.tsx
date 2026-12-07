import { Badge } from "@/shared/ui/badge";

/**
 * On-hand against the reorder level. "Low" means at or below, matching the
 * API's isLow, so the badge and the dashboard never disagree.
 */
export function StockBadge({ onHand, isLow }: { onHand: number; isLow: boolean }) {
  if (onHand === 0) return <Badge variant="destructive">Out of stock</Badge>;
  if (isLow) return <Badge variant="warning">Low</Badge>;
  return <Badge>OK</Badge>;
}

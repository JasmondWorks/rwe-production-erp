import { Badge } from "@/shared/ui/badge";

type Status = "DRAFT" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

const config: Record<Status, { label: string; variant: "default" | "info" | "secondary" | "outline" }> = {
  DRAFT: { label: "Draft", variant: "outline" },
  IN_PROGRESS: { label: "In progress", variant: "info" },
  COMPLETED: { label: "Completed", variant: "default" },
  CANCELLED: { label: "Cancelled", variant: "secondary" },
};

export function RunStatusBadge({ status }: { status: Status }) {
  const { label, variant } = config[status];
  return <Badge variant={variant}>{label}</Badge>;
}

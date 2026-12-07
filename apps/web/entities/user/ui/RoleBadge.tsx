import { ROLE_LABELS, type Role } from "@/shared/config/roles";
import { Badge } from "@/shared/ui/badge";

const variants: Record<Role, "default" | "secondary" | "info"> = {
  ADMIN: "default",
  STORE: "info",
  PRODUCTION: "secondary",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <Badge variant={variants[role]} className={className}>
      {ROLE_LABELS[role]}
    </Badge>
  );
}

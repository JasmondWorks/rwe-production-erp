import { cn } from "@/shared/lib/utils";

export interface UserAvatarProps {
  name: string;
  size?: number;
  className?: string;
}

/** Initials only — the API's user shape carries no avatar in the MVP. */
export function UserAvatar({ name, size = 32, className }: UserAvatarProps) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        "bg-accent-tint text-caption font-semibold text-accent",
        className,
      )}
    >
      {initials}
    </span>
  );
}

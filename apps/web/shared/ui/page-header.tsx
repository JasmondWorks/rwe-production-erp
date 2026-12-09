import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { H1, Muted } from "./typography";

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  badge?: ReactNode;
  titleClassName?: string;
  className?: string;
}

/**
 * Unified header for every ERP workspace view: optional return link, sharp
 * title + optional inline status badge, constrained description, and actions.
 */
export function PageHeader({
  title,
  description,
  backHref,
  backLabel,
  actions,
  badge,
  titleClassName,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 border-b border-card-line pb-5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {backHref && backLabel ? (
          <Link
            href={backHref}
            className="mb-2 inline-flex items-center gap-1 text-caption font-medium text-text-3 transition-colors hover:text-text-1"
          >
            <ChevronLeft className="size-3.5" aria-hidden />
            {backLabel}
          </Link>
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5">
          <H1 className={cn("text-h3 md:text-h2", titleClassName)}>{title}</H1>
          {badge}
        </div>

        {description ? (
          <Muted className="mt-1 max-w-2xl text-body-sm text-text-2">{description}</Muted>
        ) : null}
      </div>

      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

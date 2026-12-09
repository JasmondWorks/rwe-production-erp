"use client";

import Link from "next/link";
import { ArrowRight, Factory, FolderTree, Truck, Users, Wrench } from "lucide-react";
import type { ComponentType } from "react";

import { useAuth } from "@/shared/auth/AuthProvider";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";
import { Card } from "@/shared/ui/card";
import { H1, H3, Muted } from "@/shared/ui/typography";

interface SetupLink {
  href: string;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
}

/**
 * Master data changes rarely, so it sits one level down rather than competing
 * with the two daily flows for space in the sidebar.
 */
const LINKS: readonly SetupLink[] = [
  {
    href: ROUTES.CATEGORIES,
    label: "Categories",
    description: "How components are grouped — capacitors, resistors, microcontrollers.",
    icon: FolderTree,
  },
  {
    href: ROUTES.MANUFACTURERS,
    label: "Manufacturers",
    description: "Who MADE a part. A bag traces back to one of these.",
    icon: Factory,
  },
  {
    href: ROUTES.SUPPLIERS,
    label: "Suppliers",
    description: "Who SOLD it to us. Distinct from the manufacturer.",
    icon: Truck,
  },
  {
    href: ROUTES.PRODUCTS,
    label: "Products & BOM",
    description: "What you build, and how much of each component one unit needs.",
    icon: Wrench,
  },
  {
    href: ROUTES.USERS,
    label: "Users",
    description: "Invite-only access. New users get a one-time temporary password.",
    icon: Users,
  },
];

export default function Setup() {
  const { role } = useAuth();
  const visible = role ? LINKS.filter((link) => roleCanAccess(role, link.href)) : [];

  return (
    <section className="flex flex-col gap-6">
      <div>
        <H1 className="text-card-title">Setup</H1>
        <Muted>
          The master data the two daily flows depend on. Manufacturers and
          suppliers can also be created while logging a bag, so this is where
          you tidy them up rather than where you must start.
        </Muted>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((link) => {
          const Icon = link.icon;
          return (
            <Link key={link.href} href={link.href} className="group">
              <Card className="h-full gap-2 transition-colors hover:border-card-line-strong hover:bg-card-hover">
                <div className="flex items-center gap-2">
                  <Icon className="size-4 text-accent" aria-hidden />
                  <H3 className="text-body">{link.label}</H3>
                  <ArrowRight className="ml-auto size-4 text-text-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </div>
                <Muted>{link.description}</Muted>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

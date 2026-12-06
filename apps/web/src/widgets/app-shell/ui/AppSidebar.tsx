'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ROUTES } from '@/shared/config/routes';
import { canViewRoute, type Role } from '@/shared/config/roles';
import { cn } from '@/shared/utils/cn';

interface NavItem {
  href: string;
  label: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: ROUTES.DASHBOARD, label: 'Dashboard' },
  { href: ROUTES.COMPONENTS, label: 'Components' },
  { href: ROUTES.STOCK, label: 'Stock' },
  { href: ROUTES.RECEIPTS, label: 'Receipts' },
  { href: ROUTES.BATCHES, label: 'Batches' },
  { href: ROUTES.SHIPMENTS, label: 'Shipments' },
  { href: ROUTES.PRODUCTS, label: 'Products' },
  { href: ROUTES.SUPPLIERS, label: 'Suppliers' },
  { href: ROUTES.DISTRIBUTORS, label: 'Distributors' },
  { href: ROUTES.TRACE, label: 'Trace' },
  { href: ROUTES.USERS, label: 'Users' },
];

/** Navigation filtered by role (FFR-03). A hint only — the API still enforces. */
export function AppSidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const visible = NAV_ITEMS.filter((item) => canViewRoute(role, item.href));

  return (
    <nav
      aria-label="Main navigation"
      className="flex gap-1 overflow-x-auto border-b border-border px-4 py-2 md:w-56 md:shrink-0 md:flex-col md:overflow-visible md:border-r md:border-b-0 md:px-3 md:py-4"
    >
      {visible.map((item) => {
        const isActive =
          item.href === ROUTES.DASHBOARD
            ? pathname === ROUTES.DASHBOARD
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'shrink-0 rounded-md px-3 py-2 text-sm transition-colors',
              isActive
                ? 'bg-brand-primaryVeryLight font-medium text-brand-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

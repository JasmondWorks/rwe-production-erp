import { requireUser } from '@/entities/user/server';
import { ROLE_LABELS } from '@/shared/config/roles';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const user = await requireUser();

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">
          Welcome back, {user.name.split(' ')[0]}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as {ROLE_LABELS[user.role]}.
        </p>
      </div>

      {/*
        M4 fills these with the real cards: low stock, draft batches, recent
        receipts and shipments, finished goods (FFR-16).
      */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {['Low stock', 'Draft batches', 'Recent receipts', 'Recent shipments'].map(
          (title) => (
            <div key={title} className="card-surface p-4">
              <p className="text-sm font-medium text-foreground">{title}</p>
              <p className="mt-2 text-sm text-muted-foreground">Arrives with M2–M4.</p>
            </div>
          ),
        )}
      </div>
    </section>
  );
}

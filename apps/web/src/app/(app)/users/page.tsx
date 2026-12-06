import { requireRole } from '@/entities/user/server';
import { CreateUserForm, UserList } from '@/features/users';

export const metadata = { title: 'Users' };

export default async function UsersPage() {
  await requireRole('ADMIN');

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Users</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Access is invite-only. Create an account here and share the temporary
          password directly with the person.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[20rem_1fr]">
        <div className="card-surface p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">Add a user</h2>
          <CreateUserForm />
        </div>

        <div>
          <h2 className="mb-4 text-sm font-semibold text-foreground">All users</h2>
          <UserList />
        </div>
      </div>
    </section>
  );
}

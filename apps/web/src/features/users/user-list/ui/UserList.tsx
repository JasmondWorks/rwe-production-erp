'use client';

import { RoleBadge, UserAvatar, useUsers } from '@/entities/user';
import { Alert, Button, Spinner } from '@/shared/ui';

export function UserList() {
  const { users, meta, isLoading, isError, refetch } = useUsers({ limit: 50 });

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }

  if (isError) {
    return (
      <Alert variant="error" title="Could not load users">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-2"
          onClick={() => void refetch()}
        >
          Retry
        </Button>
      </Alert>
    );
  }

  if (users.length === 0) {
    return <Alert variant="info">No users yet.</Alert>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <caption className="sr-only">All users</caption>
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th scope="col" className="px-3 py-2 font-medium">Name</th>
              <th scope="col" className="px-3 py-2 font-medium">Email</th>
              <th scope="col" className="px-3 py-2 font-medium">Role</th>
              <th scope="col" className="px-3 py-2 font-medium">Status</th>
              <th scope="col" className="px-3 py-2 font-medium">Last sign-in</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-border last:border-0">
                <td className="px-3 py-2">
                  <span className="flex items-center gap-2">
                    <UserAvatar name={user.name} size={24} />
                    <span className="text-foreground">{user.name}</span>
                  </span>
                </td>
                <td className="px-3 py-2 text-muted-foreground">{user.email}</td>
                <td className="px-3 py-2">
                  <RoleBadge role={user.role} />
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  {user.isActive ? 'Active' : 'Deactivated'}
                  {user.mustChangePassword ? ' · password pending' : ''}
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  {user.lastLoginAt
                    ? new Date(user.lastLoginAt).toLocaleString()
                    : 'Never'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta ? (
        <p className="text-sm text-muted-foreground">
          {meta.total} user{meta.total === 1 ? '' : 's'}
        </p>
      ) : null}
    </div>
  );
}

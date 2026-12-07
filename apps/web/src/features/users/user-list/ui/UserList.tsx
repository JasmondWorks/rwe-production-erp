'use client';

import { RoleBadge, UserAvatar, useUsers, type User } from '@/entities/user';
import { Badge, DataTable, type DataTableColumn } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/format';

const columns: readonly DataTableColumn<User>[] = [
  {
    key: 'name',
    header: 'Name',
    cell: (user) => (
      <span className="flex items-center gap-2">
        <UserAvatar name={user.name} size={24} />
        <span>{user.name}</span>
      </span>
    ),
  },
  {
    key: 'email',
    header: 'Email',
    cell: (user) => <span className="text-muted-foreground">{user.email}</span>,
  },
  { key: 'role', header: 'Role', cell: (user) => <RoleBadge role={user.role} /> },
  {
    key: 'status',
    header: 'Status',
    cell: (user) =>
      !user.isActive ? (
        <Badge variant="cancelled">Deactivated</Badge>
      ) : user.mustChangePassword ? (
        <Badge variant="draft">Password pending</Badge>
      ) : (
        <Badge variant="completed">Active</Badge>
      ),
  },
  {
    key: 'lastLoginAt',
    header: 'Last sign-in',
    cell: (user) => (
      <span className="text-muted-foreground">
        {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never'}
      </span>
    ),
  },
];

export function UserList() {
  const { users, meta, isLoading, isError, refetch } = useUsers({ limit: 50 });

  return (
    <DataTable
      caption="All users"
      columns={columns}
      rows={users}
      rowKey={(user) => user.id}
      isLoading={isLoading}
      isError={isError}
      onRetry={() => void refetch()}
      emptyTitle="No users yet"
      emptyDescription="Create the first account using the form alongside."
      footer={
        meta ? (
          <p className="text-sm text-muted-foreground">
            <span className="numeric">{meta.total}</span> user
            {meta.total === 1 ? '' : 's'}
          </p>
        ) : null
      }
    />
  );
}

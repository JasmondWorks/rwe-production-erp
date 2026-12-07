"use client";

import { Search } from "lucide-react";

import { RoleBadge, UserAvatar, type User } from "@/entities/user";
import { formatDateTime } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { InputGroup } from "@/shared/ui/input-group";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";

import { useUserList } from "../model/useUserList";

const columns: readonly TableColumn<User>[] = [
  {
    key: "name",
    header: "Name",
    cell: (user) => (
      <span className="flex items-center gap-2">
        <UserAvatar name={user.name} size={26} />
        <span>{user.name}</span>
      </span>
    ),
  },
  {
    key: "email",
    header: "Email",
    cell: (user) => <span className="text-text-2">{user.email}</span>,
  },
  { key: "role", header: "Role", cell: (user) => <RoleBadge role={user.role} /> },
  {
    key: "status",
    header: "Status",
    cell: (user) =>
      !user.isActive ? (
        <Badge variant="secondary">Deactivated</Badge>
      ) : user.mustChangePassword ? (
        <Badge variant="warning">Password pending</Badge>
      ) : (
        <Badge>Active</Badge>
      ),
  },
  {
    key: "lastLoginAt",
    header: "Last sign-in",
    cell: (user) => (
      <span className="text-text-2">
        {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}
      </span>
    ),
  },
];

export function UserList() {
  const {
    users,
    meta,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    search,
    setSearch,
    setPage,
  } = useUserList();

  return (
    <div className="flex flex-col gap-4">
      <InputGroup
        label="Search"
        placeholder="Name or email"
        iconLeft={<Search className="size-4" />}
        value={search}
        onValueChange={setSearch}
        className="max-w-xs"
      />

      <Table
        caption="Users"
        columns={columns}
        rows={users}
        rowKey={(user) => user.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error ?? undefined}
        onRetry={() => void refetch()}
        emptyTitle="No users match"
        emptyDescription="Try a different search, or add the first account."
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} isLoading={isFetching} />
          ) : null
        }
      />
    </div>
  );
}

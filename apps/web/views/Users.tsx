import { CreateUserModal, UserList } from "@/features/users";
import { PageHeader } from "@/shared/ui/page-header";

export default function Users() {
  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Users"
        description="Access is invite-only. A temporary password is shown once when an account is created."
        actions={<CreateUserModal />}
      />

      <UserList />
    </section>
  );
}

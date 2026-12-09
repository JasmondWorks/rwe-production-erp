import { CreateUserModal, UserList } from "@/features/users";
import { H1, Muted } from "@/shared/ui/typography";

export default function Users() {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <H1 className="text-h3 md:text-h2">Users</H1>
          <Muted>
            Access is invite-only. A temporary password is shown once when an
            account is created.
          </Muted>
        </div>
        <CreateUserModal />
      </div>

      <UserList />
    </section>
  );
}

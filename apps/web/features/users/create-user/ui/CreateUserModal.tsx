"use client";

import { Controller } from "react-hook-form";
import { Plus } from "lucide-react";

import { ROLE_LABELS } from "@/shared/config/roles";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";

import { useCreateUserForm } from "../model/useCreateUserForm";
import { TemporaryPasswordNotice } from "./TemporaryPasswordNotice";

const ROLE_OPTIONS = (["ADMIN", "STORE", "PRODUCTION"] as const).map((role) => ({
  value: role,
  label: ROLE_LABELS[role],
}));

export function CreateUserModal() {
  const {
    form,
    onSubmit,
    isSubmitting,
    issued,
    dismissIssued,
    isOpen,
    open,
    close,
  } = useCreateUserForm();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = form;

  return (
    <>
      <Button size="sm" onClick={open}>
        <Plus />
        Add user
      </Button>

      {issued ? (
        <TemporaryPasswordNotice
          name={issued.user.name}
          temporaryPassword={issued.temporaryPassword}
          onDismiss={dismissIssued}
        />
      ) : null}

      <Modal
        isOpen={isOpen}
        onClose={close}
        title="Add a user"
        subtitle="Access is invite-only. A temporary password is issued once."
        cancelText="Cancel"
        confirmText={isSubmitting ? "Creating…" : "Create user"}
        isConfirmDisabled={isSubmitting}
        onConfirm={handleSubmit(onSubmit)}
        onCancel={() => form.reset()}
      >
        {/* The form element still wraps the fields so Enter submits. */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          {errors.root?.message ? (
            <Alert variant="destructive">
              <AlertDescription>{errors.root.message}</AlertDescription>
            </Alert>
          ) : null}

          <InputGroup
            label="Full name"
            error={errors.name?.message}
            {...register("name")}
          />

          <InputGroup
            label="Email address"
            type="email"
            error={errors.email?.message}
            {...register("email")}
          />

          {/* `select` does not emit a real DOM event, so it needs a Controller.
              register() would appear to work and submit undefined. */}
          <Controller
            control={control}
            name="role"
            render={({ field, fieldState }) => (
              <InputGroup
                label="Role"
                type="select"
                options={ROLE_OPTIONS}
                value={field.value}
                onValueChange={field.onChange}
                name={field.name}
                error={fieldState.error?.message}
              />
            )}
          />
        </form>
      </Modal>
    </>
  );
}

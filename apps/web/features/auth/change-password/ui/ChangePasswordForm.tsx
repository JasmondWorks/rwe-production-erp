"use client";

import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";

import { useChangePassword } from "../model/useChangePassword";

export function ChangePasswordForm({ isForced = false }: { isForced?: boolean }) {
  const { form, onSubmit, isSubmitting } = useChangePassword();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;

  return (
    <form
      onSubmit={handleSubmit(onSubmit, (invalid) => {
        if (process.env.NODE_ENV !== "production") {
          console.warn("validation failed:", invalid);
        }
      })}
      noValidate
      className="flex w-full flex-col gap-4"
    >
      {isForced ? (
        <Alert variant="warning">
          <AlertTitle>Choose a new password</AlertTitle>
          <AlertDescription>
            Your account was set up with a temporary password. Pick your own before
            continuing.
          </AlertDescription>
        </Alert>
      ) : null}

      {errors.root?.message ? (
        <Alert variant="destructive">
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      ) : null}

      <InputGroup
        label="Current password"
        type="password"
        autoComplete="current-password"
        autoFocus
        error={errors.currentPassword?.message}
        {...register("currentPassword")}
      />

      <InputGroup
        label="New password"
        type="password"
        autoComplete="new-password"
        isPasswordValidationEnabled
        helpText="At least 10 characters, and different from your current one."
        error={errors.newPassword?.message}
        {...register("newPassword")}
      />

      <Button type="submit" isLoading={isSubmitting} className="mt-2">
        {isSubmitting ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}

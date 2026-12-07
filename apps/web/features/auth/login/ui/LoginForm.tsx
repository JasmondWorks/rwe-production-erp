"use client";

import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";

import { useLogin } from "../model/useLogin";

export function LoginForm() {
  const { form, onSubmit, isSubmitting } = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;

  return (
    <form
      onSubmit={handleSubmit(onSubmit, (invalid) => {
        // A required field with no visible error slot looks exactly like a
        // dead button.
        if (process.env.NODE_ENV !== "production") {
          console.warn("validation failed:", invalid);
        }
      })}
      noValidate
      className="flex w-full flex-col gap-4"
    >
      {errors.root?.message ? (
        <Alert variant="destructive">
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      ) : null}

      <InputGroup
        label="Email address"
        type="email"
        autoComplete="email"
        autoFocus
        placeholder="you@company.com"
        error={errors.email?.message}
        {...register("email")}
      />

      <InputGroup
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />

      <Button type="submit" isLoading={isSubmitting} className="mt-2">
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

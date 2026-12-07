"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { loginAction } from "@/entities/user/api/user.actions";
import { useServerActionMutation } from "@/shared/api/server-action-hooks";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROUTES } from "@/shared/config/routes";
import { toSafeRedirect } from "@/shared/lib/utils";

import { loginSchema, type LoginValues } from "../schema";

export function useLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useServerActionMutation(loginAction);

  const onSubmit = async (values: LoginValues) => {
    try {
      const user = await mutation.mutateAsync(values);
      // Seed identity so the shell renders without waiting for a reload.
      setUser(user);

      if (user.mustChangePassword) {
        router.replace(ROUTES.CHANGE_PASSWORD);
        return;
      }

      router.replace(toSafeRedirect(searchParams.get("next"), ROUTES.DASHBOARD));
      router.refresh();
    } catch (error) {
      // Server-side field errors go onto the field, not only into a toast —
      // a toast disappears and the user cannot see what to fix.
      form.setError("root", {
        message: error instanceof Error ? error.message : "Could not sign you in.",
      });
    }
  };

  return { form, onSubmit, isSubmitting: mutation.isPending };
}

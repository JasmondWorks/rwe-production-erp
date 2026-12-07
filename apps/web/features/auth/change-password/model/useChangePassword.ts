"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { changePasswordAction } from "@/entities/user/api/user.actions";
import { useServerActionMutation } from "@/shared/api/server-action-hooks";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROUTES } from "@/shared/config/routes";
import { useToast } from "@/shared/ui/toast";

import { changePasswordSchema, type ChangePasswordValues } from "../schema";

export function useChangePassword() {
  const router = useRouter();
  const { refresh } = useAuth();
  const { toast } = useToast();

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  const mutation = useServerActionMutation(changePasswordAction);

  const onSubmit = async (values: ChangePasswordValues) => {
    try {
      await mutation.mutateAsync(values);
      // The gate is released by mustChangePassword flipping, so identity must
      // be re-read before navigating.
      await refresh();
      toast.success("Password changed");
      router.replace(ROUTES.DASHBOARD);
      router.refresh();
    } catch {
      const message = mutation.error?.message ?? "Could not change your password.";
      if (mutation.error?.code === "INVALID_CURRENT_PASSWORD") {
        form.setError("currentPassword", { message });
        return;
      }
      form.setError("root", { message });
    }
  };

  return { form, onSubmit, isSubmitting: mutation.isPending };
}

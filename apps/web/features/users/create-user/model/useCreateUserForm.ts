"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useCreateUser, type User } from "@/entities/user";
import { useToast } from "@/shared/ui/toast";

import { createUserSchema, type CreateUserValues } from "../schema";

interface IssuedCredential {
  user: User;
  temporaryPassword: string;
}

export function useCreateUserForm() {
  const { createUser, isCreating } = useCreateUser();
  const { toast } = useToast();

  // Component state, never the query cache: the temporary password is returned
  // once and must not be refetchable or persisted (FR-AUTH-07).
  const [issued, setIssued] = useState<IssuedCredential | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: "", email: "", role: "STORE" },
  });

  const onSubmit = async (values: CreateUserValues) => {
    try {
      const result = await createUser(values);
      setIssued(result);
      form.reset();
      setIsOpen(false);
      toast.success(`${result.user.name} can now sign in`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not create the user.";
      if (message.toLowerCase().includes("already registered")) {
        form.setError("email", { message });
        return;
      }
      form.setError("root", { message });
    }
  };

  return {
    form,
    onSubmit,
    isSubmitting: isCreating,
    issued,
    dismissIssued: () => setIssued(null),
    isOpen,
    open: () => setIsOpen(true),
    close: () => {
      setIsOpen(false);
      form.reset();
    },
  };
}

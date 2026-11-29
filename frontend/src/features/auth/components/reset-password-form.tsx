"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { FormField } from "@/components/shared/form-field";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { applyApiError } from "@/lib/api/form-errors";

import { authApi } from "../api";
import { resetPasswordSchema, type ResetPasswordValues } from "../schemas";
import { AuthCard } from "./auth-card";

const FIELD_NAMES = ["password", "confirmPassword"] as const;

/** Target of the emailed reset link, which already signed the visitor into a recovery session. */
export function ResetPasswordForm({ isLinkExpired }: { isLinkExpired: boolean }) {
  const [serverError, setServerError] = useState<string>();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const resetPassword = useMutation({
    mutationFn: ({ password }: ResetPasswordValues) => authApi.resetPassword(password),
    // A full page load, so nothing cached from the ended session can be shown.
    onSuccess: () => window.location.replace("/sign-in?reset=success"),
    onError: (error) => setServerError(applyApiError(error, setError, FIELD_NAMES)),
  });

  const isExpired =
    isLinkExpired ||
    (resetPassword.error instanceof ApiError && resetPassword.error.status === 401);

  if (isExpired) {
    return (
      <AuthCard
        title="Link expired"
        description="This reset link has expired or was already used."
      >
        <Link
          href="/forgot-password"
          className={buttonVariants({ size: "lg", className: "w-full" })}
        >
          Request a new link
        </Link>
      </AuthCard>
    );
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(undefined);
    resetPassword.mutate(values);
  });

  return (
    <AuthCard
      title="Choose a new password"
      description="You'll sign in with it on all your devices."
    >
      <form onSubmit={onSubmit} noValidate className="mt-2 flex flex-col gap-4">
        {serverError && <Alert>{serverError}</Alert>}

        <FormField
          label="New password"
          type="password"
          autoComplete="new-password"
          helperText="At least 8 characters, with a letter and a number."
          error={errors.password?.message}
          {...register("password")}
        />

        <FormField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <Button
          type="submit"
          size="lg"
          loading={resetPassword.isPending || resetPassword.isSuccess}
          className="w-full"
        >
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}

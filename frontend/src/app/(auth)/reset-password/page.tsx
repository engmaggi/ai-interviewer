import { Suspense } from "react";
import type { Metadata } from "next";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

type Props = { searchParams: Promise<{ status?: string }> };

export default function ResetPasswordPage({ searchParams }: Props) {
  return (
    <Suspense>
      <ResetPasswordFromParams searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetPasswordFromParams({ searchParams }: Props) {
  const { status } = await searchParams;

  return <ResetPasswordForm isLinkExpired={status === "expired"} />;
}

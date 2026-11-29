import { Suspense } from "react";
import type { Metadata } from "next";

import { SignInForm } from "@/features/auth/components/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

type Props = { searchParams: Promise<{ reset?: string }> };

export default function SignInPage({ searchParams }: Props) {
  return (
    <Suspense>
      <SignInFromParams searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInFromParams({ searchParams }: Props) {
  const { reset } = await searchParams;

  return <SignInForm passwordReset={reset === "success"} />;
}

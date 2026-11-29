import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

import { SkillProfileScreen } from "@/features/assessment-results/components/skill-profile-screen";
import { requireUser } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "Skill profile" };

async function SkillProfile() {
  const user = await requireUser();
  return <SkillProfileScreen target={user.targetSeniority} />;
}

export default function SkillProfilePage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex justify-center py-16 text-muted-foreground"
          role="status"
        >
          <Loader2 className="size-5 animate-spin" aria-hidden />
          <span className="sr-only">Loading your skill profile…</span>
        </div>
      }
    >
      <SkillProfile />
    </Suspense>
  );
}

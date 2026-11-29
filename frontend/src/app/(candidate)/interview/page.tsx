import type { Metadata } from "next";

import { requireUser } from "@/features/auth/server/session";
import { InterviewFlow } from "@/features/interview/components/interview-flow";

export const metadata: Metadata = { title: "Mock interview" };

export default async function InterviewPage() {
  const user = await requireUser();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-heading-lg">Mock interview</h1>
        <p className="text-body-sm text-muted-foreground">
          Answer an official question, then defend your choices to the AI
          interviewer.
        </p>
      </header>

      {/* Keyed so a level change starts over with the right difficulty. */}
      <InterviewFlow key={user.targetSeniority} seniority={user.targetSeniority} />
    </div>
  );
}

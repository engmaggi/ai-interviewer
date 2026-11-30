import type { Metadata } from "next";

import { ResumeSessionBanner } from "@/features/assessment-session/components/resume-session-banner";
import { PracticeList } from "@/features/practice/components/practice-list";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-heading-md text-foreground sm:text-heading-lg">
          Practice
        </h1>
        <p className="text-body-md text-muted-foreground">
          Pick a topic for a 4-question practice session (2 coding, 2
          conceptual), then talk your answers through with the AI interviewer.
          Practice never changes your assessed level.
        </p>
      </header>

      <ResumeSessionBanner domain="practice" />
      <PracticeList />
    </div>
  );
}

import type { Metadata } from "next";

import { ResumeSessionBanner } from "@/features/assessment-session/components/resume-session-banner";
import { StartAssessmentCard } from "@/features/assessments/components/start-assessment-card";

export const metadata: Metadata = { title: "Assessment" };

export default function AssessmentsPage() {
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-heading-md text-foreground sm:text-heading-lg">
          Assessments
        </h1>
        <p className="text-body-md text-muted-foreground">
          An evidence-based check of your frontend skills: code, concepts and
          how you explain your decisions.
        </p>
      </header>

      <ResumeSessionBanner domain="official" />
      <StartAssessmentCard />
    </div>
  );
}

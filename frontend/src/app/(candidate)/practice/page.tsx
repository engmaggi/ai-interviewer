import type { Metadata } from "next";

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
          Sharpen your skills with coding challenges, then talk through your
          solution with the AI interviewer.
        </p>
      </header>

      <PracticeList />
    </div>
  );
}

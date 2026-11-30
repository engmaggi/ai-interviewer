"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { currentSessionQueryOptions } from "../api";
import { sessionHref, sessionInterviewHref } from "../routes";
import type { SessionDomain } from "../types";

/** "Continue where you left off" for an unfinished session of this domain. */
export function ResumeSessionBanner({ domain }: { domain: SessionDomain }) {
  const current = useQuery(currentSessionQueryOptions(domain));
  const session = current.data;
  if (!session) return null;

  const answered = session.questions.filter((q) => q.answer !== null).length;
  const interviewNext = session.status === "interviewing";

  return (
    <Card
      padding="none"
      className="gap-3 border-primary/40 bg-primary-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="flex flex-col gap-1">
        <p className="text-heading-sm text-foreground">
          {interviewNext
            ? "Your voice interview is waiting"
            : "Continue your session"}
        </p>
        <p className="text-body-sm text-muted-foreground">
          {interviewNext
            ? "All answers are saved. Finish with the short voice interview to get your results."
            : `${answered} of ${session.totalQuestions} questions answered.`}
        </p>
      </div>
      <Link
        href={
          interviewNext
            ? sessionInterviewHref(session.sessionId)
            : sessionHref(session.sessionId)
        }
        className={buttonVariants({ className: "w-full sm:w-auto" })}
      >
        {interviewNext ? "Start the interview" : "Continue"}
        <ArrowRight aria-hidden />
      </Link>
    </Card>
  );
}

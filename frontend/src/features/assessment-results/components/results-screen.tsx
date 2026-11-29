"use client";

import Link from "next/link";
import { ArrowRight, Loader2, RotateCcw } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ApiError } from "@/lib/api/client";
import type { TargetSeniority } from "@/lib/constants/user";

import { useAssessmentReport } from "../hooks/use-assessment-report";
import { AssessedLevelCard } from "./assessed-level-card";
import { CompetencyBreakdownCard } from "./competency-breakdown-card";
import { LevelEvidenceCard } from "./level-evidence-card";

const PLAYGROUND_ROUTE = "/assessments/playground";
const ROADMAP_ROUTE = "/learning-paths";

function StatusCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <Card padding="none" className="mx-auto w-full max-w-lg gap-4 p-4 sm:p-6">
      <CardTitle>{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
      {children}
    </Card>
  );
}

/**
 * Figma "05 — Assessment Results" (+ Orbit Responsive mobile/tablet).
 * UI states: Evaluating · Ready · Evidence unavailable (+ error).
 */
export function ResultsScreen({
  attemptId,
  target,
}: {
  attemptId: string;
  target: TargetSeniority;
}) {
  const { report, isEvaluating, error, retry } = useAssessmentReport(attemptId);
  // The attempt doesn't exist, or belongs to someone else (RLS hides it).
  const notFound = error instanceof ApiError && error.status === 404;

  let body: React.ReactNode;
  if (isEvaluating && !report) {
    body = (
      <Card
        padding="none"
        className="items-center gap-3 p-8 text-center sm:p-12"
        role="status"
      >
        <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
        <CardTitle>Evaluating your evidence…</CardTitle>
        <CardDescription className="max-w-md">
          Orbit is reviewing your code and your interview answers. This takes a
          few seconds.
        </CardDescription>
      </Card>
    );
  } else if (notFound) {
    body = (
      <StatusCard
        title="Evidence unavailable"
        description="This assessment doesn't exist or isn't yours. Complete a coding challenge and its AI interview to see your results."
      >
        <Link
          href={PLAYGROUND_ROUTE}
          className={buttonVariants({ className: "w-full sm:w-fit" })}
        >
          Start a coding challenge
        </Link>
      </StatusCard>
    );
  } else if (!report) {
    body = (
      <Alert className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p>
          {error instanceof Error
            ? error.message
            : "Your assessment could not be evaluated."}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={retry}
          leadingIcon={<RotateCcw />}
          className="w-full sm:w-auto"
        >
          Try again
        </Button>
      </Alert>
    );
  } else {
    body = (
      <>
        <AssessedLevelCard report={report} target={target} />

        {/* Mobile stacks (12px gaps) · tablet 1fr + 262px · desktop 1fr + 395px. */}
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_262px] sm:gap-5 lg:grid-cols-[minmax(0,1fr)_395px] lg:gap-6">
          <CompetencyBreakdownCard competencies={report.competencies} />
          <LevelEvidenceCard report={report} />

          <Link
            href={ROADMAP_ROUTE}
            className={buttonVariants({
              size: "lg",
              className: "w-full sm:col-span-2 lg:col-span-1 lg:col-start-2",
            })}
          >
            View your learning roadmap
            <ArrowRight aria-hidden />
          </Link>
        </div>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-heading-md text-foreground sm:text-heading-lg">
          Your assessment results
        </h1>
        <p className="text-body-md text-muted-foreground">
          A transparent view of your demonstrated skills, with evidence behind
          every level.
        </p>
      </header>
      {body}
    </div>
  );
}

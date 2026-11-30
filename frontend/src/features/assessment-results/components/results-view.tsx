"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, RotateCcw } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ASSESSMENTS_ROUTE } from "@/features/assessments/routes";
import { ApiError } from "@/lib/api/client";
import type { TargetSeniority } from "@/lib/constants/user";

import type { AssessmentReport } from "../types";
import { AssessedLevelCard } from "./assessed-level-card";
import { CompetencyBreakdownCard } from "./competency-breakdown-card";
import { LevelEvidenceCard } from "./level-evidence-card";
import { QuestionScoresCard } from "./question-scores-card";

const ROADMAP_ROUTE = "/learning-paths";

type Copy = { title: string; description: string };

export type ResultsViewProps = {
  title: string;
  description: string;
  target: TargetSeniority;
  report: AssessmentReport | null;
  isLoading: boolean;
  /** Shown while loading (e.g. "Evaluating your evidence…"). */
  loadingCopy: Copy;
  /** Shown when the API answers 404 (no such attempt / nothing graded yet). */
  notFoundCopy: Copy;
  error: unknown;
  retry: () => void;
};

function StatusCard({
  title,
  description,
  children,
}: Copy & { children?: ReactNode }) {
  return (
    <Card padding="none" className="mx-auto w-full max-w-lg gap-4 p-4 sm:p-6">
      <CardTitle>{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
      {children}
    </Card>
  );
}

/**
 * Figma "05 — Assessment Results" (+ Orbit Responsive mobile/tablet), shared by
 * one attempt's results page and the skill profile.
 * UI states: loading · Ready · Evidence unavailable (404) · error.
 */
export function ResultsView({
  title,
  description,
  target,
  report,
  isLoading,
  loadingCopy,
  notFoundCopy,
  error,
  retry,
}: ResultsViewProps) {
  const notFound = error instanceof ApiError && error.status === 404;

  let body: ReactNode;
  if (isLoading && !report) {
    body = (
      <Card
        padding="none"
        className="items-center gap-3 p-8 text-center sm:p-12"
        role="status"
      >
        <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
        <CardTitle>{loadingCopy.title}</CardTitle>
        <CardDescription className="max-w-md">
          {loadingCopy.description}
        </CardDescription>
      </Card>
    );
  } else if (notFound) {
    body = (
      <StatusCard {...notFoundCopy}>
        <Link
          href={ASSESSMENTS_ROUTE}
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
            : "Your assessment could not be loaded."}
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
        <QuestionScoresCard scores={report.questionScores} />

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
          {title}
        </h1>
        <p className="text-body-md text-muted-foreground">{description}</p>
      </header>
      {body}
    </div>
  );
}

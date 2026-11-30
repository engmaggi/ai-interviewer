"use client";

import { ArrowRight, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

type PracticeTopicCardProps = {
  title: string;
  description: string;
  /** e.g. "1 coding · 2 conceptual"; omitted for the mixed card. */
  counts?: string;
  badge?: string;
  starting: boolean;
  disabled: boolean;
  onStart: () => void;
};

/** One practice option: title, short description, and a text link that starts a session. */
export function PracticeTopicCard({
  title,
  description,
  counts,
  badge,
  starting,
  disabled,
  onStart,
}: PracticeTopicCardProps) {
  return (
    <Card padding="none" className="h-full gap-3 p-4 sm:p-5">
      {badge || counts ? (
        <div className="flex flex-wrap items-center gap-2">
          {badge ? <Badge status="brand">{badge}</Badge> : null}
          {counts ? (
            <span className="text-body-sm text-muted-foreground">{counts}</span>
          ) : null}
        </div>
      ) : null}

      <CardTitle>{title}</CardTitle>
      <CardDescription className="text-body-sm">{description}</CardDescription>

      <button
        type="button"
        onClick={onStart}
        disabled={disabled}
        aria-busy={starting || undefined}
        className="mt-auto flex w-fit cursor-pointer items-center gap-1.5 pt-2 text-label-md text-primary hover:underline focus-visible:underline focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        {starting ? "Starting…" : "Start practice"}
        {starting ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        ) : (
          <ArrowRight className="size-3.5" aria-hidden />
        )}
        <span className="sr-only">: {title}</span>
      </button>
    </Card>
  );
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, RotateCcw } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { practiceTopicsQueryOptions } from "@/features/assessment-session/api";
import { useStartSession } from "@/features/assessment-session/hooks/use-start-session";
import type { PracticeTopic } from "@/features/assessment-session/types";

import { PracticeTopicCard } from "./practice-topic-card";

function describeCounts(topic: PracticeTopic) {
  return [
    topic.coding ? `${topic.coding} coding` : null,
    topic.conceptual ? `${topic.conceptual} conceptual` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Practice options: a mixed session, then one card per topic. A topic session
 * draws from that topic first and fills the rest (2 coding + 2 conceptual)
 * from other topics. Grid: 1 column on mobile, 2 on tablet, 3 on desktop.
 */
export function PracticeList() {
  const topics = useQuery(practiceTopicsQueryOptions);
  const { start, starting, error } = useStartSession();

  if (topics.isPending) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-16 text-body-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading practice topics…
      </div>
    );
  }

  if (topics.isError) {
    return (
      <Alert className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p>{topics.error.message}</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void topics.refetch()}
          leadingIcon={<RotateCcw />}
          className="w-full sm:w-auto"
        >
          Try again
        </Button>
      </Alert>
    );
  }

  if (topics.data.length === 0) {
    return (
      <p className="py-16 text-center text-body-md text-muted-foreground">
        No practice questions are published yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <Alert>{error}</Alert> : null}

      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5">
        <li>
          <PracticeTopicCard
            title="Mixed topics"
            badge="Recommended"
            description="2 coding challenges and 2 conceptual questions across different topics, then a short voice interview."
            starting={starting === "practice"}
            disabled={starting !== null}
            onStart={() => void start("practice")}
          />
        </li>
        {topics.data.map((topic) => (
          <li key={topic.code}>
            <PracticeTopicCard
              title={topic.label}
              counts={describeCounts(topic)}
              description={`A 4-question session that starts with ${topic.label}; other topics fill the rest.`}
              starting={starting === topic.code}
              disabled={starting !== null}
              onStart={() => void start("practice", topic.code)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

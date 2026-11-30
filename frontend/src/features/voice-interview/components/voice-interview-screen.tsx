"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { resultsHref } from "@/features/assessment-results/routes";
import { sessionQueryOptions } from "@/features/assessment-session/api";
import { sessionHref } from "@/features/assessment-session/routes";

import { VoiceInterviewPanel } from "./voice-interview-panel";

function StatusCard({
  title,
  description,
  href,
  action,
}: {
  title: string;
  description: string;
  href: string;
  action: string;
}) {
  return (
    <Card padding="none" className="mx-auto w-full max-w-lg gap-4 p-4 sm:p-6">
      <CardTitle>{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
      <Link
        href={href}
        className={buttonVariants({ className: "w-full sm:w-fit" })}
      >
        {action}
      </Link>
    </Card>
  );
}

/** The voice interview that follows a session's last answer. */
export function VoiceInterviewScreen({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const session = useQuery(sessionQueryOptions(sessionId));
  // Bumped by "Try again": remounting the panel opens a fresh room and a new agent.
  const [attempt, setAttempt] = useState(0);

  if (session.isPending) {
    return (
      <div
        className="flex justify-center py-16 text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-5 animate-spin" aria-hidden />
        <span className="sr-only">Loading your interview…</span>
      </div>
    );
  }

  if (session.isError) {
    return (
      <StatusCard
        title="Session not found"
        description="This session doesn't exist or isn't yours."
        href="/assessments"
        action="Go to assessments"
      />
    );
  }

  const data = session.data;
  if (data.status === "answering") {
    return (
      <StatusCard
        title="Finish your answers first"
        description="The interview starts once every question of the session is answered."
        href={sessionHref(sessionId)}
        action="Back to the questions"
      />
    );
  }
  if (data.status === "graded") {
    return (
      <StatusCard
        title="This interview is finished"
        description="Your session is already graded."
        href={resultsHref(sessionId)}
        action="See your results"
      />
    );
  }

  return (
    <VoiceInterviewPanel
      key={attempt}
      interview={{
        sessionId,
        questionTitles: data.questions.flatMap((q) =>
          q.question ? [q.question.title] : [],
        ),
      }}
      onRestart={() => setAttempt((current) => current + 1)}
      onFinish={() => router.push(resultsHref(sessionId))}
    />
  );
}

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import type { CodingQuestion } from "@/features/code-ide/types";

import { practiceQuestionHref } from "../routes";

/** One practice question: title, short description, and a link into the IDE. */
export function PracticeQuestionCard({
  question,
}: {
  question: CodingQuestion;
}) {
  return (
    <Card padding="none" className="h-full gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{question.topic.label}</Badge>
        {question.difficulty ? (
          <span className="text-body-sm text-muted-foreground capitalize">
            {question.difficulty}
          </span>
        ) : null}
      </div>

      <CardTitle>{question.title}</CardTitle>
      <CardDescription className="line-clamp-3 text-body-sm">
        {question.prompt}
      </CardDescription>

      <Link
        href={practiceQuestionHref(question.questionId)}
        className="mt-auto flex w-fit items-center gap-1.5 pt-2 text-label-md text-primary hover:underline focus-visible:underline focus-visible:outline-none"
      >
        Start practice
        <ArrowRight className="size-3.5" aria-hidden />
        <span className="sr-only">: {question.title}</span>
      </Link>
    </Card>
  );
}

"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { QuestionPrompt } from "@/features/code-ide/components/question-prompt";
import type { CodingQuestion } from "@/features/code-ide/types";
import type { TargetSeniority } from "@/lib/constants/user";

import { interviewApi } from "../api";
import type { RespondInput, RespondResult } from "../types";
import { AnswerField } from "./answer-field";
import { AnswerStep } from "./answer-step";
import { EvaluationCard } from "./evaluation-card";
import { InterviewSetup } from "./interview-setup";
import { Transcript } from "./transcript";

/** Setup → first answer → AI follow-ups → summary. Nothing is persisted: a refresh starts over. */
export function InterviewFlow({ seniority }: { seniority: TargetSeniority }) {
  const [question, setQuestion] = useState<CodingQuestion>();
  // The last exchange the server accepted. Kept apart from the mutation, which forgets it on retry.
  const [progress, setProgress] = useState<{
    input: RespondInput;
    result: RespondResult;
  }>();
  const [answer, setAnswer] = useState("");

  const respond = useMutation({
    mutationFn: interviewApi.respond,
    onSuccess: (result, input) => {
      setProgress({ input, result });
      setAnswer("");
    },
  });

  const error = respond.error?.message;

  function restart() {
    respond.reset();
    setQuestion(undefined);
    setProgress(undefined);
    setAnswer("");
  }

  if (!question) return <InterviewSetup seniority={seniority} onStart={setQuestion} />;

  if (!progress) {
    return (
      <>
        <Button
          variant="ghost"
          className="self-start"
          disabled={respond.isPending}
          onClick={restart}
        >
          ← Change topic
        </Button>
        <AnswerStep
          question={question}
          isSubmitting={respond.isPending}
          error={error}
          onSubmit={(submission) =>
            respond.mutate({
              questionId: question.questionId,
              submission,
              followUps: [],
            })
          }
        />
      </>
    );
  }

  const { input, result } = progress;

  if (result.isComplete) {
    return (
      <Card padding="lg" className="gap-5">
        <Alert variant="success">Interview complete.</Alert>
        <EvaluationCard evaluation={result.evaluation} />
        <QuestionPrompt question={question} />
        <Transcript submission={input.submission} followUps={input.followUps} />
        <Button className="self-start" onClick={restart}>
          Start another interview
        </Button>
      </Card>
    );
  }

  const { followUp } = result;
  const isLast = input.followUps.length + 1 >= result.totalFollowUps;

  return (
    <Card padding="lg" className="gap-5">
      <QuestionPrompt question={question} />
      <p className="text-body-sm text-muted-foreground">
        Follow-up {input.followUps.length + 1} of {result.totalFollowUps}
      </p>
      <Transcript
        submission={input.submission}
        followUps={input.followUps}
        pending={followUp}
      />
      <AnswerField
        label="Your reply"
        placeholder="Explain your reasoning…"
        value={answer}
        onChange={setAnswer}
        disabled={respond.isPending}
      />
      {error && <Alert>{error}</Alert>}
      <Button
        className="self-start"
        loading={respond.isPending}
        disabled={!answer.trim()}
        onClick={() =>
          respond.mutate({
            ...input,
            followUps: [...input.followUps, { question: followUp, answer: answer.trim() }],
          })
        }
      >
        {isLast ? "Finish and get my score" : "Send reply"}
      </Button>
    </Card>
  );
}

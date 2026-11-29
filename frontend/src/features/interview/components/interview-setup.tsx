"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { SelectField } from "@/components/shared/select-field";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CodingQuestion } from "@/features/code-ide/types";
import { TARGET_SENIORITY_LABELS, type TargetSeniority } from "@/lib/constants/user";

import { interviewApi, interviewTopicsQueryOptions } from "../api";
import { DIFFICULTY_BY_SENIORITY, QUESTION_TYPE_LABELS } from "../constants";
import type { QuestionType } from "../types";

type InterviewSetupProps = {
  seniority: TargetSeniority;
  onStart: (question: CodingQuestion) => void;
};

/** Topic and format pickers. Only lists combinations that have questions at the candidate's level. */
export function InterviewSetup({ seniority, onStart }: InterviewSetupProps) {
  const difficulty = DIFFICULTY_BY_SENIORITY[seniority];
  const topics = useQuery(interviewTopicsQueryOptions(difficulty));
  const [topicCode, setTopicCode] = useState("");
  const [type, setType] = useState<QuestionType | "">("");

  const topic = topics.data?.find(({ code }) => code === topicCode);

  const start = useMutation({
    mutationFn: async () => {
      const questions = await interviewApi.questions(topicCode, difficulty);
      const matching = questions.filter(
        ({ questionType }) => !type || questionType === type,
      );
      const question = matching[Math.floor(Math.random() * matching.length)];
      if (!question) throw new Error("No question is available for this choice.");

      return question;
    },
    onSuccess: onStart,
  });

  return (
    <Card padding="lg" className="gap-5">
      <div className="flex flex-wrap gap-2">
        <Badge status="brand">Level: {TARGET_SENIORITY_LABELS[seniority]}</Badge>
        <Badge status="brand">Difficulty: {difficulty}</Badge>
      </div>

      {topics.isError && (
        <Alert className="flex flex-wrap items-center gap-3">
          We couldn&apos;t load the topics. {topics.error.message}
          <Button size="sm" variant="outline" onClick={() => topics.refetch()}>
            Try again
          </Button>
        </Alert>
      )}
      {topics.data?.length === 0 && (
        <Alert>No official questions are available for your level yet.</Alert>
      )}
      {start.isError && <Alert>{start.error.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Topic"
          value={topicCode}
          disabled={!topics.data?.length || start.isPending}
          onChange={(event) => {
            setTopicCode(event.target.value);
            setType("");
          }}
        >
          <option value="" disabled>
            {topics.isPending ? "Loading topics…" : "Choose a topic"}
          </option>
          {topics.data?.map(({ code, label }) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Question format"
          value={type}
          disabled={!topic || start.isPending}
          onChange={(event) => setType(event.target.value as QuestionType | "")}
        >
          <option value="">Any format</option>
          {topic?.questionTypes.map((value) => (
            <option key={value} value={value}>
              {QUESTION_TYPE_LABELS[value]}
            </option>
          ))}
        </SelectField>
      </div>

      <Button
        size="lg"
        className="sm:self-start"
        disabled={!topic}
        loading={start.isPending}
        onClick={() => start.mutate()}
      >
        Start interview
      </Button>
    </Card>
  );
}

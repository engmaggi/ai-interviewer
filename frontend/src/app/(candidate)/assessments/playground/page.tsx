
"use client";

import { useState } from "react";

import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import {
  PLAYGROUND_ITEMS,
  PLAYGROUND_QUESTION,
} from "@/features/code-ide/lib/playground-fixture";

type AssessmentResult = {
  questionId: string;
  score: number;
  feedback: string;
  followUp: string;
};

type FollowUpResult = {
  questionId: string;
  score: number;
  feedback: string;
};

async function readApiResponse<T>(response: Response): Promise<T> {
  const body = await response.json();

  if (!response.ok) {
    throw new Error(
      typeof body?.error?.message === "string"
        ? body.error.message
        : "Assessment submission failed.",
    );
  }

  return body.data as T;
}

export default function AssessmentsPlaygroundPage() {
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [followUpAnswer, setFollowUpAnswer] = useState("");
  const [followUpResult, setFollowUpResult] =
    useState<FollowUpResult | null>(null);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState("");

  async function submitSolution(files: Record<string, string>) {
    const candidateCode = files["/Solution.js"];

    if (!candidateCode?.trim()) {
      setError("No solution code found. Please enter your code and submit again.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setFollowUpAnswer("");
    setFollowUpResult(null);
    setFollowUpError("");

    try {
      const response = await fetch("/api/assessments/submit", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: PLAYGROUND_QUESTION.questionId,
          title: PLAYGROUND_QUESTION.title,
          prompt: PLAYGROUND_QUESTION.prompt,
          candidateCode,
        }),
      });

      const data = await readApiResponse<AssessmentResult>(response);
      setResult(data);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit your solution.",
      );
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function submitFollowUp() {
    if (!result || !followUpAnswer.trim()) {
      setFollowUpError("Please enter your answer first.");
      return;
    }

    setFollowUpLoading(true);
    setFollowUpError("");
    setFollowUpResult(null);

    try {
      const response = await fetch("/api/assessments/follow-up", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: result.questionId,
          followUpQuestion: result.followUp,
          candidateAnswer: followUpAnswer,
        }),
      });

      const data = await readApiResponse<FollowUpResult>(response);
      setFollowUpResult(data);
    } catch (err) {
      setFollowUpError(
        err instanceof Error ? err.message : "Could not assess your answer.",
      );
    } finally {
      setFollowUpLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <CodeIdeLazy
        question={PLAYGROUND_QUESTION}
        previewProps={{ items: PLAYGROUND_ITEMS }}
        onSubmit={submitSolution}
      />

      {loading && (
        <p className="text-sm text-muted-foreground" role="status">
          Orbit is reviewing your code…
        </p>
      )}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {result && (
        <section
          className="flex flex-col gap-3 rounded-control border border-border bg-card p-4"
          aria-live="polite"
        >
          <h2 className="text-lg font-semibold">Assessment result</h2>

          <p className="text-sm">
            <strong>Score:</strong> {result.score}/100
          </p>

          <p className="text-sm">{result.feedback}</p>

          <div className="border-t border-border pt-3">
            <h3 className="text-sm font-semibold">Follow-up question</h3>

            <p className="mt-1 text-sm">{result.followUp}</p>

            <textarea
              className="mt-3 w-full rounded-md border border-border bg-background p-3 text-sm"
              rows={4}
              placeholder="Write your answer here..."
              value={followUpAnswer}
              onChange={(event) => setFollowUpAnswer(event.target.value)}
            />

            <button
              type="button"
              className="mt-3 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
              onClick={submitFollowUp}
              disabled={followUpLoading || !followUpAnswer.trim()}
            >
              {followUpLoading ? "Orbit is evaluating..." : "Submit answer"}
            </button>

            {followUpError && (
              <p className="mt-2 text-sm text-destructive" role="alert">
                {followUpError}
              </p>
            )}

            {followUpResult && (
              <div className="mt-3 rounded-md border border-border p-3">
                <p className="text-sm">
                  <strong>Follow-up score:</strong> {followUpResult.score}/100
                </p>

                <p className="mt-1 text-sm">{followUpResult.feedback}</p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

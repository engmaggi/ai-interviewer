import { Alert } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";

import type { Evaluation } from "../types";

const MAX_SCORE = 100;

function ScoreRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-body-md">
        <span>{label}</span>
        <span className="font-semibold">
          {value} / {MAX_SCORE}
        </span>
      </div>
      <Progress label={label} value={value} max={MAX_SCORE} />
    </div>
  );
}

function PointList({ title, points }: { title: string; points: string[] }) {
  if (points.length === 0) return null;

  return (
    <div>
      <h3 className="text-heading-sm">{title}</h3>
      <ul className="mt-1 list-disc pl-5 text-body-md">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}

/** Final score and the interviewer's feedback. */
export function EvaluationCard({ evaluation }: { evaluation: Evaluation }) {
  const { score, solutionScore, reasoningScore, feedback } = evaluation;

  return (
    <section
      aria-label="Your score"
      className="flex flex-col gap-5 rounded-lg border border-border bg-accent p-5"
    >
      <p>
        <span className="text-display-lg text-primary">{score}</span>
        <span className="text-heading-sm text-muted-foreground"> / {MAX_SCORE}</span>
      </p>
      <ScoreRow label="Your answer" value={solutionScore} />
      <ScoreRow label="Your reasoning in the follow-ups" value={reasoningScore} />

      {feedback ? (
        <>
          <p className="text-body-md">{feedback.summary}</p>
          <PointList title="What went well" points={feedback.strengths} />
          <PointList title="What to improve" points={feedback.improvements} />
        </>
      ) : (
        <Alert>Your score is ready, but we couldn&apos;t generate written feedback.</Alert>
      )}

      <p className="text-body-sm text-muted-foreground">
        Scored by AI without running your code, for practice only. Results
        aren&apos;t saved.
      </p>
    </section>
  );
}

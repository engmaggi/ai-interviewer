import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { CONFIDENCE_LABELS } from "../lib/levels";
import type { AssessmentReport } from "../types";

function EvidenceList({
  label,
  items,
  tone,
}: {
  label: string;
  items: string[];
  tone: "success" | "warning";
}) {
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <h4
        className={cn(
          "text-label-sm uppercase",
          tone === "success" ? "text-success" : "text-warning",
        )}
      >
        {label}
      </h4>
      <ul className="flex list-disc flex-col gap-1.5 pl-4 text-body-sm text-foreground marker:text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

/** Figma "Why this level?": summary, strengths, priority gaps, and confidence. */
export function LevelEvidenceCard({
  report,
  className,
}: {
  report: AssessmentReport;
  className?: string;
}) {
  return (
    <Card padding="none" className={cn("gap-6 p-4 sm:p-6", className)}>
      <CardHeader>
        <CardTitle className="text-heading-md">Why this level?</CardTitle>
        <CardDescription className="text-body-sm">
          {report.summary ||
            "Your result combines multiple signals — not one quiz or a single average."}
        </CardDescription>
      </CardHeader>

      <EvidenceList
        label="Demonstrated strengths"
        items={report.strengths}
        tone="success"
      />
      <EvidenceList label="Priority gaps" items={report.gaps} tone="warning" />

      <p className="mt-auto text-body-sm text-muted-foreground">
        Confidence: {CONFIDENCE_LABELS[report.confidence]}
        {report.confidenceNote ? ` · ${report.confidenceNote}` : null}
      </p>
    </Card>
  );
}

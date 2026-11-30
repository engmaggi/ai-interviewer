import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

import Link from "next/link";

import { MAX_RUBRIC_LEVEL as MAX_SKILL_LEVEL } from "@/features/assessment-results/lib/levels";
import type { SkillLevel } from "../types";

/** Skills at level 3+ are shown as strengths (green); lower levels are growth areas (orange). */
const STRENGTH_THRESHOLD = 3;

export function SkillProfileCard({
  skills,
  reportHref,
}: {
  skills: SkillLevel[];
  /** The full report behind these levels, when there is one. */
  reportHref: string | null;
}) {
  return (
    <Card padding="lg" className="gap-5">
      <CardHeader>
        <CardTitle>Skill profile</CardTitle>
        <CardDescription className="text-body-sm">
          Your demonstrated strengths and growth areas
        </CardDescription>
      </CardHeader>

      {skills.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">
          Your competencies appear here after your first official assessment.{" "}
          <Link href="/assessments" className="text-primary hover:underline">
            Start one
          </Link>
          .
        </p>
      ) : null}

      <ul className="flex flex-col gap-4">
        {skills.map((skill) => (
          <li
            key={skill.name}
            className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_2.5rem] sm:gap-4"
          >
            <span className="truncate text-body-sm">{skill.name}</span>
            <Progress
              value={skill.level}
              max={MAX_SKILL_LEVEL}
              label={`${skill.name} level`}
              tone={skill.level >= STRENGTH_THRESHOLD ? "success" : "warning"}
            />
            <span className="text-right text-label-sm text-muted-foreground">
              {skill.level}/{MAX_SKILL_LEVEL}
            </span>
          </li>
        ))}
      </ul>

      {reportHref ? (
        <Link
          href={reportHref}
          className="mt-auto w-fit text-label-md text-primary hover:underline"
        >
          View the full report
        </Link>
      ) : null}
    </Card>
  );
}

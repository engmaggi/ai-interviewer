import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Assessments" };

export default function AssessmentsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-heading-lg">Assessments</h1>

      <Card padding="lg">
        <CardTitle>Mock interview</CardTitle>
        <CardDescription>
          Pick a topic, solve a question at your level and answer follow-ups
          about the choices you made.
        </CardDescription>
        <CardFooter className="flex-wrap">
          <Link href="/interview" className={buttonVariants()}>
            Start mock interview
          </Link>
          <Link
            href="/assessments/playground"
            className={buttonVariants({ variant: "outline" })}
          >
            Open code IDE playground
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

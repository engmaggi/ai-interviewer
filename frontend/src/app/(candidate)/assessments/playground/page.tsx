import { redirect } from "next/navigation";

import { ASSESSMENTS_ROUTE } from "@/features/assessments/routes";

/** Old address of the interview IDE; it now lives on /assessments. */
export default function PlaygroundRedirect() {
  redirect(ASSESSMENTS_ROUTE);
}

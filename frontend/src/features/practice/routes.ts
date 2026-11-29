export const PRACTICE_ROUTE = "/practice";

/** IDE page for one practice question. */
export function practiceQuestionHref(questionId: string) {
  return `${PRACTICE_ROUTE}/${encodeURIComponent(questionId)}`;
}

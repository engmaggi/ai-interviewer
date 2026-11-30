import "server-only";
import { withUserContext } from "@/db/with-user-context";
import { resolveInterviewLevel } from "./interview-level";
import { filterForInterviewLevel } from "./question-levels";
import { TOPIC_LABELS } from "./questions.constants";
import type { ListQuestionsQuery } from "./questions.schemas";
import { questionsRepository, type QuestionRow } from "./questions.repository";
import type { QuestionDto } from "./questions.types";

/** Candidate-visible question shape returned by the API. */
export function toDto(row: QuestionRow): QuestionDto {
  return {
    questionId: row.questionId,
    version: row.version,
    questionType: row.questionType as QuestionDto["questionType"],
    assessmentDomain: row.assessmentDomain,
    topic: { code: row.topic, label: TOPIC_LABELS[row.topic] },
    competency: { id: row.competency.competencyId, name: row.competency.competencyName },
    title: row.title,
    prompt: row.questionPrompt,
    starterCode: row.starterCode,
    visibleExample: row.visibleExample,
    difficulty: row.difficulty,
    targetProficiency: row.targetProficiency,
    tags: row.tags,
  };
}

/** Rows come newest version first within each question id: keep that one. */
function latestVersions(rows: QuestionRow[]): QuestionRow[] {
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.questionId) && seen.add(r.questionId));
}

export const questionsService = {
  /**
   * All published questions for a domain + topic (an empty list is a valid answer).
   * If a question has several versions, only the newest published one is returned.
   *
   * Interview (`official`) questions are limited to the candidate's level and
   * above, with a fallback to the nearest level below (see question-levels.ts).
   * The level rule is applied to the whole interview pool first, then narrowed
   * to the requested topic: judging one topic alone would make every small topic
   * fall back. Practice questions stay open at every level.
   */
  async list(userId: string, query: ListQuestionsQuery): Promise<QuestionDto[]> {
    if (query.assessmentDomain !== "official") {
      const rows = await withUserContext(userId, (tx) => questionsRepository.list(tx, query));
      return latestVersions(rows).map(toDto);
    }

    const [pool, level] = await Promise.all([
      withUserContext(userId, (tx) => questionsRepository.listDomain(tx, "official")),
      resolveInterviewLevel(userId),
    ]);
    return filterForInterviewLevel(latestVersions(pool), level)
      .filter(
        (r) =>
          r.topic === query.topic && (!query.difficulty || r.difficulty === query.difficulty),
      )
      .map(toDto);
  },

  /**
   * Every published question of a domain a session may draw from, newest
   * version each. Official pools follow the interview level rule (the
   * candidate's level and above, nearest level below as fallback); practice
   * pools are open at every level.
   */
  async sessionPool(userId: string, domain: "official" | "practice"): Promise<QuestionRow[]> {
    const rows = latestVersions(
      await withUserContext(userId, (tx) => questionsRepository.listDomain(tx, domain)),
    );
    if (domain !== "official") return rows;
    return filterForInterviewLevel(rows, await resolveInterviewLevel(userId));
  },

  async findByQuestionId(userId: string, questionId: string): Promise<QuestionDto | null> {
    const row = await withUserContext(userId, (tx) =>
      questionsRepository.findByQuestionId(tx, questionId),
    );

    return row ? toDto(row) : null;
  },
};

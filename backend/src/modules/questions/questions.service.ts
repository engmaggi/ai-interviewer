import "server-only";
import { withUserContext } from "@/db/with-user-context";
import { TOPIC_LABELS } from "./questions.constants";
import type { ListQuestionsQuery, ListTopicsQuery } from "./questions.schemas";
import { questionsRepository, type QuestionRow } from "./questions.repository";
import type { GradingGuide, QuestionDto, TopicDto } from "./questions.types";

function toDto(row: QuestionRow): QuestionDto {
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

export const questionsService = {
  /**
   * All published questions for a domain + topic (an empty list is a valid answer).
   * If a question has several versions, only the newest published one is returned.
   */
  async list(userId: string, query: ListQuestionsQuery): Promise<QuestionDto[]> {
    const rows = await withUserContext(userId, (tx) => questionsRepository.list(tx, query));
    const seen = new Set<string>();
    // Rows are ordered newest version first within each question id.
    return rows.filter((r) => !seen.has(r.questionId) && seen.add(r.questionId)).map(toDto);
  },

  /** Topics that have at least one published question, with the question types each one offers. */
  async listTopics(userId: string, query: ListTopicsQuery): Promise<TopicDto[]> {
    const rows = await withUserContext(userId, (tx) => questionsRepository.listTopics(tx, query));
    const topics = new Map<string, TopicDto>();
    for (const row of rows) {
      const topic = topics.get(row.topic) ?? { code: row.topic, label: TOPIC_LABELS[row.topic], questionTypes: [] };
      topic.questionTypes.push(row.questionType as QuestionDto["questionType"]);
      topics.set(row.topic, topic);
    }
    return [...topics.values()];
  },

  /** For server-side grading only: check access to the question first and never return this to a client. */
  async getGradingGuide(questionId: string, version: number): Promise<GradingGuide> {
    const row = await questionsRepository.findGradingGuide(questionId, version);
    return { expectedAnswer: row?.expectedAnswerOrEvidence ?? null, rubric: row?.evaluationRubric ?? null };
  },

    async findByQuestionId(userId: string, questionId: string): Promise<QuestionDto | null> {
    const row = await withUserContext(userId, (tx) =>
      questionsRepository.findByQuestionId(tx, questionId),
    );

    return row ? toDto(row) : null;
  },
};

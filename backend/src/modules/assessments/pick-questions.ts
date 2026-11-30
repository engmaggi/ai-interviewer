/** Every session: 2 coding challenges + 2 conceptual questions. */
export const SESSION_SHAPE = { coding: 2, conceptual: 2 } as const;

const CONCEPTUAL_TYPES = new Set(["technical_knowledge", "system_design"]);

export type QuestionKind = "coding" | "conceptual";

/** Coding challenges are answered in the IDE; conceptual questions as text. */
export function questionKind(questionType: string): QuestionKind | null {
  if (questionType === "coding_challenge") return "coding";
  if (CONCEPTUAL_TYPES.has(questionType)) return "conceptual";
  return null;
}

type Pickable = { questionId: string; questionType: string; topic: string };

type PickOptions = {
  /** Practice sessions started from a topic card prefer that topic. */
  focusTopic?: string | null;
  /** Injected so tests are deterministic. Defaults to Math.random. */
  random?: () => number;
};

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = a;
  }
  return copy;
}

/** `count` questions, focus topic first, then as many different topics as possible. */
function pickKind<T extends Pickable>(
  candidates: T[],
  count: number,
  { focusTopic, random = Math.random }: PickOptions,
): T[] {
  const shuffled = shuffle(candidates, random);
  const ordered = focusTopic
    ? [
        ...shuffled.filter((q) => q.topic === focusTopic),
        ...shuffled.filter((q) => q.topic !== focusTopic),
      ]
    : shuffled;

  const picked: T[] = [];
  const topics = new Set<string>();
  // First pass: one question per topic, so a session covers more ground.
  for (const question of ordered) {
    if (picked.length === count) break;
    if (!topics.has(question.topic)) {
      picked.push(question);
      topics.add(question.topic);
    }
  }
  // Second pass: not enough topics, allow repeats.
  for (const question of ordered) {
    if (picked.length === count) break;
    if (!picked.includes(question)) picked.push(question);
  }
  return picked;
}

/**
 * Picks a session's questions from an already filtered pool (domain, published,
 * level). Order alternates coding and conceptual: coding, conceptual, coding,
 * conceptual. When the pool is short of one kind, the session is shorter.
 */
export function pickSessionQuestions<T extends Pickable>(
  pool: T[],
  options: PickOptions = {},
): T[] {
  const coding = pickKind(
    pool.filter((q) => questionKind(q.questionType) === "coding"),
    SESSION_SHAPE.coding,
    options,
  );
  const conceptual = pickKind(
    pool.filter((q) => questionKind(q.questionType) === "conceptual"),
    SESSION_SHAPE.conceptual,
    options,
  );

  const ordered: T[] = [];
  for (let i = 0; i < Math.max(coding.length, conceptual.length); i++) {
    const code = coding[i];
    const concept = conceptual[i];
    if (code) ordered.push(code);
    if (concept) ordered.push(concept);
  }
  return ordered;
}

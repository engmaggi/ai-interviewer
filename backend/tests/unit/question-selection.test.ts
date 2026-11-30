import "../support/setup";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ProficiencyLevel } from "@/generated/prisma/client";
import { pickSessionQuestions, questionKind } from "@/modules/assessments/pick-questions";
import { filterForInterviewLevel } from "@/modules/questions/question-levels";

const CODE = "coding_challenge";
const TECH = "technical_knowledge";
const q = (questionId: string, questionType: string, topic: string) => ({ questionId, questionType, topic });

/** Small seeded generator: varied but repeatable order. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 1);

describe("questionKind", () => {
  it("classifies question types", () => {
    assert.equal(questionKind(CODE), "coding");
    assert.equal(questionKind(TECH), "conceptual");
    assert.equal(questionKind("system_design"), "conceptual");
    assert.equal(questionKind("behavioural"), null);
  });
});

describe("pickSessionQuestions", () => {
  const pool = [
    q("c1", CODE, "react"),
    q("c2", CODE, "react"),
    q("c3", CODE, "javascript"),
    q("t1", TECH, "react"),
    q("t2", TECH, "testing"),
    q("t3", "system_design", "testing"),
    q("b1", "behavioural", "ownership"),
  ];

  it("alternates coding and conceptual, without repeats or shared topics, in any shuffle order", () => {
    for (const seed of SEEDS) {
      const picked = pickSessionQuestions(pool, { random: seeded(seed) });
      const kinds = picked.map((p) => questionKind(p.questionType));
      assert.deepEqual(kinds, ["coding", "conceptual", "coding", "conceptual"], `seed ${seed}`);
      assert.equal(new Set(picked).size, 4, `seed ${seed}`);
      assert.notEqual(picked[0]?.topic, picked[2]?.topic, `seed ${seed}`);
      assert.notEqual(picked[1]?.topic, picked[3]?.topic, `seed ${seed}`);
    }
  });

  it("puts the focus topic first for both kinds, in any shuffle order", () => {
    for (const seed of SEEDS) {
      const picked = pickSessionQuestions(pool, { focusTopic: "react", random: seeded(seed) });
      assert.deepEqual([picked[0]?.topic, picked[1]?.topic], ["react", "react"], `seed ${seed}`);
    }
  });

  it("repeats a topic only when there are not enough topics", () => {
    const picked = pickSessionQuestions([q("a", CODE, "react"), q("b", CODE, "react")]);
    assert.deepEqual(picked.map((p) => p.questionId).sort(), ["a", "b"]);
  });

  it("returns a shorter session when the pool is short", () => {
    assert.equal(pickSessionQuestions([q("a", CODE, "react")]).length, 1);
    assert.deepEqual(pickSessionQuestions([]), []);
  });

  it("does not change the pool", () => {
    const before = [...pool];
    pickSessionQuestions(pool, { random: seeded(1) });
    assert.deepEqual(pool, before);
  });
});

describe("filterForInterviewLevel", () => {
  const lq = (id: string, targetProficiency: ProficiencyLevel | null, questionType = CODE) => ({
    id,
    questionType,
    targetProficiency,
  });
  const ids = (items: { id: string }[]) => items.map((i) => i.id);
  const ladder = [
    lq("basic", "basic"),
    lq("developing", "developing"),
    lq("proficient", "proficient"),
    lq("advanced", "advanced"),
    lq("all", "all_levels"),
    lq("none", null),
  ];

  it("keeps the candidate's level and above, in order", () => {
    const all = ids(ladder);
    assert.deepEqual(ids(filterForInterviewLevel(ladder, "junior")), all);
    assert.deepEqual(ids(filterForInterviewLevel(ladder, "mid")), all.slice(1));
    assert.deepEqual(ids(filterForInterviewLevel(ladder, "senior")), all.slice(2));
  });

  it("falls back to the nearest level below when nothing fits", () => {
    const pool = [lq("basic", "basic"), lq("dev1", "developing"), lq("dev2", "developing")];
    assert.deepEqual(ids(filterForInterviewLevel(pool, "senior")), ["dev1", "dev2"]);
  });

  it("applies the fallback to each question type separately", () => {
    const pool = [lq("code", "basic"), lq("tech-basic", "basic", TECH), lq("tech-adv", "advanced", TECH)];
    assert.deepEqual(ids(filterForInterviewLevel(pool, "senior")), ["code", "tech-adv"]);
  });

  it("handles an empty pool", () => {
    assert.deepEqual(filterForInterviewLevel([], "mid"), []);
  });
});

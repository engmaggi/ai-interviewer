/** Session rules, through the real service and routes. The database and the AI model are fake. */
import { AGENT_SECRET } from "../support/setup";
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { POST as postTranscript } from "@/app/api/agent/sessions/[id]/transcript/route";
import { POST as startSession } from "@/app/api/assessment-sessions/route";
import { aiService } from "@/modules/ai/ai.service";
import { assessmentsRepository, type SessionRecord } from "@/modules/assessments/assessments.repository";
import type { ModelReport } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";
import { json, request } from "../support/http";

const USER = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const turns = [{ question: "Why?", answer: "Because." }];

type SessionOptions = { status?: string; answered?: number; transcript?: unknown; report?: unknown };

function session({ status = "answering", answered = 0, transcript = null, report = null }: SessionOptions = {}) {
  return {
    id: ID,
    userId: USER,
    assessmentDomain: "official",
    focusTopic: null,
    status,
    interviewTranscript: transcript,
    report,
    questions: ["coding_challenge", "technical_knowledge"].map((questionType, i) => ({
      position: i + 1,
      answer: i < answered ? `answer ${i + 1}` : null,
      answeredAt: i < answered ? new Date() : null,
      question: {
        questionId: `Q${i + 1}`,
        version: 1,
        questionType,
        assessmentDomain: "official",
        topic: "react",
        title: `Title ${i + 1}`,
        questionPrompt: `Prompt ${i + 1}`,
        starterCode: null,
        visibleExample: null,
        difficulty: null,
        targetProficiency: null,
        tags: [],
        competency: { competencyId: "C1", competencyName: "React" },
      },
    })),
  } as unknown as SessionRecord;
}

const report: ModelReport = {
  assessedLevel: "mid",
  overallScore: 70,
  answersScore: 72,
  interviewScore: 65,
  questionScores: [{ position: 1, score: 80.6, feedback: "Good." }],
  competencies: [{ name: "React", level: 3 }],
  strengths: ["Clear"],
  gaps: [],
  confidence: "medium",
  confidenceNote: "Some evidence.",
  summary: "You did well.",
};

/** findOwn returns these records one after the other (the last one repeats). */
function own(...records: (SessionRecord | null)[]) {
  let i = 0;
  return mock.method(assessmentsRepository, "findOwn", async () => records[Math.min(i++, records.length - 1)] ?? null);
}
const ai = (reply: unknown) =>
  mock.method(aiService, "generateReply", async () => (typeof reply === "string" ? reply : JSON.stringify(reply)));
const saveGrade = (saved = true) => mock.method(assessmentsRepository, "saveGrade", async () => saved);

afterEach(() => mock.restoreAll());

describe("viewing a session", () => {
  it("hides the questions after the current one", async () => {
    own(session());
    const view = await assessmentsService.get(USER, ID);
    assert.equal(view.currentPosition, 1);
    assert.ok(view.questions[0]?.question);
    assert.equal(view.questions[1]?.question, null);
    assert.doesNotMatch(JSON.stringify(view), /Prompt 2/);
  });

  it("looks sessions up as the caller, and answers 404 when there is none", async () => {
    const find = own(null);
    await assert.rejects(assessmentsService.get(USER, ID), { status: 404 });
    assert.deepEqual(find.mock.calls[0]?.arguments, [USER, ID]);
  });
});

describe("answering", () => {
  const save = (saved = true) => mock.method(assessmentsRepository, "saveAnswer", async () => saved);

  it("saves the current answer and reveals the next question", async () => {
    own(session(), session({ answered: 1 }));
    const saved = save();
    const view = await assessmentsService.answer(USER, ID, { position: 1, answer: "code" });
    assert.deepEqual(saved.mock.calls[0]?.arguments, [ID, 1, "code"]);
    assert.equal(view.currentPosition, 2);
    assert.ok(view.questions[1]?.question);
  });

  for (const [name, position, answered] of [
    ["skipping ahead", 2, 0],
    ["rewriting an answer", 1, 1],
  ] as const) {
    it(`rejects ${name}`, async () => {
      own(session({ answered }));
      const saved = save();
      await assert.rejects(assessmentsService.answer(USER, ID, { position, answer: "x" }), {
        status: 409,
        code: "NOT_CURRENT_QUESTION",
      });
      assert.equal(saved.mock.callCount(), 0);
    });
  }

  it("rejects answers once every question is answered", async () => {
    own(session({ status: "interviewing", answered: 2 }));
    const saved = save();
    await assert.rejects(assessmentsService.answer(USER, ID, { position: 2, answer: "x" }), { code: "SESSION_ANSWERED" });
    assert.equal(saved.mock.callCount(), 0);
  });

  it("reports a concurrent duplicate", async () => {
    own(session());
    save(false);
    await assert.rejects(assessmentsService.answer(USER, ID, { position: 1, answer: "x" }), { code: "ALREADY_ANSWERED" });
  });
});

describe("grading", () => {
  const ready = (transcript: unknown = turns) => session({ status: "interviewing", answered: 2, transcript });

  it("refuses an unfinished session without calling the model", async () => {
    own(session({ answered: 1 }));
    const model = ai(report);
    await assert.rejects(assessmentsService.evaluate(USER, ID), { status: 409, code: "SESSION_NOT_FINISHED" });
    assert.equal(model.mock.callCount(), 0);
  });

  it("grades from the stored answers and transcript, and saves the result", async () => {
    own(ready());
    const model = ai(report);
    const saved = saveGrade();
    const result = await assessmentsService.evaluate(USER, ID);

    const evidence = JSON.stringify(model.mock.calls[0]?.arguments);
    for (const text of ["answer 1", "answer 2", "Because."]) assert.ok(evidence.includes(text), text);
    assert.equal(saved.mock.callCount(), 1);
    assert.equal(result.interviewScore, 65);
  });

  it("rounds scores, and gives 0 to questions the model skipped", async () => {
    own(ready());
    ai(report);
    saveGrade();
    const { questionScores } = await assessmentsService.evaluate(USER, ID);
    assert.deepEqual(
      questionScores.map((s) => [s.score, s.kind]),
      [[81, "coding"], [0, "conceptual"]],
    );
  });

  for (const transcript of [null, [], "junk", [{ question: "Why?" }]]) {
    it(`never invents an interview score (transcript: ${JSON.stringify(transcript)})`, async () => {
      own(ready(transcript));
      ai(report);
      saveGrade();
      assert.equal((await assessmentsService.evaluate(USER, ID)).interviewScore, null);
    });
  }

  it("returns a stored report without calling the model again", async () => {
    own(session({ status: "graded", answered: 2, report }));
    const model = ai(report);
    assert.equal((await assessmentsService.evaluate(USER, ID)).overallScore, 70);
    assert.equal(model.mock.callCount(), 0);
  });

  it("returns the other request's grade when it loses the race", async () => {
    own(ready(), session({ status: "graded", answered: 2, report: { ...report, overallScore: 99 } }));
    ai(report);
    saveGrade(false);
    assert.equal((await assessmentsService.evaluate(USER, ID)).overallScore, 99);
  });

  for (const [name, reply] of [
    ["invalid JSON", "not json"],
    ["an empty reply", ""],
    ["an incomplete report", {}],
    ["an unknown level", { ...report, assessedLevel: "wizard" }],
    ["an out-of-range score", { ...report, overallScore: 101 }],
  ] as const) {
    it(`answers 502 and saves nothing for ${name}`, async () => {
      own(ready());
      ai(reply);
      const saved = saveGrade();
      await assert.rejects(assessmentsService.evaluate(USER, ID), { status: 502 });
      assert.equal(saved.mock.callCount(), 0);
    });
  }
});

describe("POST /api/assessment-sessions", () => {
  it("requires a signed-in user", async () => {
    const response = await startSession(request("/", { body: { domain: "official" } }), undefined);
    assert.equal(response.status, 401);
  });
});

describe("POST /api/agent/sessions/{id}/transcript", () => {
  const send = (body: unknown, authorization = `Bearer ${AGENT_SECRET}`, id = ID) =>
    postTranscript(request("/", { body, headers: { authorization } }), { params: Promise.resolve({ id }) });
  const save = (saved = true) => mock.method(assessmentsRepository, "saveTranscript", async () => saved);

  it("stores the transcript", async () => {
    const saved = save();
    assert.equal((await send({ turns })).status, 204);
    assert.deepEqual(saved.mock.calls[0]?.arguments, [ID, turns]);
  });

  it("rejects bad credentials, ids and bodies without writing", async () => {
    const saved = save();
    assert.equal((await send({ turns }, "Bearer wrong")).status, 401);
    assert.equal((await send({ turns }, undefined, "not-a-uuid")).status, 400);
    assert.equal((await send({ turns: Array(7).fill(turns[0]) })).status, 400);
    assert.equal((await send({ turns, extra: true })).status, 400);
    assert.equal(saved.mock.callCount(), 0);
  });

  it("answers 404 when the session is not in its interview", async () => {
    save(false);
    const response = await send({ turns });
    assert.equal(response.status, 404);
    assert.equal((await json(response)).error?.code, "NOT_FOUND");
  });
});

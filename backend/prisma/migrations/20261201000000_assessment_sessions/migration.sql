-- Assessment sessions replace single-question attempts.
--
-- A session is a set of auto-picked questions (2 coding + 2 conceptual) answered
-- one after another, followed by one voice interview about all the answers and
-- one grade. Practice and the official interview use the same structure; only
-- official sessions set the candidate's level.
--
-- As with attempts, the server is the only writer: candidates can read their own
-- sessions and answers, never insert or change them.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Remove single-question attempts (test data only; replaced below)
-- ─────────────────────────────────────────────────────────────────────────────
DROP TABLE "public"."assessment_attempts";
DROP TYPE "public"."attempt_status";

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Enums
-- ─────────────────────────────────────────────────────────────────────────────
-- answering → interviewing (every question answered) → graded (final, read-only).
CREATE TYPE "public"."session_status" AS ENUM ('answering', 'interviewing', 'graded');

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. assessment_sessions
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE "public"."assessment_sessions" (
  "id"                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"              uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  "assessment_domain"    "public"."assessment_domain" NOT NULL,
  -- Practice sessions started from a topic card prefer that topic.
  "focus_topic"          "public"."question_topic",
  "status"               "public"."session_status" NOT NULL DEFAULT 'answering',

  -- The voice interview, [{ "question": text, "answer": text }, ...], posted by the agent.
  "interview_transcript" jsonb NOT NULL DEFAULT '[]'::jsonb,

  -- The grade.
  "assessed_level"       "public"."assessed_level",
  "overall_score"        smallint,
  "answers_score"        smallint,
  "interview_score"      smallint,
  "report"               jsonb,

  "created_at"           timestamptz NOT NULL DEFAULT now(),
  "updated_at"           timestamptz NOT NULL DEFAULT now(),
  "answers_completed_at" timestamptz,
  "graded_at"            timestamptz,

  CONSTRAINT "assessment_sessions_domain" CHECK ("assessment_domain" IN ('official', 'practice')),
  CONSTRAINT "assessment_sessions_overall_score_range"
    CHECK ("overall_score" IS NULL OR "overall_score" BETWEEN 0 AND 100),
  CONSTRAINT "assessment_sessions_answers_score_range"
    CHECK ("answers_score" IS NULL OR "answers_score" BETWEEN 0 AND 100),
  CONSTRAINT "assessment_sessions_interview_score_range"
    CHECK ("interview_score" IS NULL OR "interview_score" BETWEEN 0 AND 100),
  CONSTRAINT "assessment_sessions_transcript_is_array"
    CHECK (jsonb_typeof("interview_transcript") = 'array'),
  -- Answers are complete before the interview, and graded ⇔ the grade is stored.
  CONSTRAINT "assessment_sessions_answers_complete"
    CHECK (("status" = 'answering') = ("answers_completed_at" IS NULL)),
  CONSTRAINT "assessment_sessions_graded_complete" CHECK (
    ("status" = 'graded') = (
      "assessed_level" IS NOT NULL AND "overall_score" IS NOT NULL
      AND "answers_score" IS NOT NULL AND "report" IS NOT NULL AND "graded_at" IS NOT NULL
    )
  )
);

CREATE INDEX "assessment_sessions_user_created_idx"
  ON "public"."assessment_sessions" ("user_id", "created_at" DESC);
CREATE INDEX "assessment_sessions_user_graded_idx"
  ON "public"."assessment_sessions" ("user_id", "assessment_domain", "graded_at" DESC)
  WHERE "status" = 'graded';

CREATE TRIGGER "assessment_sessions_set_updated_at"
  BEFORE UPDATE ON "public"."assessment_sessions"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. assessment_session_questions (one row per question, in order)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE "public"."assessment_session_questions" (
  "session_id"       uuid NOT NULL REFERENCES "public"."assessment_sessions"("id") ON DELETE CASCADE,
  "position"         smallint NOT NULL,
  "question_id"      text NOT NULL,
  "question_version" integer NOT NULL,
  -- Code for coding challenges, text for conceptual questions. Locked once set.
  "answer"           text,
  "answered_at"      timestamptz,

  CONSTRAINT "assessment_session_questions_pkey" PRIMARY KEY ("session_id", "position"),
  CONSTRAINT "assessment_session_questions_question_fkey"
    FOREIGN KEY ("question_id", "question_version")
    REFERENCES "public"."questions"("question_id", "version") ON UPDATE CASCADE,
  CONSTRAINT "assessment_session_questions_position_positive" CHECK ("position" >= 1),
  CONSTRAINT "assessment_session_questions_answered_together"
    CHECK (("answer" IS NULL) = ("answered_at" IS NULL))
);

CREATE INDEX "assessment_session_questions_question_idx"
  ON "public"."assessment_session_questions" ("question_id", "question_version");

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Privileges and Row Level Security
-- ─────────────────────────────────────────────────────────────────────────────
REVOKE ALL ON "public"."assessment_sessions"          FROM "anon", "authenticated";
REVOKE ALL ON "public"."assessment_session_questions" FROM "anon", "authenticated";

-- Candidates may READ their own sessions and answers; only the server writes.
GRANT SELECT ON "public"."assessment_sessions"          TO "authenticated";
GRANT SELECT ON "public"."assessment_session_questions" TO "authenticated";

ALTER TABLE "public"."assessment_sessions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assessment_sessions_select_own" ON "public"."assessment_sessions"
  FOR SELECT TO "authenticated" USING ("user_id" = (SELECT auth.uid()));

ALTER TABLE "public"."assessment_session_questions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assessment_session_questions_select_own" ON "public"."assessment_session_questions"
  FOR SELECT TO "authenticated" USING (
    EXISTS (
      SELECT 1 FROM "public"."assessment_sessions" s
      WHERE s."id" = "session_id" AND s."user_id" = (SELECT auth.uid())
    )
  );

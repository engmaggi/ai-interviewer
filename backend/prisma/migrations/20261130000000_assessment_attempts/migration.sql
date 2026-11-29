-- Assessment attempts: one coding submission + its voice interview + its grade.
--
-- The server is the only writer. A candidate can read their own attempts but can
-- never insert or change one, so scores, transcripts and levels cannot be forged
-- from the browser:
--   • the code review is stored by POST /api/assessments/submit,
--   • the spoken answers by the voice agent (POST /api/agent/attempts/:id/transcript),
--   • the grade by POST /api/assessments/evaluate (read from these rows, once).

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Enums
-- ─────────────────────────────────────────────────────────────────────────────
-- submitted → interviewing (first spoken answer arrived) → graded (final, read-only).
CREATE TYPE "public"."attempt_status" AS ENUM ('submitted', 'interviewing', 'graded');

-- The level ladder of the results page ("junior_plus" sits between junior and mid).
CREATE TYPE "public"."assessed_level" AS ENUM ('junior', 'junior_plus', 'mid', 'mid_plus', 'senior');

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. assessment_attempts
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE "public"."assessment_attempts" (
  "id"                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"              uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  -- The exact question version that was answered.
  "question_id"          text NOT NULL,
  "question_version"     integer NOT NULL,
  -- Copied from the question so practice and interview attempts can be told apart
  -- (only official attempts move the candidate's level).
  "assessment_domain"    "public"."assessment_domain" NOT NULL,
  "status"               "public"."attempt_status" NOT NULL DEFAULT 'submitted',

  -- Step 1: the submitted code and its automated review.
  "candidate_code"       text NOT NULL,
  "code_score"           smallint NOT NULL,
  "code_feedback"        text NOT NULL,
  -- The review's follow-up question; the voice interviewer asks it first.
  "first_follow_up"      text,

  -- Step 2: the spoken interview, [{ "question": text, "answer": text }, ...].
  "interview_transcript" jsonb NOT NULL DEFAULT '[]'::jsonb,

  -- Step 3: the grade.
  "assessed_level"       "public"."assessed_level",
  "overall_score"        smallint,
  "interview_score"      smallint,
  -- Full report shown on the results page (competencies, strengths, gaps, confidence).
  "report"               jsonb,

  "created_at"           timestamptz NOT NULL DEFAULT now(),
  "updated_at"           timestamptz NOT NULL DEFAULT now(),
  "graded_at"            timestamptz,

  CONSTRAINT "assessment_attempts_question_fkey"
    FOREIGN KEY ("question_id", "question_version")
    REFERENCES "public"."questions"("question_id", "version") ON UPDATE CASCADE,
  CONSTRAINT "assessment_attempts_code_score_range" CHECK ("code_score" BETWEEN 0 AND 100),
  CONSTRAINT "assessment_attempts_overall_score_range"
    CHECK ("overall_score" IS NULL OR "overall_score" BETWEEN 0 AND 100),
  CONSTRAINT "assessment_attempts_interview_score_range"
    CHECK ("interview_score" IS NULL OR "interview_score" BETWEEN 0 AND 100),
  CONSTRAINT "assessment_attempts_transcript_is_array"
    CHECK (jsonb_typeof("interview_transcript") = 'array'),
  -- A graded attempt always has its grade, and only a graded one does.
  CONSTRAINT "assessment_attempts_graded_complete" CHECK (
    ("status" = 'graded') = (
      "assessed_level" IS NOT NULL AND "overall_score" IS NOT NULL
      AND "report" IS NOT NULL AND "graded_at" IS NOT NULL
    )
  )
);

-- "My attempts, newest first" and "my latest graded interview level".
CREATE INDEX "assessment_attempts_user_created_idx"
  ON "public"."assessment_attempts" ("user_id", "created_at" DESC);
CREATE INDEX "assessment_attempts_user_graded_idx"
  ON "public"."assessment_attempts" ("user_id", "assessment_domain", "graded_at" DESC)
  WHERE "status" = 'graded';
CREATE INDEX "assessment_attempts_question_idx"
  ON "public"."assessment_attempts" ("question_id", "question_version");

CREATE TRIGGER "assessment_attempts_set_updated_at"
  BEFORE UPDATE ON "public"."assessment_attempts"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Privileges and Row Level Security
-- ─────────────────────────────────────────────────────────────────────────────
-- Supabase grants broad default access to new tables: take it all back first.
REVOKE ALL ON "public"."assessment_attempts" FROM "anon", "authenticated";

-- Candidates may READ their own attempts. No INSERT/UPDATE/DELETE grants or
-- policies: only the server (owner role) writes, after validating the request.
GRANT SELECT ON "public"."assessment_attempts" TO "authenticated";

ALTER TABLE "public"."assessment_attempts" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assessment_attempts_select_own" ON "public"."assessment_attempts"
  FOR SELECT TO "authenticated" USING ("user_id" = (SELECT auth.uid()));

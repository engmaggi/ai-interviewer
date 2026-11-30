# Orbit — Design and Testing

**Jira board:** [ATIJMP project board](https://projectcapstone3.atlassian.net/jira/software/projects/ATIJMP/list?jql=project%20%3D%20ATIJMP%20ORDER%20BY%20cf%5B10019%5D%20ASC)

**Backend URL:** <https://ai-interviewer-5kzg.onrender.com/>
**Frontend URL:** <https://ai-interviewer-mu-eight.vercel.app/>


**Team roles:**

| Member | Responsibilities |
| --- | --- |
| Maggi | UI, frontend, IDE and voice API integration |
| Agwa | Backend, CI/CD and database |
| Matuwo | Testing, UI and task board |
| Steve | Question generation and AI model implementation |

Orbit is a developer-assessment platform. A candidate answers an assessment session —
two coding challenges in a browser IDE and two conceptual questions in writing — then
talks the answers through with an AI voice interviewer. The session is graded into a level,
per-question scores and a competency report.

This document covers:

1. **[Design and architecture](#part-1--design-and-architecture)** — the system's structure,
   the decisions behind it, and the software and architectural patterns used.
2. **[Software testing](#part-2--software-testing)** — the test strategy, what the tests
   demonstrate, and what is not tested.

Related, more detailed documents:
[`README.md`](./README.md) (running and deploying),
[`backend/docs/ARCHITECTURE.md`](./backend/docs/ARCHITECTURE.md) (backend internals, auth,
database security), [`agent/README.md`](./agent/README.md) (voice agent).

---

# Part 1 — Design and architecture

## 1.1 System overview

Orbit is a monorepo with three deployable parts and four managed services.

| Part | Path | Technology | Hosted on |
| --- | --- | --- | --- |
| Frontend | `frontend/` | Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui (Base UI), TanStack Query, Sandpack, LiveKit client | Vercel |
| Backend API | `backend/` | Next.js 16 route handlers, Prisma 7, Zod, Supabase SSR, Groq SDK | Render |
| Voice agent | `agent/` | Python 3.13, LiveKit Agents 1.9, Groq (Whisper STT, LLM, Orpheus TTS), Silero VAD | LiveKit Cloud (`us-east`) |

| Service | Used for |
| --- | --- |
| Supabase | Authentication (email + password, cookie sessions) and PostgreSQL |
| LiveKit Cloud | WebRTC voice rooms and hosting the agent |
| Groq | Grading, and the agent's speech-to-text, LLM and text-to-speech |
| Cloudflare Turnstile | Captcha on sign-up and sign-in (enforced by Supabase) |

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js UI<br/>IDE · voice screen · results]
  end
  UI -- "pages, /livekit/token" --> FE[Frontend server<br/>Vercel]
  FE -- "/api/* rewrite<br/>(same origin, cookies)" --> BE[Backend API<br/>Render]
  BE --> DB[(Supabase Postgres<br/>RLS)]
  BE --> GROQ[Groq<br/>grading]
  UI <-- "WebRTC audio" --> LK[LiveKit Cloud room]
  AG[Voice agent<br/>LiveKit Cloud] <-- "audio + data" --> LK
  AG --> GROQ2[Groq<br/>STT · LLM · TTS]
  AG -- "transcript<br/>(shared secret)" --> BE
```

**The assessment flow:**

```mermaid
sequenceDiagram
  actor C as Candidate
  participant FE as Frontend
  participant BE as Backend
  participant DB as Postgres
  participant LK as LiveKit room
  participant AG as Voice agent

  C->>FE: Start a session
  FE->>BE: POST /api/assessment-sessions {domain, topic?}
  BE->>DB: read the question pool (level rule for official)
  BE->>DB: INSERT session + 4 questions (2 coding, 2 conceptual)
  BE-->>FE: session (first question visible)
  loop each question, in order
    C->>FE: answer (code in the IDE, or text)
    FE->>BE: POST /api/assessment-sessions/{id}/answers {position, answer}
    BE->>DB: lock the answer (next question becomes visible)
  end
  FE->>FE: room token (sessionId, dispatch "orbit-interviewer")
  FE->>LK: join room
  LK->>AG: dispatch agent
  AG->>BE: GET /api/agent/sessions/{id}
  BE-->>AG: questions + written answers
  AG->>C: 3 follow-ups across the answers
  loop after each spoken answer
    AG->>BE: POST /api/agent/sessions/{id}/transcript
    BE->>DB: UPDATE transcript
  end
  C->>FE: See your results
  FE->>BE: POST /api/assessment-sessions/{id}/evaluate
  BE->>DB: read answers + transcript
  BE->>BE: grade (Groq, validated JSON)
  BE->>DB: UPDATE status = graded, level, report
  BE-->>FE: level, per-question scores, competency report
```

## 1.2 Architectural style

- **Client–server web application with a separate real-time worker.** The two Next.js apps
  handle request/response work; the voice agent is a long-running worker that joins audio
  rooms. They are separate processes because they scale and fail differently: a room lasts
  minutes and holds audio state, an API request lasts milliseconds.
- **Modular monolith backend.** One deployable API split into modules
  (`backend/src/modules/{auth,profiles,questions,assessments,ai,admin,…}`), each with its own
  schemas, service and repository. Boundaries are clear enough to extract a module later,
  without the cost of microservices.
- **Feature-sliced frontend.** Code is grouped by feature, not by file type
  (`frontend/src/features/{code-ide,voice-interview,assessment-results,practice,…}`), each
  holding its `components/`, `hooks/`, `lib/`, `api.ts` and `types.ts`. Shared primitives live
  in `components/ui` (shadcn) and `components/shared`; routes in `app/` stay thin.
- **Backend-for-frontend through same-origin rewrites.** The frontend forwards `/api/*` to the
  backend (`next.config.ts` rewrites). The browser only ever talks to one origin, so session
  cookies work without CORS, and the backend can sit on another host.

## 1.3 Key design and architecture decisions

Decisions on authentication, the profile model and migrations are recorded in
[`backend/docs/ARCHITECTURE.md` §3](./backend/docs/ARCHITECTURE.md#3-key-design-decisions).
The table below records the decisions behind the assessment features.

| # | Decision | Why | Alternatives considered |
| --- | --- | --- | --- |
| D1 | **The server owns every assessment record** (`assessment_sessions`, `assessment_session_questions`). The browser sends ids and answers; it never sends scores, transcripts or levels. | An assessment must not be forgeable. Postgres grants candidates `SELECT` on their own rows only; inserts and updates come from the server after validation. | Keeping the session in the browser (`sessionStorage`) and posting all evidence to a grading endpoint — simple, but any field could be edited in DevTools. |
| D2 | **The voice agent reads the answers from, and posts the transcript to, the backend**, authenticated with a shared secret (`AGENT_API_SECRET`, constant-time comparison). The room token carries only the session id. | The agent heard the spoken answers, so it is the trustworthy source; the written answers come from the database, not the browser. Secrets stay server-side. | Relaying the transcript through the browser (tamperable); letting the agent write to the database directly (a second writer with database credentials). |
| D3 | **Grading is idempotent and final.** `evaluate` grades once and stores the report; later calls return it. Writes are conditional on the session's status (`answering → interviewing → graded`), and `CHECK` constraints make a half-graded session impossible. | Refreshing the results page must not re-grade (cost, and a different result). Concurrent requests must not overwrite each other. | Grading on every view; locking rows. |
| D4 | **AI output is validated, and failures fail closed.** Groq is called in JSON mode; replies are parsed with Zod. An unreadable review or grade returns `502` and stores nothing. | A made-up `0/100` would count against the candidate. Validation keeps the stored report's shape stable for the UI. | Trusting free-text model output; falling back to default scores. |
| D5 | **Voice on LiveKit Cloud + a Python LiveKit Agents worker**, hosted on LiveKit Cloud. | WebRTC rooms, turn detection and agent dispatch are built in. The agent is a long-running worker with no inbound HTTP, which a free web-service tier (Render) puts to sleep; LiveKit hosts agents directly. | Running the agent inside the backend container or as a Render web service (sleeps, no free background workers). |
| D6 | **Agent region `us-east`, chosen by measurement.** Groq's responses carry `x-groq-region: dls` (Dallas). Each interview turn makes ~3 sequential Groq calls, so the agent sits next to Groq rather than next to the candidate. | Latency between turns matters more than the one-way audio path, which LiveKit relays over its own network. | `me-central` (closest to candidates, ~200 ms more per Groq round trip). |
| D7 | **Explicit agent dispatch by name.** Room tokens name the agent (`LIVEKIT_AGENT_NAME`): the deployed agent is `orbit-interviewer`, local runs are `orbit-interviewer-dev`. | Local development and production never compete for the same interview, and each agent posts to its own backend. | Automatic dispatch (any registered agent may take any room). |
| D8 | **Interview questions follow the candidate's level.** Official questions are filtered to the candidate's level and above (junior → all, mid → `developing`+, senior → `proficient`+), with a fallback to the nearest level below so nobody is left without questions. The level is the latest *assessed* level, else the registration target. Practice is unfiltered. | An interview should test at or above the candidate's level, and correct itself after an assessment. One function (`resolveInterviewLevel`) decides the level; the rule is applied in the backend, not the UI, so it cannot be bypassed by calling the API. | Filtering in the frontend (bypassable); applying the fallback per topic (every small topic falls back, so nothing is filtered). |
| D9 | **Code runs in the browser with Sandpack, set up per topic.** React questions get a live preview; JavaScript/TypeScript functions get a console and a `playground` file; HTML/CSS gets a static page; testing questions get a Jest runner against a provided component. Only the candidate's files are submitted. | No code-execution servers to secure or pay for. Matching the environment to the question type gives the candidate useful feedback. | One React sandbox for every question (functions show a blank preview; HTML and TypeScript do not compile). |
| D10 | **Questions come from the question bank (database), with UI-only extras in one fixture file** (`question-fixtures.ts`: preview data, runnable starters, provided files). | The bank is the source of truth; the extras the bank cannot store yet are isolated in one place, ready to move into columns. | Hard-coded questions in the frontend. |
| D11 | **Audio visualisation writes CSS variables from a `requestAnimationFrame` loop** (Web Audio `AnalyserNode`), not React state. | The orb and waveform react to the voice at 60 fps without re-rendering React 60 times a second. | Storing levels in state (heavy re-rendering). |
| D12 | **Design system from Figma tokens** (`globals.css`: colours, radii, type scale) with shadcn/ui primitives, and every screen responsive mobile-first (mobile < 640 px, tablet 640–1023 px, desktop ≥ 1024 px, following the Figma responsive frames). | One visual language; components compose instead of being restyled per screen. | Ad-hoc styles per page. |
| D13 | **Server state through TanStack Query; forms through react-hook-form + Zod.** | Caching, retries and loading/error states are handled consistently; the same Zod schemas validate input on both sides. | Hand-written `useEffect` fetching. |
| D14 | **Two env files per app.** `.env` holds the full deployment set (pasted into the hosting dashboard), `.env.local` holds local overrides (for example `BACKEND_URL=http://localhost:3001`). Both are git-ignored; `.env.example` lists every variable. | Everyone shares the same deployment values while each machine keeps its own local ones. Secrets never enter git. | One shared file with secrets committed; per-developer copies that drift. |
| D15 | **An assessment is a session of several questions, not one.** The backend picks 2 coding challenges + 2 conceptual questions (different topics where possible; a practice topic card puts its topic first), answered strictly in order with each answer locked once saved, then one voice interview and one grade. Practice and the official interview share the structure; only official sessions set the level. | One question is too little evidence for a level. Mixing code and concepts covers more competencies; locking answers in order makes it an exam rather than a scratchpad. The picker is a pure function (`pick-questions.ts`) with an injectable random source, so it can be tested deterministically. | One coding question per assessment; letting candidates choose their questions; free navigation between questions. |

## 1.4 Software and architectural patterns used

| Pattern | Where | Purpose |
| --- | --- | --- |
| **Layered architecture** (route → service → repository → database) | `backend/src/app/**/route.ts`, `modules/*/*.service.ts`, `modules/*/*.repository.ts` | Each layer has one job; dependencies point downward. Routes hold no business rules, services hold no SQL. |
| **Repository** | `assessments.repository.ts`, `questions.repository.ts`, `profiles.repository.ts` | Hides Prisma behind intention-revealing methods (`saveTranscript`, `saveGrade`, `latestOfficialLevel`). |
| **Service layer** | `assessments.service.ts`, `questions.service.ts` | Orchestrates use cases (start a session, save an answer, record the transcript, evaluate) and owns business rules. |
| **Guard / interceptor** | `route()` wrapper (errors → JSON, CSRF origin check), `requireUser`, `requireAdmin`, `requireAgent`, frontend `proxy.ts` | Cross-cutting checks in one place instead of in every handler. |
| **Schema validation at the boundary (DTOs)** | Zod schemas in `*.schemas.ts`, model-output schemas | Every request body, query, route param and AI reply is validated before use. |
| **Facade / adapter** | `aiService` (Groq), `lib/api/client.ts` (fetch + error mapping), `useLiveKitRoom` (LiveKit room API) | Wraps third-party APIs behind small, app-specific interfaces. |
| **Strategy** | `getSandboxSetup(question)` picks a sandbox strategy per topic; the session picker chooses per kind (coding / conceptual) | Adding a question type means adding a strategy, not editing every caller. |
| **State machine** | Session status `answering → interviewing → graded`, answers locked in order; voice status (`connecting`, `listening`, `speaking`, …); agent presence (`waiting`, `present`, `left`) | Explicit states make illegal transitions impossible (enforced in SQL for sessions). |
| **Idempotency + conditional writes** | `evaluate` returns the stored grade; `updateMany … where status …` | Safe retries and no lost updates without locks. |
| **Observer / publish–subscribe** | LiveKit room events and participant attributes (progress `orbit.turn`), text streams (live captions), TanStack Query subscriptions, `useSyncExternalStore` over `sessionStorage` | Components react to external state changes instead of polling. |
| **Container / presentational components** | `ResultsView` (presentational) used by `ResultsScreen` (one session) and `SkillProfileScreen` (latest graded interview) | One view, two data sources, no duplicated UI. |
| **Custom hooks** | `useLiveKitRoom`, `useAudioLevels`, `useAgentJoinTimeout`, `useStartVoiceInterview`, `useAssessmentReport` | Stateful logic separated from markup and reused across screens. |
| **Composition** | shadcn `Card`, `Button`, `Badge` composed into feature cards | Screens are built from primitives instead of one-off variants. |
| **Single source of truth** | `resolveInterviewLevel` (effective level), design tokens, `question-fixtures.ts`, `.env.example` | Each rule or value is defined once. |
| **Defence in depth** | API guards + Postgres RLS + column privileges + `CHECK` constraints | A bug in one layer does not expose or corrupt data. |
| **Fail closed** | AI parse failures → `502`, missing agent secret → `503` | Errors never turn into silent wrong results. |

## 1.5 Data model

The assessment features add one table to the existing auth and question-bank schema.
SQL migrations in `backend/prisma/migrations/` are the source of truth; `schema.prisma`
mirrors them.

```mermaid
erDiagram
  profiles ||--o{ assessment_sessions : "takes"
  assessment_sessions ||--|{ assessment_session_questions : "contains"
  questions ||--o{ assessment_session_questions : "asked as"
  competencies ||--o{ questions : "measured by"
  developer_roles ||--o{ profiles : "role"

  profiles {
    uuid id PK "= auth.users.id"
    text display_name
    target_seniority target_seniority "junior | mid | senior"
  }
  questions {
    text question_id PK
    int version PK
    question_type question_type
    assessment_domain assessment_domain "practice | official | behavioural"
    question_topic topic
    proficiency_level target_proficiency
  }
  assessment_sessions {
    uuid id PK
    uuid user_id FK
    assessment_domain assessment_domain "official | practice"
    question_topic focus_topic "practice topic card"
    session_status status "answering | interviewing | graded"
    jsonb interview_transcript
    assessed_level assessed_level "junior ... senior"
    smallint overall_score
    smallint answers_score
    jsonb report
  }
  assessment_session_questions {
    uuid session_id PK, FK
    smallint position PK
    text question_id FK
    int question_version FK
    text answer "code or text, locked once set"
    timestamptz answered_at
  }
```

Security rules on both session tables: `REVOKE ALL` from client roles, `GRANT SELECT` to
`authenticated`, RLS so a candidate sees only their own sessions (and the questions of those
sessions), no insert/update/delete grants. Score ranges, the transcript shape, "answers are
complete before the interview" and "graded ⇔ grade present" are `CHECK` constraints.

## 1.6 Security summary

| Threat | Control |
| --- | --- |
| Reading or changing someone else's data | Postgres RLS + column privileges; user-scoped queries run through `withUserContext` (RLS applies even to server code) |
| Forging a score, transcript or level | The server is the only writer (D1–D3); the browser sends ids only |
| Fake transcripts from outside | Agent endpoint requires `AGENT_API_SECRET` (constant-time comparison) |
| Cross-site request forgery | `route()` rejects state-changing requests whose `Origin` is not the app (or `ALLOWED_ORIGINS`) |
| Unauthenticated use | Backend guards on every route; frontend `proxy.ts` redirects signed-out users from every non-public page, including `/livekit/token` |
| Leaked secrets | Secrets only in git-ignored env files and hosting dashboards; never `NEXT_PUBLIC_*`; LiveKit keys and the agent secret stay server-side |
| Bots on sign-up | Turnstile captcha enforced by Supabase |

## 1.7 Known limitations and trade-offs

- **Free-tier cold starts.** An idle agent on LiveKit's Build plan takes 10–20 s to start;
  the voice screen waits 30 s before showing "the interviewer hasn't joined".
- **Text-to-speech quota.** Groq's free Orpheus tier allows about 3,600 TTS tokens a day
  (≈ 7 interviews).
- **Ending early.** If a candidate ends the interview while the last answer is still being
  stored, that answer may be missing from the grade.
- **Room tokens trust their metadata.** `/livekit/token` requires sign-in but does not check
  that the `sessionId` belongs to the caller. Session ids are random UUIDs, the agent only
  reads sessions that are in their interview, and graded sessions cannot change, so the risk
  is low; verifying ownership is a planned hardening.
- **Question extras live in the frontend** (`question-fixtures.ts`) until the question bank
  has columns for them.
- **Interview coverage.** All official coding challenges are currently `proficient`, so a
  senior candidate's coding questions come from the fallback until `advanced` ones are added.
- **Loading coding questions** makes one `/api/questions` request per topic (the endpoint
  filters by a single topic); a dedicated endpoint would make it one request.

---

# Part 2 — Software testing

How to run the tests, and what each file contains, is in [`README.md`](./README.md#tests).
This part explains the strategy, what the tests demonstrate and what they do not.

## 2.1 Strategy

The tests concentrate on rules whose failure would be costly (access control, account
privacy, answer locking, grading) and run without any external service.

| Level | Location | Tests | What is real | What is replaced |
| --- | --- | --- | --- | --- |
| Backend unit | `backend/tests/unit/` | 66 | Schemas, error mapping, HTTP wrapper, agent guard, question selection | Nothing beyond test env values |
| Backend integration | `backend/tests/integration/` | 54 | Auth: routes, services and the Supabase client. Assessments: the service, plus the session-start (signed-out case) and transcript routes | Supabase's HTTP API, cookies, repositories (database), `aiService` (Groq) |
| Frontend unit | `client.test.ts`, `schemas.test.ts` | 14 | API client, form-error mapping, form validation | `fetch` |
| Frontend component | `features/auth/components/*.test.tsx` | 28 | Auth forms and panels, rendered and used as a user would | API calls, router, captcha |
| **Total** | | **162** | | |

## 2.2 Testing decisions

| # | Decision | Why | Trade-off |
| --- | --- | --- | --- |
| T1 | **Backend tests use Node's test runner with `tsx`.** | Both were already available, so no dependency or lockfile change was needed. | The frontend uses Jest, so the repository has two runners. |
| T2 | **Tests are hermetic.** `support/setup.ts` overrides the env values and makes any unstubbed `fetch` throw. | A test cannot reach the real Supabase or Groq, and needs no secrets in CI. | Behaviour of the real services is not tested. |
| T3 | **Fakes sit at the edges** (Supabase's HTTP API, repositories, `aiService`). | The code between the route and the edge is the real code, including the Supabase client. | SQL and row-level security are outside the tests. |
| T4 | **Randomness is injected.** The session picker is checked over 50 seeded shuffles. | Failures are reproducible, and the rules are checked for many orders (D15). | Seeds sample the possible orders; they do not prove every one. |
| T5 | **Refusals also check for side effects**: where it matters, a rejected request must not call Supabase, the model or the repository. | A correct status code after an incorrect write would otherwise pass. | Tests know which edge would be called. |

## 2.3 Requirements and the tests that check them

| Requirement | Checked by |
| --- | --- |
| Nobody can register as an admin or promote themselves through the API | `accountType` is rejected by the schemas, `/register` and `PATCH /api/me` |
| Registration does not reveal which emails have accounts | New and existing emails get an identical status and body |
| Session cookies are unreadable to scripts | Login sets only `HttpOnly` cookies |
| Cross-site requests are refused (§1.6) | Foreign and lookalike origins on POST, PUT, PATCH and DELETE |
| Admin access is checked on every call | Anonymous, ordinary, deleted and mismatched-session callers are refused by `requireAdmin` |
| Only the agent can post transcripts (D2) | Wrong, missing or malformed secrets; fails closed when unconfigured |
| Questions are answered in order, once, and later ones stay hidden (D15) | Skipping, rewriting, concurrent duplicates, hidden prompts |
| Grading happens once (D3) | Stored report reused; a lost race returns the winner's grade |
| Bad AI output is never stored (D4) | Five malformed replies: each gives `502` and no write |
| No interview score without spoken answers | Missing, empty and malformed transcripts |
| Questions match the candidate's level (D8) | Level floor and fallback, per question type |
| Internal errors do not leak | Unexpected errors return a generic `500` |

These check the application layer. The database rules behind several of them (D1, D3, §1.6)
are not exercised (§2.6).

## 2.4 Do the tests detect faults?

Passing tests only show that the code and the tests agree. To check that they fail when they
should, 24 faults were introduced by hand, one at a time, in a scratch copy of the backend
(for example: disabling the origin check, skipping the admin check, dropping the captcha
token, revealing later questions).

| Run | Detected |
| --- | --- |
| First | 23 of 24 |
| After adding a test for the missed fault | That fault was detected too |

The missed fault removed `requireAdmin`'s second session check. This was a manual, selected
sample, not a mutation-testing tool or a coverage figure, and it covered the backend only.

## 2.5 Continuous integration

Every pull request, and every push to `main` or `live`, runs:

- **Backend:** lint, typecheck, unit and integration tests, build.
- **Frontend:** lint, typecheck, Jest, build.

Deployment needs these to pass, so a failing test stops the backend deploy to Render
(`main`) or the frontend deploy to Vercel (`live`).




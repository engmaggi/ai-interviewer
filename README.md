# Orbit (AI Interviewer)

Monorepo for Orbit: a coding assessment with an AI voice follow-up interview.

| Part | Path | What it does | Hosted on |
| --- | --- | --- | --- |
| Frontend (Next.js) | [`frontend/`](./frontend) | UI, code IDE, voice screen, LiveKit room tokens (`/livekit/token`) | Vercel |
| Backend (Next.js API) | [`backend/`](./backend) | Auth, question bank, assessment sessions and AI grading (`/api/*`) | Render |
| Voice agent (Python) | [`agent/`](./agent) | Joins the LiveKit room and runs the spoken interview | LiveKit Cloud (`us-east`) |

External services: **Supabase** (auth + Postgres), **LiveKit Cloud** (voice rooms + agent
hosting), **Groq** (grading, and the agent's speech-to-text, LLM and text-to-speech).

Design decisions, architectural patterns and testing are documented in
[`DESIGN_AND_TESTING.md`](./DESIGN_AND_TESTING.md).

```
Browser ──► Frontend :3000 ──(/api/* rewrite)──► Backend :3001 ──► Supabase, Groq
   │              └─ /livekit/token
   └──── audio ────► LiveKit Cloud room ◄──── Voice agent ──► Groq
```

The flow: start a **session** — the interview assessment (`/assessments`) or a practice
topic (`/practice`). The backend picks **2 coding challenges + 2 conceptual questions**;
the candidate answers them in order (code in the IDE, concepts in writing; each answer is
locked once saved) → one voice interview about all the answers
(`/assessments/voice-interview/<sessionId>`) → one grade
(`/assessments/results/<sessionId>`). The latest graded interview is the **Skill profile**.

Sessions are stored in `assessment_sessions` + `assessment_session_questions` (Supabase).
The server is their only writer, so nothing a candidate edits in the browser reaches the grade:

| Step | Who writes it | Endpoint |
| --- | --- | --- |
| Start: pick the questions | backend | `POST /api/assessment-sessions` `{ domain, topic? }` |
| Each answer, in order (locked) | backend | `POST /api/assessment-sessions/{id}/answers` |
| The interview reads the answers | the voice agent (shared secret) | `GET /api/agent/sessions/{id}` |
| Spoken answers | the voice agent (shared secret) | `POST /api/agent/sessions/{id}/transcript` |
| Level + report (graded once, then stored) | backend | `POST /api/assessment-sessions/{id}/evaluate` |

Interview (official) questions are picked for the candidate's latest **assessed** level and
above, or their registration target before their first graded interview. Practice is open
to every level and never changes the assessed level.

---

## 1. Prerequisites (once)

- **Node.js 22** and npm
- **Python 3.11+** (the agent runs on 3.13) — only to run the agent locally
- **LiveKit CLI** (`lk`) — to deploy and watch the agent
  ```powershell
  winget install LiveKit.LiveKitCLI
  ```
  Open a new terminal and check `lk --version`. If `lk` is not found, winget did not add it
  to `PATH`; add its folder once (the path from the install output, usually
  `%LOCALAPPDATA%\Microsoft\WinGet\Packages\LiveKit.LiveKitCLI_*`) and restart VS Code:
  ```powershell
  $lkDir = (Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Directory -Filter "LiveKit.LiveKitCLI_*").FullName
  [Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path", "User") + ";$lkDir", "User")
  ```
- Access to the team's **Supabase**, **LiveKit Cloud** and **Groq** keys

### Env files: `.env` vs `.env.local`

Each app reads two files, both **git-ignored** (never commit them — `.env` holds secrets too):

| File | Holds | Example |
| --- | --- | --- |
| `.env` | **The full deployment set** (every variable, production values, secrets included). It's the copy you paste into the hosting dashboard. | `BACKEND_URL=https://ai-interviewer-5kzg.onrender.com` |
| `.env.local` | Your local overrides and local-only settings | `BACKEND_URL=http://localhost:3001`, `ALLOWED_ORIGINS=http://localhost:3000` |

`.env.local` wins over `.env` (Next.js, and the agent's `python-dotenv` load order), so on
your machine the local values apply. Local-only settings such as `ALLOWED_ORIGINS=localhost`
go **only** in `.env.local`. `.env.example` (committed) lists every variable without values.

**Deploying env changes.** Vercel and Render don't read these files — paste the app's `.env`
into the dashboard (both accept a whole `.env` at once):

- **Vercel** (frontend): Project → Settings → Environment Variables → paste `frontend/.env`
  → choose *Production* (and *Preview* if used) → **redeploy**. `NEXT_PUBLIC_*` values are
  baked in at build time, so they only change with a new build.
- **Render** (backend): Service → Environment → *Add from .env* → paste `backend/.env` → save
  (Render redeploys).
- **LiveKit Cloud** (agent): `lk agent update-secrets --secrets-file .env.agent` from `agent/`.

Keep `.env` in sync with what is actually in the dashboards; if they differ, the dashboard wins.

What the URL variables mean (easy to mix up):

| Variable | App | Must be |
| --- | --- | --- |
| `BACKEND_URL` | frontend | Where `/api/*` is forwarded: Render, or `http://localhost:3001` locally |
| `NEXT_PUBLIC_APP_URL` | frontend | The address people open: the Vercel URL, or `http://localhost:3000` locally |
| `NEXT_PUBLIC_APP_URL` | backend | Also the **frontend** address people open (not the Render URL): it's where email links land after `/auth/confirm`, and the origin the CSRF check accepts |
| `ALLOWED_ORIGINS` | backend | Extra frontend origins the CSRF check accepts (comma-separated) |

---

## 2. Backend (port 3001)

```powershell
cd backend
copy .env.example .env.local     # then fill it in (see backend/docs/SETUP_GUIDE.md)
npm install
npm run dev -- -p 3001
```

In `backend/.env.local`, besides the Supabase/database values:

| Variable | Why |
| --- | --- |
| `GROQ_API_KEY` | AI grading of sessions (`/api/assessment-sessions/{id}/evaluate`) |
| `ALLOWED_ORIGINS=http://localhost:3000` | Local only. The CSRF check otherwise rejects the local frontend with **"Cross-origin requests are not allowed."** Never set `localhost` on Render. |

> Use `.env.local`: `npm run questions:import` and `npm run db:verify` read that file.
> (`npm run dev` also reads `.env`.)

Check: <http://localhost:3001/api/health> → `{"data":{"status":"ok"}}`.
API docs in development: <http://localhost:3001/api/docs>.

---

## 3. Frontend (port 3000)

```powershell
cd frontend
copy .env.example .env.local     # then fill it in
npm install
npm run dev
```

In `frontend/.env.local`:

| Variable | Value |
| --- | --- |
| `BACKEND_URL` | `http://localhost:3001` while working on backend code; `https://ai-interviewer-5kzg.onrender.com` to use the hosted API |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | The LiveKit Cloud project (server only, never `NEXT_PUBLIC_`) |
| Supabase / Turnstile values | See the comments in `.env.example` |

`BACKEND_URL` is read when the dev server starts: **restart `npm run dev` after changing it.**
Make sure only one frontend is running (Next refuses a second one, and an old one keeps the old URL).

Open <http://localhost:3000> and sign in.

> The hosted Render API only has what is deployed there. A new backend route (for example
> one from your branch) returns 404 → "Something went wrong" until you point `BACKEND_URL`
> at your local backend or deploy it.

---

## 4. Voice agent

The agent is **deployed on LiveKit Cloud** (agent `CA_KkbfctjTt4T6`, region `us-east`, the
closest to Groq's servers) under the dispatch name **`orbit-interviewer`**. The frontend's
room token names the agent to send (`LIVEKIT_AGENT_NAME`), so:

| `LIVEKIT_AGENT_NAME` in the frontend | Who runs the interview | It stores answers on |
| --- | --- | --- |
| `orbit-interviewer` (default, deployed site) | the LiveKit Cloud agent | the Render backend |
| `orbit-interviewer-dev` (your `.env.local`) | your `python agent.py dev` (§4.3) | your local backend |

The two never compete for the same interview.

### 4.1 One-time CLI setup

Register the project in the CLI so `lk` works without a browser login (values from
`agent/.env.local`):

```powershell
lk project add orbit --url <LIVEKIT_URL> --api-key <LIVEKIT_API_KEY> --api-secret <LIVEKIT_API_SECRET> --default
```

### 4.2 Everyday commands (run from `agent/`, which holds `livekit.toml`)

| Command | What it does |
| --- | --- |
| `lk agent status` | Is the agent running, which version, which region |
| `lk agent logs` | Live logs (use while testing an interview) |
| `lk agent deploy` | Ship your changes to `agent.py` / `requirements.txt` (builds on LiveKit's servers; Docker is not needed locally) |
| `lk agent update-secrets --secrets-file .env.agent` | Change the agent's secrets (restarts it) |
| `lk agent versions` / `lk agent rollback` | List versions / go back to a previous one |

`agent/.env.agent` (git-ignored) holds the deployed agent's secrets: `GROQ_API_KEY`,
`ORBIT_API_URL` (the Render backend) and `ORBIT_AGENT_SECRET` (= `AGENT_API_SECRET` on
Render). Never put `LIVEKIT_*` in it — LiveKit Cloud injects those.

### 4.3 Running the agent locally (only when changing agent code)

```powershell
cd agent
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env.local     # LiveKit keys + GROQ_API_KEY + ORBIT_* (see below)
python agent.py dev
```

`agent/.env.local` needs `ORBIT_AGENT_NAME=orbit-interviewer-dev`,
`ORBIT_API_URL=http://localhost:3001` and `ORBIT_AGENT_SECRET` (= `AGENT_API_SECRET` in
`backend/.env.local`); `frontend/.env.local` needs `LIVEKIT_AGENT_NAME=orbit-interviewer-dev`.
With the local backend, run the local agent: the deployed one stores answers on Render,
which can't see your machine. **Stop it (`Ctrl+C`) when you are done** — see the TTS quota below.

More detail: [`agent/README.md`](./agent/README.md).

---

## 5. Try the full flow

1. Backend (§2) and frontend (§3) running, and the agent that matches `LIVEKIT_AGENT_NAME`:
   your local `python agent.py dev` (§4.3), or the deployed one (`lk agent status`).
2. Sign in at <http://localhost:3000>.
3. **Assessments → Start assessment** (questions for your level), or **Practice** → a topic
   card. Answer the 4 questions in order: code in the IDE, concepts in the text box; each
   **Save and continue** locks that answer.
4. After the last answer, **Start the voice interview** and allow the microphone. The first
   interview after the agent has been idle can take **10–20 s** to start (free plan cold
   start); the screen waits 30 s before saying the interviewer hasn't joined.
5. Answer the three follow-ups (wait for each question to finish — speech during the
   interviewer's turn is ignored). Then **See your results**. Official sessions also update
   **Skill profile**.

---

## 6. Troubleshooting

| Symptom | Cause → fix |
| --- | --- |
| "Something went wrong" on Submit | The backend returned non-JSON (usually a 404 from the hosted API, or the backend is down). Point `BACKEND_URL` at the local backend, restart the frontend. |
| "Cross-origin requests are not allowed." | Add `ALLOWED_ORIGINS=http://localhost:3000` to `backend/.env.local`. |
| "The interviewer hasn't joined" | `lk agent status` / `lk agent logs`. Running locally? Check `python agent.py dev` printed `registered worker`. |
| Interviewer goes silent mid-sentence | Groq TTS daily quota (~3,600 tokens ≈ 7 interviews) is used up; the agent log shows `Groq TTS failed (HTTP 429) … per day`. |
| `lk : The term 'lk' is not recognized` | The CLI folder is not on `PATH` (§1). |
| `lk … authentication failed: 400` | The CLI has no project configured — run §4.1. |
| Results show only the code score, no interview score | The agent couldn't store the answers. Its log shows `transcript save failed` (wrong `ORBIT_AGENT_SECRET`/`ORBIT_API_URL`) or `transcript not saved` (missing settings). |
| `Invalid agent credentials` (401) in the agent log | `ORBIT_AGENT_SECRET` ≠ the backend's `AGENT_API_SECRET`. |
| 500 right after pulling a new migration | Run `npm run db:migrate` and `npm run db:generate` in `backend/`, then **restart** the backend (a running server keeps the old Prisma client). |
| A new frontend says "Another next dev server is already running" | Stop the old one (`taskkill /PID <pid> /F`, the PID is in the message). |

---

## Tests

```bash
cd backend
npm test        # 120 tests

cd ../frontend
npm test        # 42 tests
```

No `.env` values are needed: the tests replace Supabase, the database and Groq with fakes.

### Backend (Node's test runner + `tsx`)

| File | Type | Tests | Covers |
| --- | --- | --- | --- |
| [`backend/tests/unit/auth.test.ts`](./backend/tests/unit/auth.test.ts) | Unit | 42 | Validation, auth error mapping, voice agent secret |
| [`backend/tests/unit/http.test.ts`](./backend/tests/unit/http.test.ts) | Unit | 14 | Origin (CSRF) check, error responses, request parsing |
| [`backend/tests/unit/question-selection.test.ts`](./backend/tests/unit/question-selection.test.ts) | Unit | 10 | Picking session questions, filtering by level |
| [`backend/tests/integration/auth.test.ts`](./backend/tests/integration/auth.test.ts) | Integration | 29 | Register, login, logout, password reset, `/api/me`, admin guard |
| [`backend/tests/integration/assessments.test.ts`](./backend/tests/integration/assessments.test.ts) | Integration | 25 | Answer order, grading, transcripts |

Shared helpers: [`setup.ts`](./backend/tests/support/setup.ts) (fake env, cookies and Supabase;
import it first in every test file) and [`http.ts`](./backend/tests/support/http.ts) (requests and responses).

### Frontend (Jest + Testing Library)

| File | Tests | Covers |
| --- | --- | --- |
| [`client.test.ts`](./frontend/src/lib/api/client.test.ts) | 10 | API client and form errors |
| [`schemas.test.ts`](./frontend/src/features/auth/schemas.test.ts) | 4 | Auth form validation |
| [`auth-card.test.tsx`](./frontend/src/features/auth/components/auth-card.test.tsx) | 3 | Auth card |
| [`register-form.test.tsx`](./frontend/src/features/auth/components/register-form.test.tsx) | 6 | Registration form |
| [`sign-in-form.test.tsx`](./frontend/src/features/auth/components/sign-in-form.test.tsx) | 6 | Sign-in form |
| [`forgot-password-form.test.tsx`](./frontend/src/features/auth/components/forgot-password-form.test.tsx) | 5 | Forgot-password form |
| [`verify-email-panel.test.tsx`](./frontend/src/features/auth/components/verify-email-panel.test.tsx) | 5 | Verify-email page |
| [`sign-out-button.test.tsx`](./frontend/src/features/auth/components/sign-out-button.test.tsx) | 3 | Sign-out button |

Configuration: [`jest.config.ts`](./frontend/jest.config.ts) and [`jest.setup.ts`](./frontend/jest.setup.ts).

---

## 7. Deploy

- **Vercel (frontend):** Root Directory `frontend`. Set `BACKEND_URL` (the Render API) and the
  LiveKit and Supabase variables.
- **Render (backend):** Root Directory `backend`. Set `GROQ_API_KEY`, `AGENT_API_SECRET` and
  the Supabase variables. Do **not** set `ALLOWED_ORIGINS` to `localhost`.
- **LiveKit Cloud (agent):** `cd agent` then `lk agent deploy` (§4.2). The agent is not hosted
  on Render: it's a long-running worker with no inbound HTTP, which Render's free tier puts to sleep.
- **Database:** new migrations in `backend/prisma/migrations/` are applied with
  `npm run db:migrate` (never `prisma migrate dev` / `db push`; see `backend/docs/ARCHITECTURE.md` §11).

### CI/CD (GitHub Actions)

| Workflow | Tests (every pull request, pushes to `main` and `live`) | Deploys, only if the tests passed |
| --- | --- | --- |
| `backend.yml` | lint, typecheck, unit + integration tests, build | push to **`main`** → Render, then waits until `/api/health` reports the commit |
| `frontend.yml` | lint, typecheck, Jest, build | push to **`live`** → waits for the backend, then `vercel deploy --prod` |

Release: merge to `main` (backend), then `main` into `live` (frontend). The frontend job waits up
to 30 minutes until the live backend includes every backend change of the commit it deploys.

One-time setup in GitHub → Settings, **before** this reaches `main`:

| Name | Where in GitHub | Value from |
| --- | --- | --- |
| `RENDER_BACKEND_URL` | Actions → Variables (repository) | `https://ai-interviewer-5kzg.onrender.com` |
| `RENDER_DEPLOY_HOOK_URL` | Environment `production-backend` (branch `main` only), secret | Render → Service → Settings → Deploy Hook |
| `VERCEL_TOKEN` | Environment `production-frontend` (branch `live` only), secret | Vercel → Account Settings → Tokens |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Environment `production-frontend`, secret | Vercel → Team / Project → Settings → General |

Render: branch `main`, Auto-Deploy **off**. Vercel: production branch `live`; `frontend/vercel.json`
stops it from deploying `live` by itself. Migrations and the agent are not automated.

**Order when a change spans the three** (as the attempts feature does): database migration →
backend on Render (with `AGENT_API_SECRET`) → agent (`lk agent update-secrets --secrets-file
.env.agent`, then `lk agent deploy`) → frontend on Vercel. The agent's new name
(`orbit-interviewer`) only receives rooms from a frontend that sends it.

# InterviewIQ

Prepare smarter. Interview better.

**Live site:** https://interviewiq-aihelp.onrender.com (on a free plan, so the first visit can take up to a minute)

InterviewIQ runs practice interviews written from your resume and the job you want. It marks up your own words, scores each answer on six criteria, and builds the next question from your last answer.

![Landing page](docs/screenshots/landing.png)

| Live feedback | Results | Dashboard |
| --- | --- | --- |
| ![Feedback on an answer](docs/screenshots/interview.png) | ![Interview results](docs/screenshots/results.png) | ![Dashboard](docs/screenshots/dashboard.png) |

These screenshots show the real app with a made-up account. The feedback text in them was scripted for testing, not written by a live model.

## Features

- **Resumes**: upload PDFs, see the extracted text, skills, work, projects and education, and keep up to 10.
- **Job descriptions**: compare a posting with a resume. Shows matching and missing skills, likely topics, and an estimate that is labelled as an estimate.
- **Interviews**: technical, behavioral, system design, HR or mixed; 5, 6 or 8 questions; feedback after each answer or at the end; typed or spoken answers.
- **Adaptive questions**: a strong answer raises the difficulty, a weak or skipped one lowers it. The interviewer can follow up on what you said.
- **Evaluation**: notes on exact phrases, six criteria, what was missing, a stronger version, and a STAR breakdown for behavioral answers.
- **Results**: summary, strengths, practice plan, a "practice weak areas" interview, and PDF export.
- **History and progress**: search, filter, sort, trends by type and skill. Nothing is charted until there is enough data.
- **Demo mode**: without an AI key everything still runs, with sample feedback that is labelled everywhere and never counted in your scores.

## Tech stack

| Part | Tools |
| --- | --- |
| Client | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, React Hook Form, Zod, Recharts, Framer Motion |
| Server | Node 22, Express 5, TypeScript, Mongoose, Zod, bcrypt, JWT, PDFKit |
| Data | MongoDB. Resume files go to GridFS, or to Cloudinary if configured |
| AI | Google Gemini, with Groq as an alternative |
| Tests | Vitest, React Testing Library, Supertest |

## Architecture

```
client/            React app
  src/pages        one file per screen
  src/components   shared UI; landing/ holds the marketing demos
  src/services     API client with silent session refresh
server/
  src/routes       endpoint table
  src/controllers  HTTP in and out
  src/services     interviews, scoring, analytics, retrieval, storage
  src/services/ai  provider interface, Gemini, Groq
  src/prompts      one file per AI task
  src/models       Mongoose schemas
  tests/           run against a real MongoDB
```

**AI calls.** Every task goes through one provider interface and asks for JSON that is checked with Zod. Invalid output is retried, then falls back to the next model. Resume and job text is passed as quoted data, and prompts tell the model not to follow instructions inside it. The server computes overall scores from the criteria, and drops any quoted phrase that is not in the answer word for word.

**Retrieval.** Resumes are split into chunks. With Gemini embeddings, the closest chunks are found by Atlas Vector Search if `ATLAS_VECTOR_INDEX` is set, or by comparing vectors in the server if not. Without embeddings, keyword ranking is used.

**Sessions.** A 15-minute access token and a 30-day rotating refresh token, both in HttpOnly cookies. Reusing an old refresh token ends that session. Requests that change data need a custom header and an allowed origin.

## Installation

You need Node 22.12 or newer.

```bash
git clone https://github.com/Saurabh1616/interviewiq.git
cd interviewiq
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173. Without `MONGODB_URI`, the first start downloads a local MongoDB (about 100 MB) into `server/.data`. Add `GEMINI_API_KEY` to `.env` for real feedback. A free key comes from [Google AI Studio](https://aistudio.google.com/apikey).

## Environment variables

`.env.example` lists all of them with comments. These matter most:

| Name | Needed | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | production | Database connection string |
| `JWT_SECRET` | production | Signs access tokens, 32 characters or more |
| `CLIENT_URL` | production | Address people open. Used for allowed origins and email links |
| `TRUST_PROXY_HOPS` | production | 1 on Render alone, 2 with Vercel in front |
| `GEMINI_API_KEY` | for real feedback | Primary AI provider |
| `GROQ_API_KEY` | optional | Alternative AI provider |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | for Google sign-in | From a Google OAuth client whose redirect address is `CLIENT_URL` + `/api/auth/google/callback`. Without them the button is hidden |
| `SMTP_URL`, `MAIL_FROM` | for password reset | Without them, production says resets are unavailable |
| `CLOUDINARY_*` | optional | Stores resume files outside the database |
| `ATLAS_VECTOR_INDEX` | optional | Name of a vector index on `resumechunks.embedding`: 768 dimensions, cosine, with `resumeId` as a filter field |

## API

All paths start with `/api`. Except for the first group, `/health` and `/meta`, they need a session. Requests that change data need the header `x-requested-with: interviewiq`.

| Method and path | Does |
| --- | --- |
| `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh` | Sessions |
| `GET /auth/google`, `/auth/google/callback` | Google sign-in |
| `POST /auth/forgot-password`, `/auth/reset-password` | Password reset |
| `GET`, `PATCH`, `DELETE /auth/me` | Read, update or delete the account |
| `GET /resumes`, `POST /resumes/upload` | List and upload (field `file`) |
| `GET`, `DELETE /resumes/:id`, `GET /resumes/:id/file` | One resume, and its PDF |
| `POST /resumes/:id/reanalyze` | Read the resume again with AI |
| `GET`, `POST /jobs`, `GET`, `DELETE /jobs/:id` | Job descriptions |
| `POST /jobs/:id/analyze` | Compare with a resume |
| `POST /interviews/generate`, `/interviews/start` | Prepare and begin |
| `GET /interviews`, `GET`, `DELETE /interviews/:id` | History |
| `POST /interviews/:id/answer`, `/next-question`, `/complete` | Run an interview |
| `POST /interviews/:id/answers/:questionId/evaluate`, `/finalize` | Score what could not be scored earlier |
| `GET /interviews/:id/report.pdf` | PDF report |
| `GET /analytics/dashboard`, `/analytics/progress` | Statistics |
| `GET /health`, `/meta` | Status, and which AI provider is active |

Errors look like `{ "error": { "code", "message", "details" } }`.

## Testing

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Server tests start a temporary MongoDB. To use one that is already running, set `TEST_MONGODB_URI=mongodb://127.0.0.1:27017`. AI responses in tests are scripted; no test calls a real model.

## Deployment

**1. Database.** Create a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, add a database user, allow access from `0.0.0.0/0` (Render's free plan has no fixed address), and copy the connection string.

**2. Render.** Choose New, then Blueprint, and pick this repository. `render.yaml` sets up the build. Enter `MONGODB_URI`, `GEMINI_API_KEY`, and the Render address as `CLIENT_URL`. The server also serves the client, so **this alone is a complete deployment**.

**3. Vercel, optional, for a faster front end.**
1. In `client/vercel.json`, replace `YOUR-RENDER-SERVICE` with your Render service name, and push.
2. Import the repository in Vercel with `client` as the root directory. Keep "Include files outside the root directory" on.
3. On Render, set `CLIENT_URL` to the Vercel address and `TRUST_PROXY_HOPS` to `2`.

Vercel forwards `/api` to Render so login cookies stay on one site. Do not point the client at Render directly: browsers would drop the cookies.

## Known limitations

- Feedback comes from a language model and can be wrong about technical detail.
- Free AI tiers have rate limits. If scoring fails, answers are kept and can be scored later from the results page.
- Scanned PDFs without selectable text are rejected; there is no OCR.
- Voice input depends on the browser. Chrome, Edge and Safari support it, Firefox does not.
- Skill names come from the model, so close variants may appear as separate skills.
- Vercel ends forwarded requests that run very long. If evaluations time out there, use the Render address directly.
- Render's free plan sleeps when idle, so the first visit can take up to a minute.
- Rate limits are kept in memory, which suits one server instance.

## Future improvements

- Email verification and changing the email address
- OCR for scanned resumes
- Recorded answers with playback
- Shared rate limiting, to run several instances

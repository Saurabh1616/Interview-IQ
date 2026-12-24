# InterviewIQ: final report

24 December 2026

InterviewIQ is built and runs end to end on a local machine. It is **not deployed**, and it has **never been run against a live AI model**, because both need accounts and keys that only the owner can create.

## 1. Completed

- Landing page with an interactive annotated answer, product preview, adaptive question demo, progress example, FAQ
- Sign up, log in, log out, password reset, protected routes, skippable onboarding, settings, account deletion
- Dashboard, resumes, job descriptions, interview setup, live interview, results, history, progress
- Evaluation on six criteria, notes on exact phrases, stronger answers, STAR breakdown
- Adaptive difficulty, follow-up questions, "practice weak areas" interviews
- Retrieval over resume text, with a keyword fallback
- Voice input through the browser, with a typed fallback
- PDF report export
- Demo mode, labelled throughout and left out of all statistics
- Dark and light themes; desktop, tablet and phone layouts
- README, `.env.example`, Render and Vercel configuration, GitHub Actions workflow

## 2. Written but not proven against the real service

| Part | What was checked | What was not |
| --- | --- | --- |
| Gemini and Groq | Request handling, parsing, retries and fallback, with scripted replies | A real request, and the quality of real questions and scores |
| Atlas Vector Search | In-server and keyword ranking | A query against a real Atlas index |
| Cloudinary | GridFS storage, the default | Upload to a real Cloudinary account |
| Password reset email | The full flow using the on-screen development link | Sending through a real mail server |
| Voice input | Buttons, blocked-microphone message, unsupported browsers | Speaking into a real microphone |
| GitHub Actions, Render, Vercel | The same commands, run by hand on a clean copy | A run on those services |
| Automatic local MongoDB | The app with a MongoDB that was already running | The first-start download, which this machine's network blocked |

## 3. Not completed

- Deployment
- Publishing to GitHub
- Email verification, OCR for scanned resumes

## 4. Technologies

React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, React Router, TanStack Query, React Hook Form, Zod, Recharts, Node 22, Express 5, Mongoose, MongoDB, JWT, bcrypt, PDFKit, Google Gemini, Groq, Vitest, React Testing Library, Supertest.

## 5. Tests

Run on a clean copy of the project, against MongoDB 8:

| Check | Result |
| --- | --- |
| Server tests | 41 of 41 passed |
| Client tests | 17 of 17 passed |
| TypeScript, client and server | No errors |
| ESLint | No problems |
| Production build | Succeeded |
| `npm audit` | 0 vulnerabilities |

Also driven in Chromium: sign up through results, PDF export, history, log out, password reset, demo mode, account deletion, and one account being refused another's interview. No console errors, and no sideways scrolling on the phone-size pages checked. The production server was started and refused to run without its secrets, rejected a foreign origin, and set secure cookies.

## 6. GitHub URL

None yet. The work is committed locally.

## 7. Frontend URL

None. Not deployed.

## 8. Backend URL

None. Not deployed.

## 9. Environment variables to set

Required in production: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (Render generates it), `CLIENT_URL`, `TRUST_PROXY_HOPS`.

For real feedback: `GEMINI_API_KEY` or `GROQ_API_KEY`.

Optional: `SMTP_URL` and `MAIL_FROM` (password reset), `CLOUDINARY_*`, `ATLAS_VECTOR_INDEX`.

## 10. Steps left

1. Create the GitHub repository `interviewiq` and push.
2. Create a free MongoDB Atlas cluster and a database user. Allow access from `0.0.0.0/0`. Copy the connection string.
3. Create a Gemini key at https://aistudio.google.com/apikey.
4. In Render: New, Blueprint, choose the repository. Enter `MONGODB_URI`, `GEMINI_API_KEY`, and the Render address as `CLIENT_URL`. This one service runs the whole app.
5. Run one real interview and read the feedback critically before sharing the link.
6. Optional: put Vercel in front, following "Deployment" in the README.

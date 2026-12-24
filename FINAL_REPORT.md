# InterviewIQ: final report

24 December 2026

InterviewIQ is live at https://interviewiq-eo6r.onrender.com, on Render's free plan with a free MongoDB Atlas cluster and a Gemini key. On the live site, a test account signed up, uploaded a resume, answered one question, got real AI feedback and a report, and was then deleted.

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
| Gemini quality | Two short live interviews: resume analysis, questions, one evaluated answer and a report each | Scores and questions over many interviews. `gemini-helium`, the first choice, failed six of seven requests on 24 December 2026 (timeouts and server errors). `gemini-3.5-flash-lite` took over each time |
| Google sign-in | The full exchange with Google's replies stubbed, including forged, expired and replayed ones | A real Google account |
| Groq | Request handling and parsing, with scripted replies | A real request |
| Atlas Vector Search | In-server and keyword ranking | A query against a real Atlas index |
| Cloudinary | GridFS storage, the default | Upload to a real Cloudinary account |
| Password reset email | The full flow using the on-screen development link | Sending through a real mail server |
| Voice input | Buttons, blocked-microphone message, unsupported browsers | Speaking into a real microphone |
| Vercel | Configuration only. It is optional | A deployment |

## 3. Not completed

- Email verification, OCR for scanned resumes

## 4. Technologies

React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, React Router, TanStack Query, React Hook Form, Zod, Recharts, Node 22, Express 5, Mongoose, MongoDB, JWT, bcrypt, PDFKit, Google Gemini, Groq, Vitest, React Testing Library, Supertest.

## 5. Tests

Run on a clean copy of the project, against MongoDB 8:

| Check | Result |
| --- | --- |
| Server tests | 53 of 53 passed |
| Client tests | 19 of 19 passed |
| TypeScript, client and server | No errors |
| ESLint | No problems |
| Production build | Succeeded |
| `npm audit` | 0 vulnerabilities |

Also driven in Chromium: sign up through results, PDF export, history, log out, password reset, demo mode, account deletion, and one account being refused another's interview. No console errors, and no sideways scrolling on the phone-size pages checked. The production server was started and refused to run without its secrets, rejected a foreign origin, and set secure cookies. `npm run dev` was started with no configuration and downloaded its own MongoDB.

## 6. GitHub URL

https://github.com/Saurabh1616/interviewiq (public)

## 7. Frontend URL

https://interviewiq-eo6r.onrender.com

## 8. Backend URL

https://interviewiq-eo6r.onrender.com/api (the same service)

## 9. Environment variables to set

Required in production: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (Render generates it), `CLIENT_URL`, `TRUST_PROXY_HOPS`.

For real feedback: `GEMINI_API_KEY` or `GROQ_API_KEY`.

Optional: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (Google sign-in), `SMTP_URL` and `MAIL_FROM` (password reset), `CLOUDINARY_*`, `ATLAS_VECTOR_INDEX`.

## 10. Steps left

1. Run a few full interviews and read the feedback critically before sharing the link.
2. Optional: add `SMTP_URL` and `MAIL_FROM` on Render. Until then, password reset is unavailable on the live site.
3. Optional: move the Render service to Singapore. The database is in Mumbai and the service is in Oregon, which adds delay to every request.

# Contributing to Interview IQ

Thank you for your interest in contributing to **Interview IQ**! Whether you are fixing a bug, improving documentation, tightening AI evaluation prompts, or adding a feature, your help is welcome.

## Getting Started

1. **Fork** the repository on GitHub and clone your fork:

   ```bash
   git clone https://github.com/<your-username>/Interview-IQ.git
   cd Interview-IQ
   ```

2. **Install dependencies** (requires Node.js 22.12+):

   ```bash
   npm install
   cp .env.example .env
   ```

3. **Start the development servers**:

   ```bash
   npm run dev
   ```

   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000`
   - Without `MONGODB_URI`, development automatically downloads and starts a local MongoDB instance in `server/.data`.
   - Without `GEMINI_API_KEY` or `GROQ_API_KEY`, the app runs in clearly labelled demo mode with sample feedback.

## Branch & Commit Guidelines

- Create a feature branch from `main`:
  - `feat/<short-description>` for new features
  - `fix/<short-description>` for bug fixes
  - `docs/<short-description>` for documentation updates
  - `refactor/<short-description>` or `chore/<short-description>` for maintenance
- Keep pull requests focused on a single logical change.
- Write clear, concise commit messages describing **what** changed and **why**.

## Development Checks

Before opening a pull request, run the full check suite that CI enforces:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Server tests spin up a temporary MongoDB automatically. To reuse an already-running MongoDB instance, set `TEST_MONGODB_URI`:

```bash
TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
```

> **Note:** Tests use scripted AI responses and never call live LLM APIs. When modifying prompts, validators, or AI provider code, update or add deterministic tests in `server/tests/` rather than relying on network calls.

## Project Conventions

- **TypeScript strictness:** Keep both `client` and `server` free of type errors and ESLint warnings.
- **Validation:** Validate all API payloads and structured AI outputs with Zod schemas.
- **Security:** Never commit `.env` files, API keys, OAuth secrets, or personal data. Keep resume/job text treated as untrusted quoted data inside AI prompts.
- **Accessibility & UI:** Support both dark and light themes and verify layouts across desktop and mobile viewports.

## Reporting Bugs & Requesting Features

- Use the [Bug Report](.github/ISSUE_TEMPLATE/bug_report.yml) template for reproducible issues.
- Use the [Feature Request](.github/ISSUE_TEMPLATE/feature_request.yml) template for enhancements and ideas.
- For **security vulnerabilities**, please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

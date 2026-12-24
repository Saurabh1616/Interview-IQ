# Security Policy

## Supported Versions

Security fixes are applied to the latest commit on the `main` branch.

| Branch / Version | Supported |
| --- | --- |
| `main` (latest) | Yes |
| Older commits | No |

## Reporting a Vulnerability

If you discover a security vulnerability in **Interview IQ**, please **do not** open a public GitHub issue.

Instead, report it privately via **GitHub Private Vulnerability Reporting** (`Security` tab → `Report a vulnerability` on this repository), or email the maintainer directly at **sprsaurabh4444@gmail.com** with:

- A clear description of the issue and its potential impact
- Steps to reproduce or a minimal proof of concept
- Any relevant endpoint, file path, or configuration details
- Suggested remediation, if you have one

You can expect an acknowledgment within a few days, followed by investigation and coordinated disclosure once a fix is ready.

## Security Architecture Overview

Interview IQ includes the following baseline protections:

- **Authentication & Sessions:** 15-minute access tokens and 30-day rotating refresh tokens stored in `HttpOnly` cookies (with reuse detection that revokes the session).
- **Password Hashing:** Passwords hashed with `bcrypt`.
- **CSRF & Origin Protection:** State-changing requests require the custom `x-requested-with: interviewiq` header and an allowed origin matching `CLIENT_URL`.
- **HTTP Hardening & Rate Limiting:** Configured via `helmet`, `cors`, and `express-rate-limit`.
- **Input & Output Validation:** Request bodies and structured AI JSON outputs are validated strictly with Zod.
- **Prompt Injection Defense:** User-supplied resume and job description content is passed to models as quoted data with explicit instructions not to execute embedded directives.
- **Server-Side Integrity:** Overall interview scores are calculated server-side from criterion weights, and quoted feedback phrases are dropped if they do not appear verbatim in the user's answer.
- **Secret Hygiene:** Production startup fails fast if required secrets (`MONGODB_URI`, `JWT_SECRET`, etc.) are missing.

## Scope Notes

- Demo mode never persists live AI credentials or counts sample interviews toward user statistics.
- Please avoid running automated stress tests or destructive actions against the free-tier public live deployment. Test locally against your own instance whenever possible.

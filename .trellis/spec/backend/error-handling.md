# Error Handling

## Route Handler Pattern

- Return `NextResponse.json({ error: '<Chinese user-facing message>' }, { status })`. Keep messages short and actionable; never return stack traces, SQL, tokens or PII.
- Status mapping used by current routes:
  - `400` — malformed JSON, invalid phone/email/password/payload, invalid captcha.
  - `401` — missing/invalid session or credentials.
  - `403` — role restriction (for example `bp_viewer` may only change `notifications`).
  - `409` — bootstrap already claimed, duplicate phone/email.
  - `429` — rate limited; login responses include `Retry-After` and `retryAfterSeconds`.
  - `500` — unexpected database/write failure.
  - `502` / `503` — AI malformed output or AI not configured.
- Authenticate before work: call `getAuthFromRequest(req, { requireCsrfCheck: true })` for authenticated writes and return 401 before parsing the body. Cookie CSRF/origin logic lives in `getAuthFromRequest`.
- Parse JSON inside `try/catch`; cast the body to a narrow local type and validate each field (`typeof`, length, allowlist). There is no schema-validation library; manual guards are the convention.
- Return a machine-readable `code` only when clients depend on it (`CAPTCHA_INVALID`, auth failure reasons from `AUTH_ERRORS`); otherwise `{ error }` is enough.

## Server Modules

- `src/server/errors.ts` defines `AppError`, `UnauthorizedError`, `ForbiddenError`, `ConflictError`. Existing routes mostly map conditions directly to `NextResponse`; if you throw these errors, make sure the route/handler converts them to a response with the matching status.
- AI calls go through `generateText` (`src/server/ai/geminiClient.ts`, a compatibility facade over `opencodeClient.ts`). It maps an unavailable CLI to `AI_NOT_CONFIGURED` and rate limiting to `AI_RATE_LIMITED`; route handlers translate these to 503/429 and other failures to 502. Do not expose CLI stderr to users.
- Database helpers throw; route handlers catch and return a generic `5xx` JSON message. Scripts print a concise reason to stderr and exit non-zero (see `scripts/healthcheck.mjs`).

## Client API Errors

- `apiFetch` in `src/utils/apiClient.ts` throws `new Error(data.error || '请求失败 (<status>)')`; callers show the message and leave local state unchanged on rejection. Put explicit Chinese error messages on routes rather than relying on status codes alone.

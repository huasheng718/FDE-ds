# Type Safety

## TypeScript Setup

- `tsconfig.json`: `strict: false`, `noEmit: true`, `moduleResolution: "bundler"`, JSX `react-jsx`, path alias `@/*` to `./src/*`, `allowJs: true`. `npm run lint` runs `next typegen && tsc --noEmit`.
- Because strict mode is off, the compiler will not prove nullability. Add explicit guards when reading optional API fields, query params or row results.
- Domain types live in `src/types/*.ts` (and `src/server/database/workspaceTypes.ts` for `WorkspaceCollections`); share types with `import type`.

## Boundaries

- API request bodies are cast to local types and validated manually (`typeof`, string length, allowlist; see `src/app/api/workspace/commit/route.ts` and the login/register routes). Do not trust `as` casts from request JSON without checks.
- Prefer the shared validators over reimplementing rules: `normalizeChinaMobile` (`src/utils/phone.ts`), `sanitizeAiRequirementTitle`/`deriveRequirementFallbackTitle` (`src/utils/requirementTitle.ts`), `validMeetings` (`src/types/meetings.ts`).
- SQLite rows come back as `Record<string, unknown>`-like values; map them explicitly (e.g. `issuesRepository.ts`, `usageQuery.ts`, auth row mappers) and convert `unknown`/nulls at the boundary.
- API responses are typed in `apiClient` (`SessionResponse`, `LoginCaptcha`, `RegisterResponse`, etc.). Keep request/response shapes aligned with route payloads.

## Client/Server Separation

- Client components must not import runtime modules from `src/server/**` (they can pull in `node:sqlite`). Type-only imports such as `import type { WorkspaceCollections } from '@/server/db'` are erased at build time.
- Use `'use client'` for files using hooks/browser APIs; server-only modules stay under `src/server/`.

## Conventions

- Prefer `unknown` + narrowing to `any`; keep `as unknown as` casts rare and localized (existing code has a few legacy ones in row mappers).
- Do not weaken types to silence errors; fix the call site or add a narrow guard.
- Add return types for exported functions where inference is ambiguous; component props are declared with interfaces/types.

# Implement

- [x] 1. Add title utility and AI route/client method.
- [x] 2. Refactor requirement registration modal to markdown-first + auxiliary aside; remove title field.
- [x] 3. Implement async AI title generation with first-sentence fallback and submitting state.
- [x] 4. Add unit/route tests; run lint/test/build.
- [x] 5. Browser smoke: modal structure, AI success title, AI 503 fallback title.

## Validation

- `npm run lint`
- `npm test` (34 files / 102 tests)
- `npm run build`
- Playwright isolated server: AI success -> title "AI 总结的标题"; AI 503 -> first sentence exact title; no title input; 153px? etc.

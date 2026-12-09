# M5 Gemini AI 服务化

## Goal

把已声明但未使用的 `@google/genai` 真正接入为服务端 AI 能力，为需求分析、需求拆解、日报总结、Issue 分析提供结构化输出，并具备限流、超时、降级与成本控制。

## Background

- `package.json` 已安装 `@google/genai@^2.4.0`，`.env.example` 有 `GEMINI_API_KEY=`。
- 全仓库没有任何 `GoogleGenAI`、`@google/genai` 或 `GEMINI_API_KEY` 的实际引用（诊断已确认）。
- 界面中的 AI 相关内容目前是静态种子数据。

## Requirements

### R1 服务端 AI 客户端
- `src/server/ai/geminiClient.ts`：封装 `@google/genai`，统一超时、重试、token 统计、错误映射。
- `src/server/ai/prompts.ts`：所有 Prompt 集中管理，含版本号。
- `src/server/ai/schemas.ts`：zod 结构化响应 Schema。
- `src/server/ai/rateLimit.ts`：按用户 + 全局的固定窗口限流（内存即可，单实例）。

### R2 AI API
- `POST /api/ai/requirement-analyze` → `{ summary, stakeholders[], risks[], acceptanceCriteria[], estimatedHours }`。
- `POST /api/ai/requirement-to-tasks` → `{ tasks: [{ title, description, priority, estimate }] }`。
- `POST /api/ai/daily-report-summary` → `{ summary, highlights[], blockers[] }`。
- `POST /api/ai/issue-analysis` → `{ rootCause, affectedModules[], riskLevel, proposedChanges[], testPlan[] }`。
- 全部要求登录，返回 JSON；失败返回 4xx/5xx + 可读错误。

### R3 结构化与校验
- 使用 Gemini 的 JSON 输出模式 + zod 校验。
- 校验失败：返回 502 并记录原始响应的截断样本。

### R4 降级
- 未配置 `GEMINI_API_KEY`：相关 API 返回 503 `{ error: 'AI 未配置' }`，前端显示「AI 未配置」而非崩溃。
- 超时（默认 30s）或限流：返回 429/504，前端提示重试。

### R5 成本与安全
- 输入长度上限（如 20k 字符），超限拒绝。
- 记录每次调用：user、endpoint、promptVersion、inputTokens、outputTokens、durationMs、status。
- 脱敏：禁止把密码、Token、Webhook 密钥带入 Prompt。
- 前端严禁直连 Gemini。

### R6 数据表
- 迁移 `005_ai_usage.sql`：`ai_usage(id, user_id, endpoint, prompt_version, input_tokens, output_tokens, duration_ms, status, created_at)`。

## Acceptance Criteria

- [ ] 未配置 key 时应用正常启动，AI 接口返回 503 且前端提示。
- [ ] 配置 key 后四个接口均返回符合 zod schema 的结构化结果。
- [ ] 超时与限流有明确状态码，不阻塞主流程。
- [ ] Prompt 中不含任何用户凭据。
- [ ] `ai_usage` 表记录每次调用与 token。
- [ ] 单测覆盖：schema 校验、未配置、超时、限流。
- [ ] 一次真实调用在 30s 内完成，失败时前端可重试。

## Out of Scope

- 不做多模型路由（只接 Gemini）。
- 不做 RAG/向量库。
- 不做流式输出（MVP 同步返回；后续可加）。

## Notes

- 默认模型建议 `gemini-2.0-flash`（成本与速度平衡），可配置 `GEMINI_MODEL`。
- 成本控制优先于功能丰富：先做 4 个高价值接口。
# M5 技术设计：Gemini AI

## 1. 客户端

```ts
// src/server/ai/geminiClient.ts
import { GoogleGenAI } from '@google/genai';
export function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? new GoogleGenAI({ apiKey: key }) : null;
}
export async function generateJson<T>({ model, system, user, schema, timeoutMs = 30000 }): Promise<T>
```

- `responseMimeType: 'application/json'` + `responseSchema`。
- zod 二次校验。

## 2. 限流

固定窗口：`Map<key, { count, resetAt }>`；用户每分钟 10 次，全局每分钟 60 次。

## 3. 用法记录

每次调用写 `ai_usage`，含 `response.usageMetadata` 的 token 数（若可用）。

## 4. 前端接入点

- 需求工作台「AI 分析」按钮 → `/api/ai/requirement-analyze`。
- 「拆解为任务」→ `/api/ai/requirement-to-tasks`（已有 `ConvertRequirementToTasksModal` 可就近接入）。
- 日报页「AI 总结」→ `/api/ai/daily-report-summary`。
- Issue 详情「AI 诊断」→ `/api/ai/issue-analysis`。
- 未配置时按钮 disabled + tooltip「AI 未配置」。

## 5. 安全

- `sanitizePromptInput`：剔除疑似 secret（`fde_pat_`、`ghp_`、`sk-`、长 hex）。
- 日志只记录长度与 hash，不落原文。

## 6. 迁移

`005_ai_usage.sql`。
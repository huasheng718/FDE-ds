# M5 实施计划

## S1 客户端与配置（1d）
1. `geminiClient.ts`、`schemas.ts`、`prompts.ts`。
2. env：`GEMINI_MODEL`、`GEMINI_TIMEOUT_MS`。
3. 单测：未配置返回 null。

## S2 四个 API（2d）
1. requirement-analyze、requirement-to-tasks、daily-report-summary、issue-analysis。
2. zod 校验 + 错误映射。
3. 权限与输入长度限制。

## S3 限流与用量（1d）
1. `rateLimit.ts`。
2. `ai_usage` 迁移与写入。
3. 单测：超限 429。

## S4 前端接入（1.5d）
1. 四个入口按钮与结果展示。
2. 未配置/失败/限流状态。

## S5 验证（0.5d）
1. 真实调用一次，确认结构化输出。
2. 断 key 验证降级。

## 依赖关系
- 依赖 M1/M2/M3。
- 与 M4 并行时协调 `src/server/` 新目录（互不冲突：ai/ vs integrations/）。

## 风险
- 成本：限流与输入上限必须先于功能上线。
- 模型输出不稳定：zod 校验 + 一次重试。
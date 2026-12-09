# 架构概览

- `src/app`：Next.js 页面与 API Route。
- `src/components`：工作台 UI。
- `src/server`：认证、SQLite、AI 与外部服务。
- `src/utils`：前端 API 客户端与领域工具。
- `src/data`：初始化种子数据。

请求路径：浏览器 → Next API Route → auth/db/integration → SQLite 或外部服务。
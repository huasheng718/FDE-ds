# 测试说明

`npm test` 使用 Vitest 运行服务端契约与集成测试。当前覆盖：

- Node 运行时契约
- GitHub 客户端鉴权、成功和错误响应
- GitHub 仓库地址解析与复合同步参数
- Gemini 配置、限流、用量记录
- AI usage 权限契约
- `/api/health` 响应契约

生产构建验证：`npm run lint && npm run build`。

E2E 测试脚本预留为 `npm run test:e2e`，需要安装 Playwright 浏览器后执行。
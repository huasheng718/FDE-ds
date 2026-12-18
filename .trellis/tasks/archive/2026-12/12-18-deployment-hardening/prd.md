# 生产部署加固

## Goal

按部署审查建议完成上线前加固，使项目达到可复现的 Docker/Node 生产部署要求：不泄露本地数据与环境密钥、首次初始化可靠、环境文档与实现一致、基础安全防护到位、备份与监控流程明确、CI 覆盖测试/构建/Docker/E2E。

## Requirements

- R1 新增 `.dockerignore`，Docker 上下文排除 `data/`、`.env*`、`node_modules`、`.next`、测试/缓存/工具配置；确认 Compose 配置与 Dockerfile 健康检查。
- R2 修复 `FDE_ADMIN_PASSCODE` 导致空库无法首次初始化的问题；补充回归测试；环境文档准确说明其备用登录口令语义。
- R3 统一更新部署/环境/排障/测试/架构/API/README 文档：OpenCode CLI、GitHub、SQLite、Cookie/HTTPS、Docker、首次初始化、备份恢复、健康检查、监控建议，移除过时 Gemini 说明。
- R4 为 Next 增加安全响应头与关闭 `X-Powered-By`；保留同源麦克风权限；反代场景 HSTS 由反代负责。
- R5 登录接口增加失败尝试限流（IP+手机号与 IP 维度，15 分钟窗口），返回 429 + Retry-After；成功登录清除组合计数；补充测试。
- R6 备份脚本改为 SQLite 在线备份 API 生成一致性快照、校验完整性、支持 `--retain N` 保留最近 N 份；文档说明定时频率、保留周期、恢复演练与监控。
- R7 健康检查的 `aiConfigured` 反映 OpenCode 可执行文件是否可发现；文档说明可选 AI 的降级行为。
- R8 E2E 扩展为健康检查 + 未认证 API 保护请求用例，配置隔离生产服务启动；CI 纳入 E2E 与 Docker 构建/容器健康验证。
- R9 保持现有测试/构建通过，无回归。

## Acceptance Criteria

- [x] 上述加固项均实现，文档与代码一致
- [x] `npm run lint`、`npm test`、`npm run build` 通过
- [x] `npm run test:e2e` 通过（本机可用 Playwright）
- [x] Docker 配置在环境允许时验证；若守护进程不可用，明确记录未验证限制
- [x] 备份脚本在临时库上验证完整性/保留策略

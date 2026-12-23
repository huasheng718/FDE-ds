# Implement

- [x] 1. `.dockerignore`、Dockerfile healthcheck/telemetry、compose Secure Cookie 可覆盖。
- [x] 2. 修复 `FDE_ADMIN_PASSCODE` 阻止空库初始化；新增回归测试。
- [x] 3. 安全响应头与运行环境判断：next.config headers、health aiConfigured 检测 OpenCode 可执行文件。
- [x] 4. 登录失败限流模块 + 路由接入 + 路由/单元测试（429 + Retry-After）。
- [x] 5. 备份脚本改为 node:sqlite 在线备份 + integrity_check + `--retain`，加测试。
- [x] 6. E2E 增未认证保护用例；Playwright webServer 命令与生产构建匹配；CI 增加 E2E 与 Docker 构建/容器健康 job。
- [x] 7. 更新 environment/deployment/troubleshooting/testing/architecture/api/database/README 文档与 `.env.example`。
- [x] 8. 验证：lint、tests（36 文件/109 用例）、build、e2e、生产服务安全头/health/限流；Docker daemon 未运行，Docker 实机构建留待 CI/有环境时验证。

## Validation

- `npm run lint`
- `npm test` (36 files / 109 tests)
- `npm run build`
- `npm run test:e2e` (2 passed)
- `scripts/db-backup.mjs` tested via unit test with retention/integrity
- Temporary production server: security headers present, no X-Powered-By, aiConfigured false when OPENCODE_BIN missing, failed login 429 with Retry-After: 900
- Docker daemon unavailable locally (`docker info` exit 1): `docker compose config` validated only when daemon independent; CI docker job added but not executed in this environment.

# Implement

- [x] 1. PNG 图形验证码服务、SQLite 表与 GET 接口、登录校验。
- [x] 2. 登录页验证码 UI、+86 前缀 PhoneInput、移除目录与单列布局。
- [x] 3. 清理未认证目录接口/状态/类型/代码；更新测试与文档。
- [x] 4. 补齐 Dockerfile HEALTHCHECK 并记录。
- [x] 5. 验证 lint/test/build 与浏览器（无目录、+86、验证码加载/刷新/登录成功）。

## Validation

- `npm run lint`
- `npm test` (37 files / 114 tests)
- `npm run build`
- 浏览器验证：无团队目录/旧提示；+86 显示；PNG 验证码刷新；以正确验证码登录成功。

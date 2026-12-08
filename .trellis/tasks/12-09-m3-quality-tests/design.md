# M3 技术设计：测试与 CI

## 1. 目录结构

```
tests/
├── setup.ts                 # 临时 db + 种子 + helper
├── helpers/
│   ├── db.ts                # createTestDb/teardown
│   └── auth.ts              # bootstrapAndLogin()
├── server/
│   ├── auth.test.ts
│   └── db.test.ts
├── api/
│   ├── auth.test.ts
│   ├── workspace.test.ts
│   └── permissions.test.ts
└── e2e/
    ├── login.spec.ts
    └── workspace.spec.ts
```

## 2. 配置

`vitest.config.ts`：
```ts
export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    pool: 'forks',
    fileParallelism: false,   // SQLite 全局单例，先串行
  },
});
```

`playwright.config.ts`：baseURL `http://127.0.0.1:3101`，webServer 用 `npm run build && npm run start -- -p 3101`。

## 3. 测试隔离

`src/server/db.ts` 用 `globalThis.__fdeSqliteDb` 单例。测试中：
- 设置 `process.env.SQLITE_DB_PATH=/tmp/fde-test-<uuid>.db`。
- `beforeEach` 删除缓存单例 `delete globalThis.__fdeSqliteDb`，强制重建。
- `afterAll` 删除临时文件。

## 4. API 测试方式

直接调用 route handler：
```ts
import { POST } from '@/src/app/api/auth/login/route';
const req = new NextRequest('http://localhost/api/auth/login', { method:'POST', body: JSON.stringify({...}) });
const res = await POST(req);
```
需要 Next `NextRequest` polyfill（`next/server` 在 node 环境可用）。

## 5. 覆盖率

`vitest run --coverage`，`include: ['src/server/**', 'src/app/api/**']`，排除 `src/data/**`。

## 6. CI

`.github/workflows/ci.yml`：
```yaml
jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-node@v4 { node-version: 24 }
      - run: npm ci || npm install
      - run: npm run lint
      - run: npm test
      - run: npm run build
```

## 7. 风险

- SQLite 单例导致并行测试互相干扰：先串行，后续用 per-worker db 优化。
- E2E 依赖构建时间，CI 中预算 ~3 分钟。
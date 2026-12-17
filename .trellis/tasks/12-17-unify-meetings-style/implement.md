# Implement — 统一会议板块视觉风格

- [x] 1. 读取 `src/components/MeetingsView.tsx`、`src/index.css` 与其它工作台结构，确认字段、handlers 与 aria 行为。
- [x] 2. 重写 `MeetingsView.tsx` 渲染骨架：`space-y-4` 容器、KPI 概览条、筛选/工具栏（分段 tab、BoardUI `InputBase` 搜索、新增按钮）、台账卡片与行内容。
- [x] 3. 实现长正文展开/收起、只读提示、空态、来源/项目/任务/参会人元信息展示。
- [x] 4. 将编辑弹窗改成统一遮罩 + 卡片布局；保持 `submit`、录音、语音识别、文件导入、来源校验逻辑；补充关闭时清理录音资源与 Escape 关闭。
- [x] 5. 在 `index.css` 增加 `.meeting-md-editor` token 覆盖（背景、边框、圆角、工具栏、字体）。
- [x] 6. 运行 `npm run lint`、`npm test`、`npm run build`；用浏览器在隔离数据库验证空态、新增/编辑/删除、筛选、录音按钮与弹窗布局。

## Validation

- `npm run lint`
- `npm test`
- `npm run build`
- Playwright/浏览器冒烟（隔离库）：进入会议页、新增纪要（标题自动来自正文首行）、筛选类型、搜索、编辑、删除、只读隐藏操作。

## Rollback Points

- 步骤 2-4 后若出现交互回归，可回退 `MeetingsView.tsx`；步骤 5 的 CSS 可独立回退。

# Implement — 移除演示与模拟功能

- [x] 1. App：移除重置/实时模拟/演示舞台/加油/AI 巡检与生成日报回调及 props；用真实日报计算吞吐序列；清理 imports。
- [x] 2. IsometricCockpitStage：移除演示按钮、巡检按钮、加油状态/按钮/动画；清理 imports/CSS。
- [x] 3. 帮助页/日报/成员/仪表盘/工作负荷：移除模拟调用、AI 生成、巡检入口及相关 props；AI 日报 KPI 改为真实统计展示。
- [x] 4. 清理示例预设与默认文本；接入日期工具替换硬编码 2026-12-06/12-06。
- [x] 5. 删除 reset API/client/server 方法；更新帮助文案与文档。
- [x] 6. 移除自动 seed：删除 seed 文件/脚本，修改 getDb，更新测试与 README/文档。
- [x] 7. 运行 lint/test/build，并用隔离空库浏览器冒烟验证无演示入口、引导创建管理员、基础流程可用。

## Validation

- `npm run lint`
- `npm test`
- `npm run build`
- 浏览器冒烟（空库与新临时库）

# 接入 Motion 界面动效

## Goal

参考 Motion（motion/react）与 BoardUI motion.md 的时长/缓动规范，为 FDE 工作台加入克制、可访问的界面动效。

## Requirements

- R1 全局 `MotionConfig reducedMotion="user"`，遵循系统减少动态效果偏好。
- R2 工作台视图切换：非驾驶舱视图淡入，驾驶舱内容淡入。
- R3 侧栏激活态使用 Motion `layoutId` 共享布局指示器滑动。
- R4 驾驶舱 KPI 卡片交错淡入上移，悬停轻微上浮。
- R5 会议纪要编辑弹窗支持遮罩/卡片进入与退出动画，会议列表行支持布局/进出场动画，录音错误提示有入场/退场。
- R6 ⌘K 命令面板与 Toast 支持进入/退出动画。
- R7 动效不得引入 fixed 弹窗定位问题、不得产生运行时错误；使用 BoardUI motion 时长范围（约 150–300ms）与动效习惯。

## Acceptance Criteria

- [x] 各交互动效由 `motion/react` 驱动并在普通/减少动态效果模式下正常。
- [x] 视图切换、侧栏指示、KPI、会议弹窗/列表、命令面板、Toast 动效正常。
- [x] 固定定位弹窗仍覆盖完整视口。
- [x] `npm run lint`、`npm test`、`npm run build` 通过。

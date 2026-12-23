# Design

- App 根节点以 `MotionConfig reducedMotion="user"` 包裹；视图与驾驶舱内容仅使用 opacity 过渡，避免 transform/filter 产生 containing block 影响内部 fixed 弹窗。
- 侧栏激活态按钮内渲染 `motion.span layoutId="sidebar-active-pill"`，使用紧凑 spring（420/34/0.6）在激活项间滑动；子内容提升 z-index。
- KPI `motion.button` 使用 variants：交错 fade+y 入场（0.28s, cubic-bezier(0.22,1,0.36,1)），whileHover 轻抬 y=-2（0.16s easeOut）。
- MeetingsView：列表行使用 `AnimatePresence` + `motion.article layout`；编辑弹窗用 `AnimatePresence` 包裹遮罩（opacity）与卡片（scale+y+blur，0.26s）；错误提示使用 AnimatePresence。
- Command palette/Toast 使用 `AnimatePresence` 与 motion.div（opacity/scale/y），退出比进入更快。
- 所有退出动画结束后才卸载节点，并由 AnimatePresence 处理。

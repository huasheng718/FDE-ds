# 知识库数据源接入 fde-agent 仓库

## Goal

「知识」模块的数据源统一为 GitLab 仓库 `https://git.dahuangf.com/ai/fde-agent.git`：
- 知识列表从该仓库实时/定时同步，不再依赖 SQLite 里的种子占位数据。
- 在「知识」模块新建知识文档时，写回该仓库（git commit + push 到 main 或分支），并触发同步刷新。
- 所有 6 大分类 / 10 子目录与 `fde-agent` 仓库目录一一对应。

## Requirements

- 通过 GitLab API（`https://git.dahuangf.com/api/v4/projects/ai%2Ffde-agent`）读取仓库文件树与 Markdown 内容，Token 来自环境变量 `GITLAB_TOKEN`（向后兼容 `git credential`）。
- 同步映射：
  - `业务/制度规范` → layer `norms`
  - `业务/方案模板` → layer `templates`
  - `方法论/博客` → layer `blogs`
  - `Agent&skill/技能` → layer `skills`
  - `Agent&skill/AI 行业动态` → layer `ai-trends`
  - `工程资产/技术资料` → layer `tech-docs`
  - `工程资产/工具` → layer `tools`
  - `工程资产/代码仓` → layer `repos`
  - `案例库/项目案例` → layer `cases`
  - `学习库/培训材料` → layer `training`
- 每个 layer 的 `items` 由该子目录下 Markdown 文档（含子目录，排除 README.md 以外的导航文档？保留全部 md，README 作为目录说明保留）生成，字段：title（首个 H1 或文件名）、summary（正文首段摘要）、authorMemberId（责任人映射，缺省 `fde-mingan`）、updatedAt（frontmatter「最后更新」或 git 最后提交时间）、path（仓库相对路径）、sourceUrl（GitLab 网页地址）。
- 「新建 / 录入文档」弹窗增加上传路径（当前 category/layer），提交时调用 `POST /api/knowledge` 写文件到 fde-agent 仓库并同步刷新；不变更客户端 workspace 持久化。
- 管理方式：`GET /api/knowledge/sync` 返回最近同步状态；`POST /api/knowledge/sync` 手动同步（lead/admin）。
- 首次同步在服务端启动时/首次访问时执行；定时（例如每 10 分钟或按需刷新）可配置；失败不得清空现有数据。
- 兼容现有 SQLite `knowledge_layers` 表与前端 `KnowledgeTowerLayer` 类型；同步结果落库 `knowledge_layers.items_json` 并更新 `accessFrequency` 等元数据。
- 支持降级：无 `GITLAB_TOKEN` 且无法访问 GitLab 时返回中文错误，不破坏现有知识数据。

## Acceptance Criteria

- [ ] `GET /api/workspace` 返回的 `knowledgeLayers` 的 `repos` 层包含 fde-agent `工程资产/代码仓/README.md`（以及新增文件），不再是种子数据。
- [ ] 知识页左侧目录 `工程资产 → 代码仓` 可看到来自 fde-agent 的条目。
- [ ] 在知识页新建文档后，fde-agent 仓库出现对应文件提交（若 token 具备写权限），同步后知识页可见。
- [ ] 单测覆盖 Markdown 解析、目录映射、GitLab API mock 同步；不触碰真实数据库（临时 SQLite）。
- [ ] `npm run lint`、`npm test`、`npm run build`、`npm run quality:check` 通过。

## Notes

- 需要运行环境配置 `GITLAB_TOKEN`（PAT，需 `api` / `read_repository` / `write_repository` 权限）。
- fde-agent 仓库为纯知识库：上传文档需带 frontmatter `密级`、`责任人`、`最后更新`，且符合 `检查.py` 规则（NFC 文件名、无敏感信息）。
- fde-agent 仓库存在 CI 校验脚本 `检查.py`；上传由 API 提交时不执行本地脚本，但生成内容需满足规则。

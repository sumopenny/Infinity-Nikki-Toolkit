# Branch and deployment conventions

- Unless explicitly instructed otherwise, make changes on `main`, deployed to Cloudflare Pages.
- `pages` preserves the Cloudflare Pages version. Do not modify, merge into, or push that branch without an explicit request.
- Production Pages project: `nikkicube`, https://nikkicube.pages.dev.
- Do not reintroduce the separate Workers entrypoint or deployment configuration.
- Keep the separate official website https://nikki3.pages.dev unchanged.
- Never run tests against production D1. Use isolated local databases.
- Local development and preview use the remote Pages API by default; do not add local D1 startup or migration steps. Isolated test databases remain allowed.
- 本地开发和预览中的点赞、账号操作、云同步可能写入线上数据。测试时模拟相关请求或使用隔离环境，不执行远程 D1 迁移。

# 数据与文件保护

- IndexedDB 结构统一在 `src/utils/file-system/database.ts` 升级，保留旧数据。遇到更高版本时停止不兼容操作并提示刷新，禁止自动删库或降级。
- 复用模块存储封装和 `runDatabaseTransaction`。文件读取、图片处理和哈希计算放在事务外，事务内只等待数据库请求。连接中断时仅自动重试只读事务。
- 纳入目录备份的业务写入须与备份变更记录在同一事务提交。仅在用户确认删除时调用 `markConfirmedDeletion`，不得因清空网站数据或本地记录异常归零而删除电脑备份。
- 移动、回收或还原照片时复用现有写锁和元数据迁移逻辑。导出后移动仅可删除 `succeededPhotos` 中已成功写入文件、备注和收藏的源照片。
- 编辑、导入或恢复涉及覆盖已有记录时，提交前复核原记录或预览版本。发现其他页面已修改数据时停止覆盖并提示冲突。
- 美鸭梨导入凭据仅由浏览器发送至所选区服的官方接口，不经本站代理，不写入持久化存储、备份或日志。
- 云同步只处理用户选中的模块，保留版本冲突校验、`requestId` 去重和原子提交。请求失败或响应异常时不得按空存档处理。

# Network request conventions

- 所有本站 `/api/*` 请求必须携带非空 `Referer`，否则返回 `403 REFERER_REQUIRED`。具体规则见 `functions/api/_middleware.ts`。
- 新增或修改本站 API 请求时，确保浏览器正常发送来源。浏览器 `fetch` 优先使用 `referrerPolicy: 'strict-origin'`，不得使用 `no-referrer` 或 `noreferrer` 抑制本站 API 请求来源。
- 使用脚本、命令行或服务端请求本站 API 时，必须显式携带实际来源 `Referer`。
- 图鉴、衣橱等图床图片沿用 `strict-origin-when-cross-origin` 策略。
- 第三方接口遵循各自的来源要求，不统一修改。
- 上述 API 校验不适用于普通静态资源（如 `/version.json`）。

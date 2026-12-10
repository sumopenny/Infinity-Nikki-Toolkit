# 暖立方

<div align="center">
  <img src="img/brand-mark.png" alt="Nikki³ 暖立方" width="72" height="72">
  <p><strong>Nikki³ · 无限暖暖工具集</strong></p>
  <p>暖立方（NikkiCube）在浏览器中整理相册、搭配码、家园方案和相机参数；「暖暖档案」提供共鸣记录、个人衣橱与妆容图鉴。支持数据备份、可选云同步及电脑端专项清理。</p>
  <p style="color: orange;">如果遇到问题，请及时在 GitHub / Gitee 的 Issues 或作者社交平台反馈。</p>
  <p>
    <a href="https://github.com/sumopenny/Infinity-Nikki-Toolkit/releases">GitHub Releases</a> ·
    <a href="https://gitee.com/sumopenny/Infinity-Nikki-Toolkit/releases">Gitee Releases</a> ·
    <a href="https://github.com/sumopenny/Infinity-Nikki-Toolkit">GitHub</a> ·
    <a href="https://gitee.com/sumopenny/Infinity-Nikki-Toolkit">Gitee</a>
  </p>
  <p><a href="README_EN.md"><strong>English</strong></a></p>
  <p><a href="https://nikkicube.pages.dev/"><strong>打开工具集</strong></a> · <a href="https://nikki3.pages.dev/">项目官网</a></p>
</div>

<div align="center">
  <h3><a href="#手机端">📱 手机使用</a> &nbsp; · &nbsp; <a href="#电脑端">🖥️ 电脑使用</a> &nbsp; · &nbsp; <a href="#备份与迁移">📦 备份迁移</a> &nbsp; · &nbsp; <a href="#本地运行可选">⚙️ 本地运行</a></h3>
</div>

免费使用，无需下载。本地功能无需注册，只有共鸣与衣橱云同步需要登录。

## 开始使用

打开 [暖立方](https://nikkicube.pages.dev/)，从主页选择想用的功能。电脑在左侧切换模块，手机从主页或底部导航进入；详细操作见站内「更多 → 使用帮助」。

| 想做什么 | 手机／平板 | 电脑 |
| --- | --- | --- |
| 收藏搭配码、家园方案和相机参数 | ✓ | ✓ |
| 查看共鸣、衣橱、妆容图鉴和满进动画 | ✓ | ✓ |
| 解析照片或游戏码、查看兑换码、制作头像 | ✓ | ✓ |
| 导出备份、迁移数据、手动云同步档案 | ✓ | ✓ |
| 管理游戏相册、自动接收搭配码、专项清理 | — | 需授权文件夹 |
| 将收藏自动备份到文件夹 | — | 需授权文件夹 |

常用模块可以直接收藏网址；「更多 → 应用维护 → 安装应用」可查看添加到桌面或手机主屏幕的方法。

## 手机端

<div align="center">
  <img src="img/screenshots/mobile-home.webp" alt="手机主页：角色资料、新兑换码提醒与功能入口" width="320">
</div>

手机、平板直接用浏览器打开即可，无需连接电脑或先选择相册。

- **主页**：输入游戏 UID 查看角色资料，查看新兑换码提醒，进入搭配码、家园方案、相机参数或暖暖档案。
- **切换功能**：底部导航切换收藏与档案；进入「暖暖档案」后，可切换共鸣记录、个人衣橱、妆容图鉴和满进动画。
- **添加与管理**：点页面「+」添加数据，「⋯」打开当前模块的管理操作；顶部搜索查找内容，「视图」调整显示与主题。
- **随手用工具**：从顶部「工具」解析游戏原图或代码、查看兑换码、制作头像，也可查看抽卡吉时。
- **带走电脑收藏**：在电脑「更多 → 导出全部数据」，将 ZIP 原样传到手机，再选择「更多 → 导入全部数据」。共鸣和衣橱也可登录同一账号手动云同步。

相册文件夹管理、自动接收游戏搭配码、目录自动备份和专项清理需在电脑端使用。手机收藏保存在当前浏览器，更换浏览器前记得备份。

## 电脑端

### 主页与导航

建议使用 Chrome 或 Edge，管理相册时需授权文件夹。左侧切换功能，顶部搜索当前模块；「视图」调整显示与主题，「工具」打开辅助功能，「更多」提供备份与帮助。

主页可查看角色资料，支持自定义壁纸、多图轮换和水波效果。搭配、家园、相机参数及暖暖档案在手机上也可使用，下面以电脑界面介绍。

<div align="center">
  <img src="img/screenshots/desktop-home.webp" alt="电脑主页：壁纸与功能入口" width="90%">
</div>

### 收藏搭配与灵感

#### 搭配码

添加喜欢的搭配，**图片、搭配码任选其一即可保存**。可补充备注、标签和原帖链接，随时搜索、复制或分享。

- 解析搭配码，查看服装、妆容、染色条件和自定义饰品参数。
- 用「搭配总结」查看收藏趋势、常用单品和标签分布。
- 为带图片的搭配生成分享图，也可批量导入、导出收藏。

<div align="center">
  <img src="img/screenshots/outfit-library.webp" alt="搭配收藏列表" width="60%">
  <img src="img/screenshots/outfit-summary.webp" alt="搭配总结与常用单品统计" width="36%">
</div>

**电脑自动接收搭配码：**在搭配码页面授权游戏的 `X6Game` 文件夹，在游戏里框选搭配截图并生成搭配码，再回到网页接收。每生成一条就回来一次，只能读取最新一条，不能批量找回历史记录；重复码或图片未更新时会跳过。可查看[操作图示](img/自动更新步骤.webp)。

#### 家园方案与相机参数

- **家园方案**：输入家园码或组合码，解析后保存，添加封面、备注和标签，方便下次复制使用。
- **相机参数**：输入参数码，或从游戏原图中解析并收藏，之后可复制回游戏相机使用。

<div align="center">
  <img src="img/screenshots/home-plan.webp" alt="家园方案收藏" width="48%">
  <img src="img/screenshots/camera-favorites.webp" alt="相机参数收藏" width="48%">
</div>

### 暖暖档案

- **共鸣记录**：按站内指引导入奇想手账数据或备份文件，查看抽数、套装收集进度和第一套／第二套记录。
- **个人衣橱**：浏览套装与部件，查看进化形态，按版本、星级和拥有情况筛选。导入衣橱数据后可查看个人收集进度。
- **妆容图鉴**：浏览全妆与各类妆容部件，查看大图、组成和关联套装。
- **满进动画**：按版本浏览套装动画，在站内播放或前往 B 站观看。

衣橱、妆容图鉴和满进动画无需导入即可浏览。衣橱收集状态可能遗漏或误判，请以游戏内为准。

<div align="center">
  <img src="img/screenshots/resonance.webp" alt="共鸣记录与收集进度" width="48%">
  <img src="img/screenshots/wardrobe.webp" alt="个人衣橱套装列表" width="48%">
  <img src="img/screenshots/makeup-catalog.webp" alt="妆容图鉴" width="48%">
  <img src="img/screenshots/evolution-animation.webp" alt="满进动画浏览与播放" width="48%">
</div>

### 游戏相册

点击「授权 X6Game」，选择游戏安装目录中的 `X6Game` 文件夹，网站会自动查找高画质相册。多个账号可切换查看；照片存在别处时，选择「打开独立相册」。

```text
…\InfinityNikki Launcher\InfinityNikki\X6Game
```

可按日期或动作浏览，放大照片，添加收藏与备注，批量导出或删除；还能解析拍摄参数和穿搭，制作横版或竖版分享图。

<div align="center">
  <img src="img/screenshots/album-timeline.webp" alt="按日期浏览游戏相册" width="90%">
</div>

普通删除会移入「最近删除」，可手动恢复，不会自动过期。**永久删除和专项清理会删除电脑中的真实文件，无法恢复。** 收藏与备注保存在相册内的 `album-metadata.json`，备份相册时请一起保留。

无法授权时，可尝试「兼容打开（只读）」：支持浏览、解析和导出，但不能修改原目录；刷新或查看新照片时需重新选择文件夹。

### 日常小工具

从顶部「工具」菜单打开：

- **兑换码**：查看奖励与有效期，一键复制，并标记使用情况。主页会提醒尚未查看的新码；提醒仅在站内显示。复制后自动标记「已兑换」，仍需到游戏中领取。
- **头像模拟器**：为照片搭配头像框，支持动态预览，导出静态 PNG 头像。
- **参数／搭配码解析**：直接选择游戏原图或输入代码，无需先加入收藏。
- **抽卡吉时**：娱乐参考，实际出率以游戏概率为准。

<div align="center">
  <img src="img/screenshots/redeem-codes.webp" alt="兑换码奖励、有效期与使用标记；具体内容以站内更新为准" width="48%">
  <img src="img/screenshots/avatar-simulator.webp" alt="头像模拟器" width="48%">
</div>

### 目录自动备份

在左侧「数据备份」选择专用空文件夹，按需开启搭配码、家园方案和相机参数的自动备份。仅在网页运行且文件夹授权有效时更新；保留最新状态，删除也会同步，不保留历史版本。相册原图、共鸣和衣橱不包含在内。

### 专项清理

从「工具 → 专项清理」进入，授权游戏目录后可清理低画质图片、截图、日志和缓存。请核对清理范围后再确认，删除的电脑文件无法恢复。

### 本地运行（可选）

日常使用直接打开网站即可。如需在电脑上运行：

1. 安装 Node.js 22.12.0 或更高版本。
2. 从 [GitHub Releases](https://github.com/sumopenny/Infinity-Nikki-Toolkit/releases) 或 [Gitee Releases](https://gitee.com/sumopenny/Infinity-Nikki-Toolkit/releases) 下载并完整解压。
3. 双击 `网站启动器.exe`，等待准备完成并打开网页，使用期间保留运行窗口。启动器不可用时运行 `start\Start-Remote-D1-Website.bat`。

<details>
<summary>开发与部署</summary>

在项目根目录运行：

```bash
npm install
npm run dev               # 本地开发
npm run build             # 检查并构建
npm run preview           # 预览构建结果
npm test                  # 自动化测试
npm run resources:update  # 手动更新图鉴资源
```

本地开发与预览默认连接 `https://nikkicube.pages.dev` 的在线服务，点赞、账号与云同步操作会影响线上数据；无需启动本地数据库。测试使用隔离数据库。资源不会在启动或构建时自动更新，也可用 `start\Update-Resources.bat` 手动更新。

更多说明：[Pages 部署](docs/pages-deployment.md) · [浏览器存储开发约定](docs/browser-storage.md)。

</details>

## 备份与迁移

**收藏保存在当前浏览器，换设备、换网址或清除网站数据前，请先备份。** 安装为应用也不能替代备份。

| 方式 | 包含什么 | 怎么用 |
| --- | --- | --- |
| 全部数据 ZIP | 搭配、家园、相机参数、共鸣、衣橱，以及已保存的方案图片与封面 | 「更多 → 导出全部数据」，在另一设备或网址「导入全部数据」；请保留 ZIP 原样 |
| 电脑自动备份 | 搭配、家园、相机参数 | 见电脑端[目录自动备份](#目录自动备份) |
| 手动云同步 | 共鸣、衣橱 | 登录后选择模块，手动上传或下载；登录不会自动同步 |

**以上均不包含游戏相册原图，请另行备份照片文件夹。**

导入或同步前，请注意：

- 「导入全部数据」按各模块规则合并，遇到冲突请按提示选择。
- 暖暖档案「添加数据」会整份替换勾选模块，预览中没有的旧记录会移除。
- 云同步上传会覆盖对应云端存档，下载会替换对应本地记录，不会合并。

## 常见问题

更多问题请前往[官网常见问题](https://nikki3.pages.dev/#faq)查看。

**照片解析失败？** 使用游戏原图；裁剪、压缩或转存可能丢失数据。提示 UID 时，填写拍摄该照片的账号 UID。

**相册打不开或没有照片？** 确认选对文件夹，重新授权，或尝试「兼容打开（只读）」。不要选择磁盘根目录。

**换浏览器后收藏为空？** 数据不会自动带过去。在原浏览器导出全部数据，再到新浏览器导入；共鸣与衣橱也可手动云同步。

**图片、详情加载失败？** 检查网络并重试。遇到数据异常先保留备份，不要急着清除网站数据；可通过「更多 → 问题反馈」或 [GitHub Issues](https://github.com/sumopenny/Infinity-Nikki-Toolkit/issues) 反馈。

## 数据与隐私

照片浏览和照片参数解析在本地完成，不上传原图；搭配码解析会将分享码发送给解析服务。共鸣与衣橱只有在手动上传时才保存到云端。

「清除缓存」不删除收藏；**「清除数据」会移除当前浏览器的记录、图片、设置和授权，并退出登录**，但不会删除电脑文件或云端存档。操作前请导出备份。

## 致谢与许可证

参考项目：[暖暖相册](https://github.com/RanAxro/nikki_albums)、[共鸣录](https://github.com/dastrokes/gongeo.us-nikki-tracker)。

[项目许可证](LICENSE) · [图表第三方声明](public/outfit-chart-licenses.txt) · [GitHub](https://github.com/sumopenny/Infinity-Nikki-Toolkit) · [Gitee](https://gitee.com/sumopenny/Infinity-Nikki-Toolkit)

本项目为独立社区工具，与《无限暖暖》官方及发行方无隶属或背书关系。

# 耳语小窝 · Whisper Nest

> 把悄悄话，只说给你听。

一个写给情侣、夫妻、好友的微信小程序：两个人建一间只属于彼此的小窝，写下的每一句悄悄话都只会投递给对方。没有广场、没有陌生人、没有公开主页。

界面采用奶油底色、蜜桃粉与手绘感原创插画，包含 6 个原创角色头像、7 个心情贴纸、6 种信纸配色和一套完整的信封 / 信箱 / 双人角色插画。

## 当前状态

- **AppID**：`wx19f5508f952a21ef`（已写入 `project.config.json`）。
- **云环境**：`xiaowo-d9gp53vdg25ca86b1`（别名 `xiaowo`，`ap-shanghai`，PG 模式：PostgreSQL + `database_v2` 文档接口 + 云函数 V2）。
- **已部署到云端的 V2 云函数**（Node.js 24.11、1024 MB）：
  - `room`：配对 / 小窝状态 / 名片 / 解散 / 积压统计
  - `whisper`：发信 / 收件箱 / 读信 / 已读 / 珍藏
  - `reminder`：积压未拆信提醒（订阅消息）
- `miniprogram/config.js` 的 `cloudEnvId` 已填入上述环境，**项目默认以云端模式运行**。想回本地演示时，把它设为空字符串 `''`。
- 已通过：
  - 真实微信开发者工具模拟器 + 真实云环境 V2 全流程测试（创建 / 加入 / 互发 / 拆信 / 珍藏 / 寄出隐私 / 解散清空）；
  - CloudBase HTTP API 集成测试（权限隔离、分页、原子加入、`DOCUMENT_NOT_FOUND` 处理、积压统计、`reminder dryRun`）；
  - 本地 `@cloudbase/node-sdk` 数据库语义探测与 `tools/reminder-scheduler.js` 实测。
- **真实订阅消息推送还差三步**（见下文「久未拆阅提醒」）：
  1. 在公众平台选择订阅消息模板，把模板 ID 填入 `miniprogram/config.js` 和 `cloudfunctions/reminder/config.js`，并按模板关键词调整 `fields`；
  2. 给 `reminder` 云函数配置 `WX_APPSECRET` 环境变量（AppSecret 只放服务端；本环境实测 `callWxOpenApi` 桥接不可用）；
  3. 用外部定时器（云托管定时任务 / 你的服务器 crontab / GitHub Actions 等）每天运行 `tools/reminder-scheduler.js`，因为云函数 V2 暂不支持定时触发器。

> 本地部署配置 `cloudbaserc.json` 已生成（含本环境 API Key 与提醒口令，已加入 `.gitignore`，**不要提交或发给别人**）；仓库内提供脱敏示例 `cloudbaserc.example.json`。

## 功能

- **双人配对**：填写昵称、选择原创头像和关系（情侣 / 夫妻 / 好友），创建小窝后通过 6 位邀请码或微信分享卡片邀请另一半加入；两人到齐后自动进入小窝。
- **写悄悄话**：500 字以内，支持 7 种心情贴纸、6 种信纸配色、每日灵感开头、草稿自动保存。
- **我们的信箱**：分为「收到的信」和「寄出的心意」，可按全部 / 未拆 / 已珍藏筛选；未拆开的信在列表里保持悬念，点开后先展示封口信封，拆开才显示信纸与正文。
- **仅收信人可见的正文**：每封悄悄话只存入收信人的信箱；发件人一侧不保留、不显示正文副本，只记录送达、拆阅与珍藏状态。
- **小心心珍藏**：收信人可以把喜欢的信珍藏起来，并随时取消。
- **只属于两个人**：没有公开内容与搜索索引；读信页禁用分享菜单；解散小窝时会一并清空全部悄悄话。
- **久未拆阅提醒**：
  - 应用内引导（所有模式生效）：首页未读横幅显示「有 N 封悄悄话已经等了太久」，信箱未拆卡片显示「等了太久 · 快拆开」；
  - 微信订阅消息推送（云端模式 + 已配置模板 / 凭证 / 外部定时器后生效）：收信人可在「我们」页或读信页底部开启；云端会把同一收信人的积压来信汇总成一条提醒，点击直接进入「收到的信 → 未拆」。
- **本地预览模式**：把 `cloudEnvId` 设为 `''` 后，无需后端即可在开发者工具里体验带示例来信的完整界面。

## 本地预览模式

1. 打开微信开发者工具，导入项目根目录 `whisper-nest`（不是 `miniprogram` 子目录）。
2. 把 `miniprogram/config.js` 的 `cloudEnvId` 临时改成 `''`，重新编译。
3. 应用会进入本地预览模式：
   - 首页自带示例小窝（小满 & 阿栗，相恋第 87 天）与 4 封示例来信（其中 1 封已超过 24 小时未拆，会触发积压文案与标签）；
   - 「我们」页可以点「重新体验配对流程」「恢复示例数据」；
   - 示例数据只保存在本机 Storage（`whisper_nest_demo_v1`），仅用于预览界面，**不是真实的隐私通信**。
4. 再测云端时把 `cloudEnvId` 改回 `xiaowo-d9gp53vdg25ca86b1`。

## 云端后端（CloudBase 云函数 V2 + PG 模式）

当前环境是 **云函数 V2**（`Backend: cbf`，仅支持 Node.js 24，不支持层与定时触发器）和 **PG 模式**（PostgreSQL 底座；`DocumentExt=true`，可用 `database_v2` 文档型数据库接口）。前端仍然使用 `wx.cloud.callFunction({ name, data })`，调用方式与基础库无关，不需要配置服务器合法域名。

### 资源

| 资源 | 说明 |
| --- | --- |
| `cloudfunctions/room` | 配对、邀请码、小窝状态、名片、解散；返回 `unread / backlogUnread / received / hearted / sent` |
| `cloudfunctions/whisper` | 发信（内容安全校验 + 只回传状态）、收/发件箱、读信、已读、珍藏 |
| `cloudfunctions/reminder` | 扫描 `readAt == null && createdAt <= now - backlogHours` 的悄悄话，按收信人汇总发订阅消息 |
| 数据库集合 `users` | 昵称、头像预设、`reminderDayKey / lastReminderAt` 等提醒状态（`_id` = openid） |
| 数据库集合 `rooms` | `inviteCode / status(waiting/active) / memberA / memberB / relationType / createdAt / activatedAt` |
| 数据库集合 `whispers` | `roomId / senderOpenid / recipientOpenid / content / mood / theme / createdAt / readAt / hearted` |

- 三个集合会在云函数首次调用时通过 `db.createCollection()` 自动创建（已创建成功）。客户端页面**从不**直接访问 `wx.cloud.database()`，只通过云函数读写。
- 建议在云开发控制台把这三个集合的访问权限收紧为「所有用户不可读写 / 仅服务端访问」（PG 模式下为集合权限或 PostgreSQL 的 GRANT + RLS）。云函数通过 `CLOUDBASE_APIKEY` 以服务端身份访问。
- 云函数通过 `event.userInfo.openId`（并回退 `app.auth().getUserInfo().openId`）识别当前微信用户；返回给前端的数据不包含 openid。

### 重新部署云函数

Node.js 24 运行时不支持云端安装依赖，**每个函数目录都要在本地安装好 `node_modules` 再上传**：

```bash
cd cloudfunctions/room && npm install --omit=dev && cd ../..
cd cloudfunctions/whisper && npm install --omit=dev && cd ../..
cd cloudfunctions/reminder && npm install --omit=dev && cd ../..
```

> `package.json` 中固定使用 `@cloudbase/node-sdk@4.2.3`；不要改成 `4.2.4`（它依赖的 `@cloudbase/js-sdk@~3.12.1` 在 npm 上不存在，会导致安装失败）。

登录 CloudBase CLI 并部署：

```bash
npx @cloudbase/cli@3.10.1 login              # 设备码 / 浏览器授权
tcb fn deploy --all --force                  # 在项目根目录读取 cloudbaserc.json
tcb fn list -e xiaowo-d9gp53vdg25ca86b1      # 确认三个函数为 Active / Nodejs24.11
```

`cloudbaserc.json` 关键内容（本地已生成且被 `.gitignore` 忽略；可参考 `cloudbaserc.example.json`）：

- `envId: "xiaowo-d9gp53vdg25ca86b1"`，`runtime: "Nodejs24.11"`，`memorySize: 1024`（V2 只接受 1024 / 2048 / 3072 / 4096）；
- `installDependency: false`，本地 `node_modules` 随包上传；
- 三个函数的 `envVariables`：
  - `CLOUDBASE_APIKEY`：环境 API Key（通过 CloudBase 控制台或 `tcb env apikey create <name> -e <envId> --json` 创建），供 Node SDK 访问数据库；
  - `reminder` 额外需要 `WX_APPSECRET`（订阅消息发送，仅服务端保存）与 `REMINDER_ADMIN_KEY`（提醒任务口令，可用随机长字符串）。

> **更换 / 轮换 API Key**：在 CloudBase 控制台重新创建后更新本地 `cloudbaserc.json` 的 `CLOUDBASE_APIKEY`，重新 `tcb fn deploy --all --force`；不要提交 `cloudbaserc.json`，也不要放进小程序代码。

### 已知限制（云函数 V2）

- 不支持定时触发器 → 积压提醒用外部定时器调用（见下一节）。
- 只支持 Node.js 24；内存只能选 1024/2048/3072/4096 MB。
- 数据库访问必须通过 `@cloudbase/node-sdk` 4.x + `CLOUDBASE_APIKEY` 环境变量，不再使用 `wx-server-sdk` 的数据库接口。
- `db.createCollection()` 已存在的集合会抛 `DATABASE_COLLECTION_ALREADY_EXIST`，按 `_id` 查询不存在的文档会抛 `DOCUMENT_NOT_FOUND`；当前代码都已捕获处理。
- 微信开发者工具「右键上传云函数」走的是 V1 接口，对 V2 环境会报 `ResourceNotFound.Namespace`；请使用 `tcb fn deploy` 或 CloudBase 平台。

## 久未拆阅提醒（订阅消息）

### 1. 选择并配置订阅消息模板

1. 登录微信公众平台 → 功能 → 订阅消息 → 公共模板库 / 我的模板，选择一个提醒类模板（如待办 / 消息提醒类，含提醒内容、数量、时间、备注关键词更合适）。
2. 复制**模板 ID**，查看模板的**关键词字段名**（例如 `thing1`、`number2`、`time3`、`thing4`）。
3. 填写两份配置，保持模板 ID 一致：
   - `miniprogram/config.js` → `reminder.templateId`
   - `cloudfunctions/reminder/config.js` → `templateId`
4. 在 `cloudfunctions/reminder/config.js` 中按模板实际关键词调整 `fields`：

```js
fields: {
  title: 'thing1',   // 提醒标题，thing 类截断到 20 字
  count: 'number2',  // 积压封数；模板没有数字关键词时设为 ''
  time: 'time3',     // 提醒时间（YYYY年M月D日 HH:mm，time 类格式）
  note: 'thing4'     // 温馨提示；不需要可设为 ''
}
```

代码会按字段前缀适配 `thing`（20 字）、`number`（纯数字）、`time` / `date`、`phrase`（5 字）、`name`（10 字）、`character_string`（32 字）；超长会按规则截断。

### 2. 配置发送凭证

- 在微信公众平台 → 开发管理 → 开发设置获取小程序 **AppSecret**。
- 在 CloudBase 控制台 → 云函数 → `reminder` → 函数配置 → 环境变量，添加 `WX_APPSECRET`（也可在本地 `cloudbaserc.json` 的 `reminder.envVariables` 加入后重新部署；该文件已被 `.gitignore` 忽略）。
- **AppSecret 只放在服务端环境变量中**，不要写进仓库、小程序代码或聊天记录。
- 配置后 `sendMode: 'auto'` 会优先调用微信 REST API（`cgi-bin/token` → `cgi-bin/message/subscribe/send`）。未配置 `WX_APPSECRET` 时才会尝试 CloudBase 的 `callWxOpenApi`；本环境实测不可用，因此正式推送请务必配置 `WX_APPSECRET`。
- `cloudfunctions/reminder/config.js` 的 `miniprogramState`：正式版用 `formal`，体验版联调可用 `trial`，开发版联调可用 `developer`。

### 3. 外部定时器（替代 V2 缺失的定时触发器）

云函数 V2 没有内置定时触发器。请在任意外部定时器（你自己的服务器 crontab、CloudBase 云托管定时任务、GitHub Actions schedule 等）每天调用一次仓库里的脚本：

```bash
# 只演练，不发送（推荐先跑这个）
CLOUDBASE_ENV_ID=xiaowo-d9gp53vdg25ca86b1 \
CLOUDBASE_API_KEY=<API Key> \
REMINDER_ADMIN_KEY=<提醒口令> \
REMINDER_ACTION=dryRun \
node tools/reminder-scheduler.js

# 正式每日定时（带最小间隔 + 每日一条去重）
CLOUDBASE_ENV_ID=... CLOUDBASE_API_KEY=... REMINDER_ADMIN_KEY=... \
node tools/reminder-scheduler.js scheduled
```

- 脚本通过 CloudBase HTTP API 调用 `reminder`：`POST https://<envId>.api.tcloudbasegateway.com/v1/functions/reminder`，请求头 `Authorization: Bearer <API Key>`。
- `REMINDER_ADMIN_KEY` 需与 `cloudbaserc.json` 中 `reminder.envVariables.REMINDER_ADMIN_KEY` 一致（或与 `reminder` 函数环境变量里的口令一致；不要把它写进前端）。
- 示例 crontab（每天 20:00，北京时间）：

```cron
0 20 * * * CLOUDBASE_ENV_ID=xiaowo-d9gp53vdg25ca86b1 CLOUDBASE_API_KEY=xxx REMINDER_ADMIN_KEY=xxx /usr/bin/node /path/to/whisper-nest/tools/reminder-scheduler.js scheduled >> /var/log/whisper-reminder.log 2>&1
```

- `reminder` 函数支持的 `action`：
  - `dryRun`：只统计会提醒谁/几条及标题，不发送、不改状态（需 `adminKey`）；
  - `runNow`：立即真实执行，**忽略最小间隔和每日去重**，用于联调；注意会真实发送；
  - `scheduled`：正式定时模式，遵守 20 小时最小间隔与每日一条原子占位。
- 所有 action 都必须携带 `adminKey`，未配置口令或口令不匹配会直接返回 `FORBIDDEN`。

### 4. 提醒规则与收信人授权

- 扫描 `readAt == null` 且 `createdAt <= now - 24h`（`backlogHours`，需与 `room` 云函数的 `BACKLOG_HOURS`、`miniprogram/config.js` 保持一致）的悄悄话，按收信人分组。
- 同一收信人的积压来信汇总为一条，例如「阿栗 给你留了 2 封悄悄话」；点击 `page` 打开 `pages/inbox/inbox?tab=received&filter=unread`。
- 最小间隔 20 小时；`users.reminderDayKey` 原子占位保证同一自然日最多一条，防止定时器重复投递造成重复推送。
- 用户未授权 / 一次性额度用尽时微信返回 `43101`，记为 `not_subscribed` 并写入尝试时间，不会在每轮定时任务里反复尝试；其他错误记为 `failed` 并记录错误码与截断后的错误信息。
- **收信人授权入口**：
  - 云端模式 + 已配置模板 ID 时，「我们」页会出现可点击的「开启来信提醒」按钮；读信页底部也会出现「开启提醒」卡片；
  - 点击后调用 `wx.requestSubscribeMessage({ tmplIds: [templateId] })`；用户允许后即完成一次授权；
  - 一次性订阅模板每授权一次只能下发一条，提醒用完后需要再次开启；若类目支持长期订阅则可持续生效。
- 当前 `templateId` 仍为空，因此界面显示「暂未配置提醒模板」，不会弹授权窗口；填好模板并重新编译/部署后自动启用。
- 定时任务返回的数据不包含 openid，只包含封数、标题、字段名和错误摘要。

### 5. 无订阅也能引导用户

不依赖订阅消息，本地预览模式与云端模式下只要存在超过 `backlogHours` 的未拆悄悄话：

- 首页未读横幅切换为「有 N 封悄悄话已经等了太久 / 别让 TA 的心意等太久，去拆开看看吧」，并强调「去拆信」；
- 信箱内对应的未拆卡片显示「等了太久 · 快拆开」标签；
- 未读角标与新信数量保持一致。

## 隐私与权限设计

- **身份只取自服务端**：云函数通过 `event.userInfo.openId`（V2 微信调用上下文）或 `app.auth().getUserInfo().openId` 识别用户；不接收客户端传入的 openid 参数；返回给前端的数据不包含 openid。
- **小窝只容两人**：创建时写入 `memberA` 和空的 `memberB`；加入时使用带条件的原子更新 `status = waiting && memberB = ''` 防止第三人或并发加入，住满后邀请码立即失效。
- **收信人独占正文**：
  - 发信时收件人由当前有效小窝推导，客户端不能指定；正文做 1–500 字校验；`WX_APPSECRET` 存在时调用微信 `msg_sec_check`，异常时按 `SECURITY_FAIL_CLOSED` 策略处理（默认记录日志后放行）；
  - `send` 只返回送达状态，不含正文；`inbox` 的「寄出的心意」只返回心情、信纸、时间、拆阅与珍藏状态，不返回 `content`；
  - `get` / `markRead` / `toggleHeart` 校验当前用户是收信人且属于当前有效小窝；发件人读取会得到「这封悄悄话只属于收信人哦」。
- **读取与已读分离**：读信页先展示封口信封，点击拆开后才调用 `markRead`；未点开不会变成已读。
- **解散即清空**：任一方解散小窝会删除该小窝的全部 `whispers` 与 `rooms` 文档。
- **提醒权限**：`reminder` 的所有操作（含 `dryRun`）必须携带管理员口令；`cloudbaserc.json` 与 `WX_APPSECRET`、API Key 均只存在服务端 / 本机，已加入 `.gitignore`；定时任务输出不含 openid 与正文。
- **不公开、不索引**：`sitemap.json` 禁止索引；读信页调用 `wx.hideShareMenu()`；写悄悄话不保留已发送正文。
- **本地预览模式的边界**：演示数据只存在本机 Storage，用于 UI 预览，不提供任何真实隐私保障；页面中会明确显示「本地预览模式」。

## 目录结构

```text
whisper-nest/
├─ project.config.json                  # AppID：wx19f5508f952a21ef；miniprogramRoot / cloudfunctionRoot
├─ cloudbaserc.example.json             # 部署配置示例（不含真实密钥）；本地 cloudbaserc.json 已忽略
├─ miniprogram/
│  ├─ app.js / app.json / app.wxss      # 全局配置、安全区布局、共享样式
│  ├─ config.js                         # 云环境 ID、订阅消息模板 ID、积压时长
│  ├─ sitemap.json                      # 禁止搜索索引
│  ├─ assets/                           # 原创 PNG：头像 / 心情 / 图标 / 插画 / 分享封面
│  ├─ components/bottom-nav/            # 自定义底部导航
│  ├─ data/presets.js                   # 头像、心情、信纸、关系、每日灵感
│  ├─ utils/layout.js, format.js        # 安全区布局、格式化、积压标记
│  ├─ utils/reminder.js                 # wx.requestSubscribeMessage 授权封装
│  ├─ services/{index,demo,cloud}.js    # demo / 云函数切换与 wx.cloud.callFunction 封装
│  └─ pages/
│     ├─ home/                          # 首页（积压横幅、来信提醒）
│     ├─ pair/                          # 创建 / 加入 / 等待另一半
│     ├─ write/                         # 写信 + 寄出回执
│     ├─ inbox/                         # 收到的信 / 寄出的心意 / 逾期标签
│     ├─ letter/                        # 封口信封 → 拆信 → 珍藏 / 回信 / 开启提醒
│     └─ us/                            # 我们的小窝、来信提醒卡片、名片编辑、解散
├─ cloudfunctions/                      # CloudBase 云函数 V2（每个目录内含 package.json + node_modules）
│  ├─ room/                             # 配对与小窝状态（含自动建集合、积压统计）
│  ├─ whisper/                          # 悄悄话投递与信箱
│  └─ reminder/                         # 积压提醒（index.js + config.js，无定时触发器）
├─ design/app-icon/                     # 小程序账号头像 / 图标（三款候选 + 1024/512/144 + 对比图）
└─ tools/
   ├─ build_assets.py                   # 生成小程序内原创 PNG 资源
   ├─ build_app_icon.py                 # 生成小程序头像 / 图标
   ├─ check_static.py                   # 静态检查（JSON/JS/WXML/WXSS/资源/模板表达式）
   └─ reminder-scheduler.js             # 外部定时器调 reminder 的脚本（HTTP API + API Key）
```

## 开发与自检

```bash
# 静态检查：JSON、JS 语法、WXML 标签与表达式、WXSS 括号、资源引用
python tools/check_static.py

# 重新生成原创小程序内资源（需要本机 Chrome/Edge）
python tools/build_assets.py

# 重新生成小程序头像 / 图标
python tools/build_app_icon.py

# 提醒定时任务（需先设置 CLOUDBASE_ENV_ID / CLOUDBASE_API_KEY / REMINDER_ADMIN_KEY）
node tools/reminder-scheduler.js dryRun
```

- 页面不依赖任何小程序端 npm 包；云函数运行时依赖已安装在各自的 `cloudfunctions/*/node_modules`。
- 前端采用自定义导航栏，`utils/layout.js` 读取状态栏与胶囊位置；已在真实微信开发者工具模拟器里验证。
- 本次交付已完成真实模拟器 + 真实云环境的端到端交互测试，并验证了数据库自动建集合、原子加入、权限隔离、积压统计与提醒 `dryRun`。

## 上线前检查清单

- [x] 使用 AppID `wx19f5508f952a21ef` 创建云环境 `xiaowo-d9gp53vdg25ca86b1` 并填入 `miniprogram/config.js`。
- [x] 部署 `room`、`whisper`、`reminder` 三个 V2 云函数（Nodejs24.11 / 1024 MB）。
- [x] 云函数首次调用自动创建 `users / rooms / whispers` 集合；在 CloudBase 控制台确认三个集合的访问权限为仅服务端可读写。
- [ ] 在公众平台选择订阅消息模板，填写 `miniprogram/config.js` 与 `cloudfunctions/reminder/config.js` 的 `templateId`、调整 `fields`，重新部署 `reminder`。
- [ ] 给 `reminder` 云函数配置 `WX_APPSECRET`（AppSecret，仅服务端），并确认 `miniprogramState` 与版本匹配。
- [ ] 在外部定时器（服务器 cron / 云托管定时任务等）每天运行 `tools/reminder-scheduler.js scheduled`，并先用 `dryRun` 验证。
- [ ] 用两个真实微信号测试：创建 → 加入 → 互发 → 拆信 → 珍藏 → 解散清空。
- [ ] 收信人在「我们」或读信页开启来信提醒后，用 `runNow` / 定时器验证订阅消息跳转到未拆信箱，并处理 `43101` / `47003` 等日志。
- [ ] 在微信公众平台配置小程序名称、服务类目、用户隐私保护指引与 UGC 内容安全要求。
- [ ] 上传小程序头像：`design/app-icon/app-icon.png`（其他候选见 `design/app-icon/preview.png`）。
- [ ] 上线后轮换 / 保管好本机 `cloudbaserc.json` 中的 API Key 与 `REMINDER_ADMIN_KEY`，不要把任何密钥提交到代码仓库。

---

**耳语小窝 v1.0.0** · 把悄悄话，只说给你听。

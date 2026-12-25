/**
 * 久未拆阅提醒配置（仅云函数使用，不会打包进小程序前端）。
 *
 * 当前项目按 CloudBase「云函数 V2」运行（环境 xiaowo-d9gp53vdg25ca86b1）。
 * 1. 在微信公众平台 -> 功能 -> 订阅消息 -> 我的模板 里选择模板，
 *    把模板 ID 同时填到：
 *      - cloudfunctions/reminder/config.js: templateId
 *      - miniprogram/config.js: reminder.templateId
 * 2. 按所选模板的关键词修改 fields 映射；不用的字段填 ''。
 *    默认示例假设：thing1（提醒内容）、number2（数量）、time3（时间）、thing4（备注）。
 * 3. backlogHours 需与 miniprogram/config.js 的 reminder.backlogHours、
 *    cloudfunctions/room/index.js 的 BACKLOG_HOURS 保持一致。
 * 4. 发送凭证：在本环境实测 callWxOpenApi 桥接不可用，正式推送请在 reminder 云函数环境变量配置
 *    WX_APPSECRET（小程序 AppSecret，只放服务端；不要写进代码或仓库）。sendMode='auto' 时配置了
 *    WX_APPSECRET 会直接走微信 REST API。miniprogramState: 正式版 'formal'；体验版 'trial'；开发版 'developer'。
 * 5. 由于云函数 V2 暂不支持定时触发器，需要在外部定时器（云托管定时任务 / 你的服务器 cron）
 *    每天调用 reminder 函数，并传入 action='scheduled' 与 adminKey。
 *    adminKey 可用 REMINDER_ADMIN_KEY 环境变量覆盖（推荐），否则读取这里的 adminKey。
 */
module.exports = {
  appId: 'wx19f5508f952a21ef',
  templateId: '',

  fields: {
    title: 'thing1',
    count: 'number2',
    time: 'time3',
    note: 'thing4'
  },

  backlogHours: 24,
  minIntervalHours: 20,
  page: 'pages/inbox/inbox?tab=received&filter=unread',
  miniprogramState: 'formal',
  // auto: 配置了 WX_APPSECRET 时走微信 REST API，否则尝试 callWxOpenApi；
  // rest: 只用 WX_APPSECRET 直连微信接口；openapi: 只用 callWxOpenApi。
  sendMode: 'auto',
  adminKey: ''
};

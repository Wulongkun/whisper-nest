module.exports = {
  // 当前已接入 CloudBase 云函数 V2 环境（PG 模式 + database_v2），项目默认以云端模式运行。
  // 如果想回到不联网的本地演示，把 cloudEnvId 设为空字符串 '' 即可。
  cloudEnvId: 'xiaowo-d9gp53vdg25ca86b1',

  reminder: {
    // 微信公众平台 -> 功能 -> 订阅消息 -> 我的模板 里的模板 ID。
    // 需要与 cloudfunctions/reminder/config.js 的 templateId 保持一致；
    // 同时还需给 reminder 云函数配置 WX_APPSECRET（AppSecret 仅放服务端）才有真实推送。
    templateId: '',
    // 未拆超过多少小时视为「积压太久」；需与 cloudfunctions/reminder/config.js、room 云函数里的值保持一致。
    backlogHours: 24
  }
};

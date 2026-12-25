const config = require('../config');

function getSettings() {
  const raw = (config && config.reminder) || {};
  const templateId = String(raw.templateId || '').trim();
  let backlogHours = Number(raw.backlogHours);
  if (!isFinite(backlogHours) || backlogHours <= 0) backlogHours = 24;
  return { templateId, backlogHours };
}

function isConfigured() {
  return !!getSettings().templateId;
}

function getBacklogHours() {
  return getSettings().backlogHours;
}

function requestSubscribe() {
  const settings = getSettings();
  if (!settings.templateId) {
    return Promise.resolve({
      accepted: false,
      status: 'not_configured',
      message: '还没有配置订阅消息模板 ID'
    });
  }
  if (typeof wx === 'undefined' || !wx.requestSubscribeMessage) {
    return Promise.resolve({
      accepted: false,
      status: 'unsupported',
      message: '当前微信版本还不支持订阅消息，升级微信后再试试吧'
    });
  }

  return new Promise((resolve, reject) => {
    wx.requestSubscribeMessage({
      tmplIds: [settings.templateId],
      success: (res) => {
        const status = res && res[settings.templateId];
        let message = '没有完成提醒授权';
        if (status === 'accept') message = '来信提醒已开启';
        else if (status === 'reject') message = '你刚才拒绝了提醒授权，可以稍后再开启';
        else if (status === 'ban') message = '提醒授权已被关闭，请在微信设置里重新允许';
        resolve({
          accepted: status === 'accept',
          status: status || 'unknown',
          message
        });
      },
      fail: (err) => {
        console.warn('[reminder] requestSubscribeMessage failed', err);
        reject(new Error('开启提醒没有成功，请稍后再试'));
      }
    });
  });
}

module.exports = {
  getSettings,
  isConfigured,
  getBacklogHours,
  requestSubscribe
};

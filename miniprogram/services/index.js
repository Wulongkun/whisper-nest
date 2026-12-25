const demo = require('./demo');
const cloud = require('./cloud');

const CLOUD_METHODS = [
  'getBootstrap',
  'updateProfile',
  'createRoom',
  'joinRoom',
  'lookupInvite',
  'dissolveRoom',
  'sendWhisper',
  'getInbox',
  'getLetter',
  'markRead',
  'toggleHeart'
];

const DEMO_ONLY_METHODS = ['simulatePartnerJoin', 'resetDemo', 'restoreDemo'];

let mode = 'demo';

function init(options) {
  const envId = String((options && options.cloudEnvId) || '').trim();
  const hasCloud = !!envId && !/^your[_-]?/i.test(envId) && typeof wx !== 'undefined' && !!wx.cloud;
  if (hasCloud) {
    try {
      cloud.init(envId);
      mode = 'cloud';
      return mode;
    } catch (err) {
      console.error('[service] 云开发初始化失败，已回退到本地预览模式：', err);
    }
  }
  demo.init();
  mode = 'demo';
  return mode;
}

function getMode() {
  return mode;
}

function isDemo() {
  return mode === 'demo';
}

function pickImpl() {
  return mode === 'cloud' ? cloud : demo;
}

const api = { init, getMode, isDemo };

CLOUD_METHODS.forEach((method) => {
  api[method] = function delegated(...args) {
    const impl = pickImpl();
    return impl[method](...args);
  };
});

DEMO_ONLY_METHODS.forEach((method) => {
  api[method] = function demoOnly(...args) {
    if (mode !== 'demo') {
      return Promise.reject(new Error('这个操作只在本地预览模式中可用'));
    }
    return demo[method](...args);
  };
});

module.exports = api;

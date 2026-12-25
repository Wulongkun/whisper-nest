let initialized = false;

function init(envId) {
  if (initialized) return;
  wx.cloud.init({ env: envId, traceUser: true });
  initialized = true;
}

function userError(message, code) {
  const error = new Error(message || '小窝开小差了，再试一次吧');
  error.userFacing = true;
  error.code = code || 'CLOUD_ERROR';
  return error;
}

async function call(name, action, payload) {
  const data = Object.assign({ action }, payload || {});
  let response;
  try {
    response = await wx.cloud.callFunction({ name, data });
  } catch (err) {
    console.error(`[cloud:${name}:${action}]`, err);
    throw new Error('网络好像打了个盹，再试一次吧');
  }
  const result = response && response.result;
  if (!result || result.ok !== true) {
    throw userError(result && result.message, result && result.code);
  }
  return result.data;
}

module.exports = {
  init,
  getBootstrap: () => call('room', 'bootstrap'),
  updateProfile: (payload) => call('room', 'updateProfile', payload),
  createRoom: (payload) => call('room', 'createRoom', payload),
  joinRoom: (payload) => call('room', 'joinRoom', payload),
  lookupInvite: (inviteCode) => call('room', 'lookupInvite', { inviteCode }),
  dissolveRoom: () => call('room', 'dissolveRoom'),
  sendWhisper: (payload) => call('whisper', 'send', payload),
  getInbox: (params) => call('whisper', 'inbox', params),
  getLetter: (id) => call('whisper', 'get', { id }),
  markRead: (id) => call('whisper', 'markRead', { id }),
  toggleHeart: (id) => call('whisper', 'toggleHeart', { id })
};

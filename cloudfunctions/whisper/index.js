/**
 * 耳语小窝 · whisper 云函数（CloudBase 云函数 V2）
 * 运行时：Node.js 24；依赖：@cloudbase/node-sdk 4.2.3
 */
const tcb = require('@cloudbase/node-sdk');

const app = tcb.init({ env: tcb.SYMBOL_CURRENT_ENV });
const db = app.database();
const _ = db.command;

const ROOMS = 'rooms';
const WHISPERS = 'whispers';
const MAX_CONTENT = 500;
const MOOD_KEYS = ['sweet', 'love', 'warm', 'miss', 'sunny', 'night', 'cheer'];
const THEME_KEYS = ['peach', 'berry', 'butter', 'mint', 'sky', 'lilac'];
const FILTERS = ['all', 'unread', 'hearted'];
// 内容安全接口异常时是否拦截发送。配置 WX_APPSECRET 后，可把这里改为 true。
const SECURITY_FAIL_CLOSED = false;
const DEFAULT_APP_ID = 'wx19f5508f952a21ef';

let whispersReady = false;
let tokenCache = { value: '', expiresAt: 0 };

function ok(data) {
  return { ok: true, data };
}

function fail(code, message) {
  return { ok: false, code, message };
}

function userError(code, message) {
  const error = new Error(message);
  error.userFacing = true;
  error.code = code;
  return error;
}

function errorText(err) {
  if (!err) return '';
  return `${err.code || ''} ${err.errCode || ''} ${err.message || ''} ${err.errMsg || ''}`;
}

async function ensureWhispersCollection() {
  if (whispersReady) return;
  try {
    const res = await db.createCollection(WHISPERS);
    if (res && res.code && !/exist|already|duplicate|已存在/i.test(errorText(res))) {
      console.warn('[whisper] createCollection warning', res.code, res.message || '');
    }
  } catch (err) {
    if (!/exist|already|duplicate|已存在/i.test(errorText(err))) {
      console.warn('[whisper] createCollection skipped', errorText(err));
    }
  }
  whispersReady = true;
}

function getOpenId(event) {
  const info = event && event.userInfo;
  if (info && typeof info === 'object') {
    const id = info.openId || info.openid || info.OPENID;
    if (id) return id;
  }
  try {
    const authInfo = app.auth().getUserInfo();
    if (authInfo && authInfo.openId) return authInfo.openId;
  } catch (err) {
    // ignore
  }
  return '';
}

function cleanMood(value) {
  return MOOD_KEYS.indexOf(value) >= 0 ? value : 'sweet';
}

function cleanTheme(value) {
  return THEME_KEYS.indexOf(value) >= 0 ? value : 'peach';
}

async function findActiveRoom(openid) {
  const col = db.collection(ROOMS);
  const asCreator = await col.where({ memberA: openid }).limit(10).get();
  const foundA = ((asCreator && asCreator.data) || []).find(
    (room) => room.status === 'active' && room.memberB
  );
  if (foundA) return foundA;

  const asPartner = await col.where({ memberB: openid }).limit(10).get();
  const foundB = ((asPartner && asPartner.data) || []).find((room) => room.status === 'active');
  return foundB || null;
}

async function requireActiveRoom(openid) {
  const room = await findActiveRoom(openid);
  if (!room) {
    throw userError('NO_ACTIVE_ROOM', '你还没有进入小窝，或者小窝已经解散啦');
  }
  return room;
}

function partnerOf(room, openid) {
  return room.memberA === openid ? room.memberB : room.memberA;
}

async function getAccessToken() {
  const appId = process.env.WX_APPID || DEFAULT_APP_ID;
  const appSecret = process.env.WX_APPSECRET || '';
  if (!appSecret) return '';
  const now = Date.now();
  if (tokenCache.value && tokenCache.expiresAt > now + 60 * 1000) return tokenCache.value;
  try {
    const url =
      'https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential' +
      `&appid=${encodeURIComponent(appId)}&secret=${encodeURIComponent(appSecret)}`;
    const response = await fetch(url);
    const data = await response.json();
    if (!data.access_token) {
      console.warn('[whisper] getAccessToken failed', data.errcode, data.errmsg);
      return '';
    }
    tokenCache = {
      value: data.access_token,
      expiresAt: Date.now() + (Number(data.expires_in) || 7200) * 1000
    };
    return tokenCache.value;
  } catch (err) {
    console.warn('[whisper] getAccessToken error', err && (err.message || err));
    return '';
  }
}

async function checkContent(openid, content) {
  if (!process.env.WX_APPSECRET) {
    console.warn('[whisper] WX_APPSECRET not configured, skip msgSecCheck');
    return !SECURITY_FAIL_CLOSED;
  }
  const token = await getAccessToken();
  if (!token) return !SECURITY_FAIL_CLOSED;
  try {
    const response = await fetch(
      `https://api.weixin.qq.com/wxa/msg_sec_check?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, version: 2, scene: 2, openid })
      }
    );
    const data = await response.json();
    if (data.errcode !== 0) {
      console.warn('[whisper] msgSecCheck api error', data.errcode, data.errmsg);
      return !SECURITY_FAIL_CLOSED;
    }
    const suggest = data.result && data.result.suggest;
    if (suggest && suggest !== 'pass') return false;
    return true;
  } catch (err) {
    console.warn('[whisper] msgSecCheck skipped:', err && (err.message || err));
    return !SECURITY_FAIL_CLOSED;
  }
}

async function getLetterDoc(openid, room, id) {
  const letterId = String(id || '').trim();
  if (!letterId) throw userError('LETTER_NOT_FOUND', '这封悄悄话好像不在这里啦');
  let letter = null;
  try {
    const res = await db.collection(WHISPERS).where({ _id: letterId }).limit(1).get();
    letter = ((res && res.data) || [])[0] || null;
  } catch (err) {
    if (/DOCUMENT_NOT_FOUND|not found|does not exist|not exist|不存在/i.test(errorText(err))) {
      throw userError('LETTER_NOT_FOUND', '这封悄悄话好像不在这里啦');
    }
    throw err;
  }
  if (!letter) throw userError('LETTER_NOT_FOUND', '这封悄悄话好像不在这里啦');
  if (letter.recipientOpenid !== openid || letter.roomId !== room._id) {
    throw userError('LETTER_FORBIDDEN', '这封悄悄话只属于收信人哦');
  }
  return letter;
}

async function sendWhisper(openid, event) {
  const room = await requireActiveRoom(openid);
  const recipientOpenid = partnerOf(room, openid);
  if (!recipientOpenid) {
    throw userError('NO_PARTNER', '小窝里还没有另一位主人哦');
  }

  const content = String(event.content === undefined || event.content === null ? '' : event.content).trim();
  const length = Array.from(content).length;
  if (!length) throw userError('EMPTY_CONTENT', '还没有写下想说的话呢');
  if (length > MAX_CONTENT) throw userError('CONTENT_TOO_LONG', `悄悄话最多写 ${MAX_CONTENT} 个字哦`);

  const allowed = await checkContent(openid, content);
  if (!allowed) {
    throw userError('CONTENT_RISKY', '这句话里好像有一点不合适的内容，换一种温柔的说法试试吧');
  }

  const mood = cleanMood(event.mood);
  const theme = cleanTheme(event.theme);
  const now = Date.now();
  const addRes = await db.collection(WHISPERS).add({
    roomId: room._id,
    senderOpenid: openid,
    recipientOpenid,
    content,
    mood,
    theme,
    createdAt: now,
    readAt: null,
    hearted: false,
    heartedAt: null
  });
  const id = addRes.id || addRes._id || (addRes.ids && addRes.ids[0]) || '';

  // 只把送达状态返回给发件人，不回传正文。
  return {
    id,
    mood,
    theme,
    createdAt: now,
    readAt: null,
    hearted: false
  };
}

async function getInbox(openid, event) {
  const room = await requireActiveRoom(openid);
  const tab = event.tab === 'sent' ? 'sent' : 'received';
  const filter = FILTERS.indexOf(event.filter) >= 0 ? event.filter : 'all';
  const pageSize = Math.min(50, Math.max(1, Number(event.pageSize) || 20));
  const page = Math.max(1, Number(event.page) || 1);
  const skip = (page - 1) * pageSize;
  const col = db.collection(WHISPERS);

  const unreadRes = await col
    .where({ roomId: room._id, recipientOpenid: openid, readAt: null })
    .count();
  const unreadCount = unreadRes.total || 0;

  if (tab === 'sent') {
    const res = await col
      .where({ roomId: room._id, senderOpenid: openid })
      .orderBy('createdAt', 'desc')
      .skip(skip)
      .limit(pageSize + 1)
      .get();
    const docs = (res && res.data) || [];
    const hasMore = docs.length > pageSize;
    const items = docs.slice(0, pageSize).map((doc) => ({
      id: doc._id,
      mood: doc.mood,
      theme: doc.theme,
      createdAt: doc.createdAt,
      readAt: doc.readAt || null,
      hearted: !!doc.hearted
    }));
    return { items, hasMore, unreadCount, page, pageSize };
  }

  const query = { roomId: room._id, recipientOpenid: openid };
  if (filter === 'unread') query.readAt = null;
  if (filter === 'hearted') query.hearted = true;

  const res = await col
    .where(query)
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize + 1)
    .get();
  const docs = (res && res.data) || [];
  const hasMore = docs.length > pageSize;
  const items = docs.slice(0, pageSize).map((doc) => ({
    id: doc._id,
    content: doc.content,
    mood: doc.mood,
    theme: doc.theme,
    createdAt: doc.createdAt,
    readAt: doc.readAt || null,
    hearted: !!doc.hearted
  }));
  return { items, hasMore, unreadCount, page, pageSize };
}

async function getLetter(openid, event) {
  const room = await requireActiveRoom(openid);
  const letter = await getLetterDoc(openid, room, event.id);
  return {
    letter: {
      id: letter._id,
      content: letter.content,
      mood: letter.mood,
      theme: letter.theme,
      createdAt: letter.createdAt,
      readAt: letter.readAt || null,
      hearted: !!letter.hearted
    },
    wasUnread: !letter.readAt
  };
}

async function markRead(openid, event) {
  const room = await requireActiveRoom(openid);
  const letter = await getLetterDoc(openid, room, event.id);
  let readAt = letter.readAt || null;
  if (!readAt) {
    readAt = Date.now();
    await db.collection(WHISPERS).doc(letter._id).update({ readAt });
  }
  return { readAt };
}

async function toggleHeart(openid, event) {
  const room = await requireActiveRoom(openid);
  const letter = await getLetterDoc(openid, room, event.id);
  const hearted = !letter.hearted;
  const now = Date.now();
  const data = {
    hearted,
    heartedAt: hearted ? now : null
  };
  if (!letter.readAt) data.readAt = now;
  await db.collection(WHISPERS).doc(letter._id).update(data);
  return {
    hearted,
    readAt: data.readAt || letter.readAt || null
  };
}

const handlers = {
  send: sendWhisper,
  inbox: getInbox,
  get: getLetter,
  markRead,
  toggleHeart
};

exports.main = async (event) => {
  const evt = event || {};
  const openid = getOpenId(evt);
  const action = evt.action;

  if (!openid) {
    return fail('NO_OPENID', '没有识别到你的微信身份，请重新进入小程序试试');
  }

  const handler = handlers[action];
  if (!handler) {
    return fail('UNKNOWN_ACTION', '这个操作小窝还不认识哦');
  }

  try {
    await ensureWhispersCollection();
    const data = await handler(openid, evt);
    return ok(data);
  } catch (err) {
    if (err && err.userFacing) {
      return fail(err.code || 'WHISPER_ERROR', err.message);
    }
    console.error(`[whisper:${action}]`, err);
    return fail('SERVER_ERROR', '小喇叭开小差了，请稍后再试');
  }
};

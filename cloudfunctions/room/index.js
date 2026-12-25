/**
 * 耳语小窝 · room 云函数（CloudBase 云函数 V2）
 * 运行时：Node.js 24；依赖：@cloudbase/node-sdk 4.2.3
 * 数据库：CloudBase 文档型数据库接口（database_v2 / PG Document）
 */
const tcb = require('@cloudbase/node-sdk');

const app = tcb.init({ env: tcb.SYMBOL_CURRENT_ENV });
const db = app.database();
const _ = db.command;

const USERS = 'users';
const ROOMS = 'rooms';
const WHISPERS = 'whispers';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const AVATAR_KEYS = ['bear', 'bunny', 'cat', 'chick', 'fox', 'frog'];
const RELATION_KEYS = ['couple', 'married', 'friends'];
const DAY = 24 * 60 * 60 * 1000;
const CST_OFFSET = 8 * 60 * 60 * 1000;
// 与 miniprogram/config.js 的 reminder.backlogHours、cloudfunctions/reminder/config.js 保持一致。
const BACKLOG_HOURS = 24;
const BACKLOG_MS = BACKLOG_HOURS * 60 * 60 * 1000;
const COLLECTIONS = [USERS, ROOMS, WHISPERS];

let collectionsReady = false;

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

function isAlreadyExistsError(err) {
  return /exist|already|duplicate|已存在|已经存在/i.test(errorText(err));
}

function isNotFoundError(err) {
  return /DOCUMENT_NOT_FOUND|not found|does not exist|not exist|不存在/i.test(errorText(err));
}

async function ensureCollections() {
  if (collectionsReady) return;
  for (const name of COLLECTIONS) {
    try {
      const res = await db.createCollection(name);
      if (res && res.code && !isAlreadyExistsError(res)) {
        console.warn('[room] createCollection returned warning', name, res.code, res.message || '');
      }
    } catch (err) {
      if (!isAlreadyExistsError(err)) {
        console.warn('[room] createCollection skipped', name, errorText(err));
      }
    }
  }
  collectionsReady = true;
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

function normalizeCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function cleanNickname(value) {
  const name = String(value === undefined || value === null ? '' : value).trim();
  const length = Array.from(name).length;
  if (!length) throw userError('NICKNAME_REQUIRED', '先告诉我你的昵称吧');
  if (length > 12) throw userError('NICKNAME_TOO_LONG', '昵称最多 12 个字哦');
  return name;
}

function cleanAvatar(value) {
  return AVATAR_KEYS.indexOf(value) >= 0 ? value : 'bear';
}

function cleanRelation(value) {
  return RELATION_KEYS.indexOf(value) >= 0 ? value : 'couple';
}

function publicProfile(profile) {
  if (!profile) return null;
  return { nickname: profile.nickname, avatarKey: profile.avatarKey };
}

function publicRoom(room) {
  if (!room) return null;
  return {
    id: room._id,
    inviteCode: room.inviteCode,
    relationType: room.relationType || 'couple',
    status: room.status,
    createdAt: room.createdAt || 0,
    activatedAt: room.activatedAt || null
  };
}

function emptyStats() {
  return { days: 0, received: 0, unread: 0, backlogUnread: 0, hearted: 0, sent: 0 };
}

function countDays(startTimestamp, now) {
  if (!startTimestamp) return 1;
  const startDay = Math.floor((startTimestamp + CST_OFFSET) / DAY);
  const today = Math.floor((now + CST_OFFSET) / DAY);
  return Math.max(1, today - startDay + 1);
}

function randomCode() {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

async function getProfile(openid) {
  if (!openid) return null;
  try {
    const res = await db.collection(USERS).where({ _id: openid }).limit(1).get();
    const doc = ((res && res.data) || [])[0];
    return doc ? publicProfile(doc) : null;
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

async function upsertProfile(openid, profile) {
  let existing = null;
  try {
    const existingRes = await db.collection(USERS).where({ _id: openid }).limit(1).get();
    existing = ((existingRes && existingRes.data) || [])[0] || null;
  } catch (err) {
    if (!isNotFoundError(err)) throw err;
  }
  const now = Date.now();
  if (existing) {
    // 只更新名片字段，保留 lastReminderAt / reminderDayKey 等提醒状态。
    await db.collection(USERS).doc(openid).update({
      nickname: profile.nickname,
      avatarKey: profile.avatarKey,
      updatedAt: now
    });
  } else {
    await db.collection(USERS).doc(openid).set({
      nickname: profile.nickname,
      avatarKey: profile.avatarKey,
      reminderDayKey: '',
      createdAt: now,
      updatedAt: now
    });
  }
  return publicProfile(profile);
}

async function findRoomForOpenid(openid) {
  const col = db.collection(ROOMS);
  const asCreator = await col.where({ memberA: openid }).limit(10).get();
  const foundA = ((asCreator && asCreator.data) || []).find(
    (room) => room.status === 'waiting' || room.status === 'active'
  );
  if (foundA) return foundA;

  const asPartner = await col.where({ memberB: openid }).limit(10).get();
  const foundB = ((asPartner && asPartner.data) || []).find(
    (room) => room.status === 'waiting' || room.status === 'active'
  );
  return foundB || null;
}

async function findRoomByCode(code) {
  const res = await db.collection(ROOMS).where({ inviteCode: code }).limit(1).get();
  return ((res && res.data) || [])[0] || null;
}

async function createUniqueCode() {
  for (let i = 0; i < 8; i += 1) {
    const code = randomCode();
    const existing = await db.collection(ROOMS).where({ inviteCode: code }).limit(1).get();
    if (!((existing && existing.data) || []).length) return code;
  }
  throw userError('CODE_GENERATE_FAILED', '邀请码暂时没有生成成功，请再试一次');
}

async function bootstrap(openid) {
  const user = await getProfile(openid);
  const room = await findRoomForOpenid(openid);
  if (!room) {
    return { user, room: null, partner: null, stats: emptyStats() };
  }

  const partnerOpenid = room.memberA === openid ? room.memberB : room.memberA;
  const partner = partnerOpenid ? await getProfile(partnerOpenid) : null;
  const roomPublic = publicRoom(room);

  if (room.status !== 'active' || !partnerOpenid) {
    return { user, room: roomPublic, partner: null, stats: emptyStats() };
  }

  const now = Date.now();
  const col = db.collection(WHISPERS);
  const [received, unread, backlog, hearted, sent] = await Promise.all([
    col.where({ roomId: room._id, recipientOpenid: openid }).count(),
    col.where({ roomId: room._id, recipientOpenid: openid, readAt: null }).count(),
    col
      .where({
        roomId: room._id,
        recipientOpenid: openid,
        readAt: null,
        createdAt: _.lte(now - BACKLOG_MS)
      })
      .count(),
    col.where({ roomId: room._id, recipientOpenid: openid, hearted: true }).count(),
    col.where({ roomId: room._id, senderOpenid: openid }).count()
  ]);

  return {
    user,
    room: roomPublic,
    partner: partner || { nickname: 'TA', avatarKey: 'bear' },
    stats: {
      days: countDays(room.activatedAt || room.createdAt, now),
      received: received.total || 0,
      unread: unread.total || 0,
      backlogUnread: backlog.total || 0,
      hearted: hearted.total || 0,
      sent: sent.total || 0
    }
  };
}

async function updateProfile(openid, event) {
  const profile = {
    nickname: cleanNickname(event.nickname),
    avatarKey: cleanAvatar(event.avatarKey)
  };
  const user = await upsertProfile(openid, profile);
  return { user };
}

async function createRoom(openid, event) {
  const profile = {
    nickname: cleanNickname(event.nickname),
    avatarKey: cleanAvatar(event.avatarKey)
  };
  const relationType = cleanRelation(event.relationType);

  const existing = await findRoomForOpenid(openid);
  if (existing) {
    throw userError('ROOM_EXISTS', '你已经有一个小窝啦，先回去看看吧');
  }

  const user = await upsertProfile(openid, profile);
  const inviteCode = await createUniqueCode();
  const now = Date.now();
  const addRes = await db.collection(ROOMS).add({
    inviteCode,
    relationType,
    status: 'waiting',
    createdBy: openid,
    memberA: openid,
    memberB: '',
    createdAt: now,
    activatedAt: null
  });
  const roomId = addRes.id || addRes._id || (addRes.ids && addRes.ids[0]) || '';

  return {
    user,
    room: {
      id: roomId,
      inviteCode,
      relationType,
      status: 'waiting',
      createdAt: now,
      activatedAt: null
    }
  };
}

async function lookupInvite(openid, event) {
  const code = normalizeCode(event.inviteCode);
  if (code.length !== 6) {
    return { valid: false, message: '邀请码是 6 位字母或数字哦' };
  }
  const room = await findRoomByCode(code);
  if (!room) {
    return { valid: false, message: '这个邀请码不存在，或者小窝已经被解散啦' };
  }
  if (room.memberA === openid) {
    return { valid: false, message: '这是你自己的小窝，把邀请码发给 TA 吧' };
  }
  if (room.status !== 'waiting' || room.memberB) {
    return { valid: false, message: '这个小窝已经住满啦，或者已经不能再加入了' };
  }
  const creator = (await getProfile(room.memberA)) || {
    nickname: 'TA',
    avatarKey: 'bear'
  };
  return {
    valid: true,
    inviteCode: room.inviteCode,
    relationType: room.relationType || 'couple',
    creator
  };
}

async function joinRoom(openid, event) {
  const profile = {
    nickname: cleanNickname(event.nickname),
    avatarKey: cleanAvatar(event.avatarKey)
  };
  const code = normalizeCode(event.inviteCode);
  if (code.length !== 6) {
    throw userError('INVALID_CODE', '邀请码是 6 位字母或数字哦');
  }

  const existing = await findRoomForOpenid(openid);
  if (existing) {
    if (existing.status === 'waiting' && existing.inviteCode === code) {
      throw userError('OWN_ROOM', '这是你自己的小窝，把邀请码发给 TA 吧');
    }
    throw userError('ALREADY_IN_ROOM', '你已经在一个小窝里啦');
  }

  const room = await findRoomByCode(code);
  if (!room) {
    throw userError('INVITE_NOT_FOUND', '这个邀请码不存在，或者小窝已经被解散啦');
  }
  if (room.memberA === openid) {
    throw userError('OWN_ROOM', '这是你自己的小窝，把邀请码发给 TA 吧');
  }
  if (room.status !== 'waiting' || room.memberB) {
    throw userError('ROOM_FULL', '手慢啦，这个小窝刚刚已经住满啦');
  }

  const user = await upsertProfile(openid, profile);
  const now = Date.now();
  const updateRes = await db
    .collection(ROOMS)
    .where({ _id: room._id, status: 'waiting', memberB: '' })
    .update({
      memberB: openid,
      status: 'active',
      activatedAt: now
    });

  const updatedCount =
    updateRes && updateRes.updated !== undefined
      ? updateRes.updated
      : updateRes && updateRes.stats
        ? updateRes.stats.updated
        : 0;
  if (!updatedCount) {
    throw userError('ROOM_FULL', '手慢啦，这个小窝刚刚已经住满啦');
  }

  return {
    user,
    room: {
      id: room._id,
      inviteCode: room.inviteCode,
      relationType: room.relationType || 'couple',
      status: 'active',
      createdAt: room.createdAt || now,
      activatedAt: now
    }
  };
}

async function dissolveRoom(openid) {
  const room = await findRoomForOpenid(openid);
  if (!room) return { dissolved: true };

  await db.collection(WHISPERS).where({ roomId: room._id }).remove();
  await db.collection(ROOMS).doc(room._id).remove();
  return { dissolved: true };
}

const handlers = {
  bootstrap: (openid) => bootstrap(openid),
  updateProfile,
  createRoom,
  lookupInvite,
  joinRoom,
  dissolveRoom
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
    await ensureCollections();
    const data = await handler(openid, evt);
    return ok(data);
  } catch (err) {
    if (err && err.userFacing) {
      return fail(err.code || 'ROOM_ERROR', err.message);
    }
    console.error(`[room:${action}]`, err);
    return fail('SERVER_ERROR', '小窝开小差了，请稍后再试');
  }
};

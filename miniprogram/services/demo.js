const STORAGE_KEY = 'whisper_nest_demo_v1';
const VERSION = 1;
const MAX_CONTENT = 500;
const PAGE_SIZE = 20;
const reminder = require('../utils/reminder');

const AVATAR_KEYS = ['bear', 'bunny', 'cat', 'chick', 'fox', 'frog'];
const MOOD_KEYS = ['sweet', 'love', 'warm', 'miss', 'sunny', 'night', 'cheer'];
const THEME_KEYS = ['peach', 'berry', 'butter', 'mint', 'sky', 'lilac'];
const RELATION_KEYS = ['couple', 'married', 'friends'];
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

let memoryState = null;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function randomCode() {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function normalizeCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function seedState(now) {
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  return {
    version: VERSION,
    user: { nickname: '小满', avatarKey: 'bunny' },
    room: {
      id: 'demo-room-warm',
      inviteCode: 'LOVE88',
      relationType: 'couple',
      status: 'active',
      createdAt: now - 87 * day,
      activatedAt: now - 86 * day
    },
    partner: { nickname: '阿栗', avatarKey: 'bear' },
    whispers: [
      {
        id: 'demo-letter-1',
        content:
          '刚刚路过那家面包店，闻到栗子奶油的味道，一下子就想起你啦。\n\n晚上早点回来好不好？我给你留了最软的那一块，还有一肚子的碎碎念。',
        mood: 'miss',
        theme: 'peach',
        createdAt: now - 26 * 60 * 1000,
        readAt: null,
        hearted: false
      },
      {
        id: 'demo-letter-2',
        content:
          '不许偷偷把委屈藏起来哦。\n\n你可以慢一点，可以偶尔不开心，但我希望你知道，我一直都站在你这边。累了就靠过来，我的肩膀今天也为你留着。',
        mood: 'warm',
        theme: 'butter',
        createdAt: now - day - 2 * hour,
        readAt: null,
        hearted: false
      },
      {
        id: 'demo-letter-3',
        content:
          '今天风很好，云也很软。\n\n突然很想和你去江边散步，什么都不做，就慢慢走。走到路灯亮起来，再一起回家。',
        mood: 'sunny',
        theme: 'mint',
        createdAt: now - 4 * day,
        readAt: now - 4 * day + hour,
        hearted: true
      },
      {
        id: 'demo-letter-4',
        content:
          '谢谢你记得我随口说过的小事。\n\n原来被认真放在心上的感觉，是这么踏实又甜甜的。以后你的小事，我也都要记得。',
        mood: 'sweet',
        theme: 'berry',
        createdAt: now - 9 * day,
        readAt: now - 9 * day + 2 * hour,
        hearted: false
      }
    ],
    sent: [
      {
        id: 'demo-sent-1',
        mood: 'love',
        theme: 'peach',
        createdAt: now - 2 * day,
        readAt: now - day,
        hearted: true
      },
      {
        id: 'demo-sent-2',
        mood: 'cheer',
        theme: 'sky',
        createdAt: now - 7 * hour,
        readAt: null,
        hearted: false
      }
    ]
  };
}

function emptyState() {
  return {
    version: VERSION,
    user: null,
    room: null,
    partner: null,
    whispers: [],
    sent: []
  };
}

function persist() {
  try {
    wx.setStorageSync(STORAGE_KEY, memoryState);
  } catch (err) {
    // 存储不可用时仍然保留本次会话内的内存状态。
  }
}

function loadState() {
  if (memoryState) return memoryState;
  try {
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (raw && raw.version === VERSION) {
      memoryState = raw;
      return memoryState;
    }
  } catch (err) {
    // ignore and reseed
  }
  memoryState = seedState(Date.now());
  persist();
  return memoryState;
}

function init() {
  loadState();
}

function normalizeProfile(nickname, avatarKey) {
  const name = String(nickname || '').trim();
  const chars = Array.from(name);
  if (!chars.length) throw new Error('先告诉我你的昵称吧');
  if (chars.length > 12) throw new Error('昵称最多 12 个字哦');
  return {
    nickname: name,
    avatarKey: AVATAR_KEYS.indexOf(avatarKey) >= 0 ? avatarKey : 'bear'
  };
}

function publicProfile(profile) {
  if (!profile) return null;
  return { nickname: profile.nickname, avatarKey: profile.avatarKey };
}

function publicRoom(room) {
  if (!room) return null;
  return {
    id: room.id,
    inviteCode: room.inviteCode,
    relationType: room.relationType,
    status: room.status,
    createdAt: room.createdAt,
    activatedAt: room.activatedAt || null
  };
}

function countDays(startTimestamp, now) {
  if (!startTimestamp) return 1;
  const start = new Date(startTimestamp);
  start.setHours(0, 0, 0, 0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Math.max(1, Math.floor((today.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1);
}

function emptyStats() {
  return { days: 0, received: 0, unread: 0, backlogUnread: 0, hearted: 0, sent: 0 };
}

function buildBootstrap() {
  const state = loadState();
  const active = !!(state.room && state.room.status === 'active');
  const whispers = Array.isArray(state.whispers) ? state.whispers : [];
  const sent = Array.isArray(state.sent) ? state.sent : [];
  const now = Date.now();
  const backlogCutoff = now - reminder.getBacklogHours() * 60 * 60 * 1000;
  return {
    user: publicProfile(state.user),
    room: publicRoom(state.room),
    partner: active ? publicProfile(state.partner) : null,
    stats: active
      ? {
          days: countDays(state.room.activatedAt, now),
          received: whispers.length,
          unread: whispers.filter((item) => !item.readAt).length,
          backlogUnread: whispers.filter((item) => !item.readAt && item.createdAt <= backlogCutoff).length,
          hearted: whispers.filter((item) => item.hearted).length,
          sent: sent.length
        }
      : emptyStats()
  };
}

function welcomeLetter(item) {
  return {
    id: `demo-letter-${Date.now()}`,
    content:
      `嗨，${item.nickname}，我搬进来啦～\n\n` +
      '以后这里就是只属于我们两个人的小天地了。想说什么都可以慢慢写，我会认真读的。',
    mood: 'sweet',
    theme: 'peach',
    createdAt: Date.now(),
    readAt: null,
    hearted: false
  };
}

async function getBootstrap() {
  return buildBootstrap();
}

async function updateProfile(payload) {
  const state = loadState();
  const profile = normalizeProfile(payload && payload.nickname, payload && payload.avatarKey);
  state.user = profile;
  persist();
  return { user: publicProfile(profile) };
}

async function createRoom(payload) {
  const state = loadState();
  const profile = normalizeProfile(payload && payload.nickname, payload && payload.avatarKey);
  if (state.room) throw new Error('你已经有一个小窝啦，先回去看看吧');
  const relationType =
    RELATION_KEYS.indexOf(payload && payload.relationType) >= 0 ? payload.relationType : 'couple';
  state.user = profile;
  state.room = {
    id: `demo-room-${Date.now()}`,
    inviteCode: randomCode(),
    relationType,
    status: 'waiting',
    createdAt: Date.now(),
    activatedAt: null
  };
  state.partner = null;
  state.whispers = [];
  state.sent = [];
  persist();
  return { room: publicRoom(state.room), user: publicProfile(profile) };
}

async function lookupInvite(inviteCode) {
  const state = loadState();
  const code = normalizeCode(inviteCode);
  if (code.length !== 6) {
    return { valid: false, message: '邀请码是 6 位字母或数字哦' };
  }
  if (state.room && state.room.inviteCode === code) {
    return { valid: false, message: '这是你自己的小窝，把邀请码发给 TA 吧' };
  }
  return {
    valid: true,
    inviteCode: code,
    relationType: 'couple',
    creator: { nickname: '阿栗', avatarKey: 'bear' }
  };
}

async function joinRoom(payload) {
  const state = loadState();
  const profile = normalizeProfile(payload && payload.nickname, payload && payload.avatarKey);
  const code = normalizeCode(payload && payload.inviteCode);
  if (code.length !== 6) throw new Error('邀请码是 6 位字母或数字哦');
  if (state.room) {
    if (state.room.status === 'waiting' && state.room.inviteCode === code) {
      throw new Error('这是你自己的小窝，把邀请码发给 TA 吧');
    }
    throw new Error('你已经在一个小窝里啦');
  }
  const now = Date.now();
  state.user = profile;
  state.room = {
    id: `demo-room-${now}`,
    inviteCode: code,
    relationType: 'couple',
    status: 'active',
    createdAt: now,
    activatedAt: now
  };
  state.partner = { nickname: '阿栗', avatarKey: 'bear' };
  state.sent = [];
  state.whispers = [welcomeLetter(profile)];
  persist();
  return { room: publicRoom(state.room), user: publicProfile(profile) };
}

async function simulatePartnerJoin() {
  const state = loadState();
  if (!state.room || state.room.status !== 'waiting') {
    throw new Error('现在没有等待加入的小窝哦');
  }
  state.room.status = 'active';
  state.room.activatedAt = Date.now();
  state.partner = { nickname: '阿栗', avatarKey: 'bear' };
  state.whispers = [welcomeLetter(state.user || { nickname: '你' })];
  state.sent = [];
  persist();
  return buildBootstrap();
}

async function dissolveRoom() {
  const state = loadState();
  state.room = null;
  state.partner = null;
  state.whispers = [];
  state.sent = [];
  persist();
  return { dissolved: true };
}

async function resetDemo() {
  memoryState = emptyState();
  persist();
  return buildBootstrap();
}

async function restoreDemo() {
  memoryState = seedState(Date.now());
  persist();
  return buildBootstrap();
}

async function sendWhisper(payload) {
  const state = loadState();
  if (!state.room || state.room.status !== 'active') {
    throw new Error('等小窝配对成功后，再写悄悄话吧');
  }
  const content = String((payload && payload.content) || '').trim();
  const chars = Array.from(content);
  if (!chars.length) throw new Error('还没有写下想说的话呢');
  if (chars.length > MAX_CONTENT) throw new Error(`悄悄话最多写 ${MAX_CONTENT} 个字哦`);
  const mood = MOOD_KEYS.indexOf(payload && payload.mood) >= 0 ? payload.mood : 'sweet';
  const theme = THEME_KEYS.indexOf(payload && payload.theme) >= 0 ? payload.theme : 'peach';
  const meta = {
    id: `demo-sent-${Date.now()}`,
    mood,
    theme,
    createdAt: Date.now(),
    readAt: null,
    hearted: false
  };
  // 预览模式同样只保存寄出状态，不在发件人一侧保留正文副本。
  state.sent.unshift(meta);
  persist();
  return clone(meta);
}

async function getInbox(params) {
  const options = params || {};
  const state = loadState();
  const tab = options.tab === 'sent' ? 'sent' : 'received';
  const filter = ['all', 'unread', 'hearted'].indexOf(options.filter) >= 0 ? options.filter : 'all';
  const pageSize = Math.min(50, Math.max(1, Number(options.pageSize) || PAGE_SIZE));
  const page = Math.max(1, Number(options.page) || 1);
  const whispers = Array.isArray(state.whispers) ? state.whispers.slice() : [];
  const unreadCount = whispers.filter((item) => !item.readAt).length;

  if (tab === 'sent') {
    const sent = (Array.isArray(state.sent) ? state.sent.slice() : []).sort(
      (a, b) => b.createdAt - a.createdAt
    );
    const start = (page - 1) * pageSize;
    const slice = sent.slice(start, start + pageSize);
    return {
      items: slice.map((item) => ({
        id: item.id,
        mood: item.mood,
        theme: item.theme,
        createdAt: item.createdAt,
        readAt: item.readAt || null,
        hearted: !!item.hearted
      })),
      hasMore: start + pageSize < sent.length,
      unreadCount,
      page,
      pageSize,
      total: sent.length
    };
  }

  let list = whispers.sort((a, b) => b.createdAt - a.createdAt);
  if (filter === 'unread') list = list.filter((item) => !item.readAt);
  if (filter === 'hearted') list = list.filter((item) => item.hearted);
  const start = (page - 1) * pageSize;
  const slice = list.slice(start, start + pageSize);
  return {
    items: slice.map((item) => ({
      id: item.id,
      content: item.content,
      mood: item.mood,
      theme: item.theme,
      createdAt: item.createdAt,
      readAt: item.readAt || null,
      hearted: !!item.hearted
    })),
    hasMore: start + pageSize < list.length,
    unreadCount,
    page,
    pageSize,
    total: list.length
  };
}

async function getLetter(id) {
  const state = loadState();
  const letter = (state.whispers || []).find((item) => item.id === id);
  if (!letter) throw new Error('这封悄悄话好像不在这里啦');
  return {
    letter: {
      id: letter.id,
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

async function markRead(id) {
  const state = loadState();
  const letter = (state.whispers || []).find((item) => item.id === id);
  if (!letter) throw new Error('这封悄悄话好像不在这里啦');
  if (!letter.readAt) {
    letter.readAt = Date.now();
    persist();
  }
  return { readAt: letter.readAt };
}

async function toggleHeart(id) {
  const state = loadState();
  const letter = (state.whispers || []).find((item) => item.id === id);
  if (!letter) throw new Error('这封悄悄话好像不在这里啦');
  letter.hearted = !letter.hearted;
  if (!letter.readAt) letter.readAt = Date.now();
  persist();
  return { hearted: letter.hearted, readAt: letter.readAt };
}

module.exports = {
  init,
  getBootstrap,
  updateProfile,
  createRoom,
  joinRoom,
  lookupInvite,
  simulatePartnerJoin,
  dissolveRoom,
  resetDemo,
  restoreDemo,
  sendWhisper,
  getInbox,
  getLetter,
  markRead,
  toggleHeart
};

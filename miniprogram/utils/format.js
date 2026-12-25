const presets = require('../data/presets');
const reminder = require('./reminder');

const DAY = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function pad2(value) {
  return value < 10 ? `0${value}` : `${value}`;
}

function startOfDay(timestamp) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function greeting(timestamp) {
  const hour = new Date(timestamp).getHours();
  if (hour < 5) return '夜深啦';
  if (hour < 9) return '早上好';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  if (hour < 23) return '晚上好';
  return '夜深啦';
}

function headerDate(timestamp) {
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}月${date.getDate()}日 · ${WEEKDAYS[date.getDay()]}`;
}

function letterDate(timestamp) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())} · ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function calendarDate(timestamp) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`;
}

function relativeTime(timestamp, now) {
  if (!timestamp) return '';
  const current = typeof now === 'number' ? now : Date.now();
  const diff = Math.max(0, current - timestamp);
  const minute = 60 * 1000;
  const hour = 60 * minute;

  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;

  const startToday = startOfDay(current);
  const startTarget = startOfDay(timestamp);
  const dayGap = Math.round((startToday - startTarget) / DAY);
  const date = new Date(timestamp);

  if (dayGap === 0) return `${Math.floor(diff / hour)} 小时前`;
  if (dayGap === 1) return `昨天 ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  if (dayGap > 1 && dayGap < 7) return `${dayGap} 天前`;
  if (date.getFullYear() === new Date(current).getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function excerpt(text, maxLength) {
  const limit = typeof maxLength === 'number' ? maxLength : 64;
  const flat = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
  const chars = Array.from(flat);
  return chars.length > limit ? `${chars.slice(0, limit).join('')}…` : flat;
}

function calcDays(startTimestamp, now) {
  if (!startTimestamp) return 1;
  const current = typeof now === 'number' ? now : Date.now();
  const gap = Math.floor((startOfDay(current) - startOfDay(startTimestamp)) / DAY);
  return Math.max(1, gap + 1);
}

function relationDayText(relationKey, days) {
  const relation = presets.getRelation(relationKey);
  return `${relation.dayPrefix}第 ${Math.max(1, days || 1)} 天`;
}

function profileImage(profile) {
  const avatar = presets.getAvatar(profile && profile.avatarKey);
  return avatar.image;
}

function decorateReceivedLetter(item, options) {
  const opts = options || {};
  const now = typeof opts.now === 'number' ? opts.now : Date.now();
  const isUnread = !item.readAt;
  const mood = presets.getMood(item.mood);
  const mysteryText = opts.mysteryText || '这封信还封着，拆开才知道 TA 写了什么…';
  const backlogMs = reminder.getBacklogHours() * 60 * 60 * 1000;
  const isBacklog = isUnread && item.createdAt <= now - backlogMs;
  return {
    id: item.id,
    mood: item.mood,
    theme: item.theme,
    createdAt: item.createdAt,
    readAt: item.readAt || null,
    hearted: !!item.hearted,
    isUnread,
    isBacklog,
    isHearted: !!item.hearted,
    moodName: mood.name,
    moodImage: mood.image,
    timeText: relativeTime(item.createdAt, now),
    excerpt: isUnread ? mysteryText : excerpt(item.content, opts.maxLength)
  };
}

function decorateSentLetter(item, options) {
  const opts = options || {};
  const isRead = !!item.readAt;
  const mood = presets.getMood(item.mood);
  let statusText = '已送达 · 等 TA 拆阅';
  let statusClass = 'waiting';
  let statusIcon = '/assets/icons/lock.png';
  if (isRead && item.hearted) {
    statusText = 'TA 已拆阅，还悄悄珍藏了它';
    statusClass = 'loved';
    statusIcon = '/assets/icons/heart-fill.png';
  } else if (isRead) {
    statusText = 'TA 已经拆阅啦';
    statusClass = 'read';
    statusIcon = '/assets/icons/heart-line.png';
  }
  return {
    id: item.id,
    mood: item.mood,
    theme: item.theme,
    createdAt: item.createdAt,
    readAt: item.readAt || null,
    hearted: !!item.hearted,
    moodName: mood.name,
    moodImage: mood.image,
    timeText: relativeTime(item.createdAt, opts.now),
    statusText,
    statusClass,
    statusIcon
  };
}

function themePageStyle(themeKey) {
  const theme = presets.getTheme(themeKey);
  return `background-color: #FFF8F1; background-image: linear-gradient(180deg, ${theme.soft} 0%, #FFF8F1 340rpx, #FFF8F1 100%);`;
}

module.exports = {
  DAY,
  pad2,
  startOfDay,
  greeting,
  headerDate,
  letterDate,
  calendarDate,
  relativeTime,
  excerpt,
  calcDays,
  relationDayText,
  profileImage,
  decorateReceivedLetter,
  decorateSentLetter,
  themePageStyle
};

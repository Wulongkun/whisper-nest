const AVATARS = [
  { key: 'bear', name: '栗子熊', image: '/assets/avatars/avatar-bear.png' },
  { key: 'bunny', name: '奶糖兔', image: '/assets/avatars/avatar-bunny.png' },
  { key: 'cat', name: '布丁猫', image: '/assets/avatars/avatar-cat.png' },
  { key: 'chick', name: '蛋黄鸡', image: '/assets/avatars/avatar-chick.png' },
  { key: 'fox', name: '晚霞狐', image: '/assets/avatars/avatar-fox.png' },
  { key: 'frog', name: '薄荷蛙', image: '/assets/avatars/avatar-frog.png' }
];

const MOODS = [
  { key: 'sweet', name: '甜甜的', image: '/assets/moods/mood-sweet.png', tint: '#FFE9EC', accent: '#D86577' },
  { key: 'love', name: '心动', image: '/assets/moods/mood-love.png', tint: '#FFE7E3', accent: '#E06572' },
  { key: 'warm', name: '暖暖的', image: '/assets/moods/mood-warm.png', tint: '#FFF0D5', accent: '#B77A40' },
  { key: 'miss', name: '想你啦', image: '/assets/moods/mood-miss.png', tint: '#E7EEFF', accent: '#5E79B0' },
  { key: 'sunny', name: '晴朗', image: '/assets/moods/mood-sunny.png', tint: '#FFF4C9', accent: '#B5872D' },
  { key: 'night', name: '晚安', image: '/assets/moods/mood-night.png', tint: '#ECE6FF', accent: '#7465B8' },
  { key: 'cheer', name: '加油呀', image: '/assets/moods/mood-cheer.png', tint: '#E1F5EA', accent: '#438C6C' }
];

const THEMES = [
  {
    key: 'peach',
    name: '蜜桃奶油',
    swatch: 'linear-gradient(135deg, #FFD3BF 0%, #FFF2E7 100%)',
    soft: '#FFE8DA',
    glow: '#FFD1BD',
    accent: '#F18877',
    ink: '#965B4E'
  },
  {
    key: 'berry',
    name: '莓果奶昔',
    swatch: 'linear-gradient(135deg, #FFC6D6 0%, #FFF1F5 100%)',
    soft: '#FFE4EB',
    glow: '#FFC3D3',
    accent: '#EE7295',
    ink: '#9A506A'
  },
  {
    key: 'butter',
    name: '奶油布丁',
    swatch: 'linear-gradient(135deg, #FFE3A0 0%, #FFF9E6 100%)',
    soft: '#FFF1CF',
    glow: '#FFE3A4',
    accent: '#DE9F3C',
    ink: '#8E6A2E'
  },
  {
    key: 'mint',
    name: '薄荷汽水',
    swatch: 'linear-gradient(135deg, #BDEBD8 0%, #F1FBF6 100%)',
    soft: '#E0F5EC',
    glow: '#BCEAD7',
    accent: '#52AE8F',
    ink: '#3D7966'
  },
  {
    key: 'sky',
    name: '晴空软云',
    swatch: 'linear-gradient(135deg, #C7E3FB 0%, #F0F8FF 100%)',
    soft: '#E5F2FD',
    glow: '#C4E1FA',
    accent: '#6B9FD6',
    ink: '#466E9C'
  },
  {
    key: 'lilac',
    name: '星河晚安',
    swatch: 'linear-gradient(135deg, #D8CFFC 0%, #F5F1FF 100%)',
    soft: '#EEE9FF',
    glow: '#D8CDFA',
    accent: '#8A78D8',
    ink: '#65559C'
  }
];

const RELATIONS = [
  {
    key: 'couple',
    label: '情侣',
    symbol: '♡',
    subtitle: '心动日常',
    dayPrefix: '相恋',
    desc: '把每一次心动，都写成悄悄话。'
  },
  {
    key: 'married',
    label: '夫妻',
    symbol: '∞',
    subtitle: '三餐四季',
    dayPrefix: '相守',
    desc: '柴米油盐里，也藏着浪漫。'
  },
  {
    key: 'friends',
    label: '好友',
    symbol: '☁',
    subtitle: '碎碎念都被接住',
    dayPrefix: '相伴',
    desc: '有些话，只想对最好的朋友说。'
  }
];

const PROMPTS = [
  '今天最想谢谢你的那件小事是……',
  '如果今天是一种味道，和你一起会是什么味？',
  '偷偷告诉你，我最近有一个关于我们的小计划……',
  '还记得我们第一次……吗？现在想起来还是觉得……',
  '今天有没有哪一刻，让你突然很想我？',
  '想和你一起做的下一件小事是……',
  '你身上最让我安心的地方是……',
  '如果现在能递给你一样东西，我想给你……'
];

function findBy(list, key, fallbackKey) {
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].key === key) return list[i];
  }
  if (fallbackKey === undefined) return list[0];
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].key === fallbackKey) return list[i];
  }
  return list[0];
}

function getAvatar(key) {
  return findBy(AVATARS, key, 'bear');
}

function getMood(key) {
  return findBy(MOODS, key, 'sweet');
}

function getTheme(key) {
  return findBy(THEMES, key, 'peach');
}

function getRelation(key) {
  return findBy(RELATIONS, key, 'couple');
}

function getDailyPrompt(timestamp) {
  const date = new Date(typeof timestamp === 'number' ? timestamp : Date.now());
  const seed = Math.abs(date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate());
  return PROMPTS[seed % PROMPTS.length];
}

module.exports = {
  AVATARS,
  MOODS,
  THEMES,
  RELATIONS,
  PROMPTS,
  getAvatar,
  getMood,
  getTheme,
  getRelation,
  getDailyPrompt
};

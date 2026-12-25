const service = require('../../services/index');
const presets = require('../../data/presets');
const format = require('../../utils/format');
const { getLayout } = require('../../utils/layout');

const DRAFT_KEY = 'whisper_nest_draft_v1';
const MAX_LENGTH = 500;

function toast(title) {
  wx.showToast({ title: title || '出了点小问题', icon: 'none', duration: 2200 });
}

Page({
  data: {
    layout: getLayout(),
    ready: false,
    loadError: '',
    user: null,
    partner: { nickname: 'TA', avatarKey: 'bear' },
    todayText: '',
    content: '',
    charCount: 0,
    maxLength: MAX_LENGTH,
    canSend: false,
    sending: false,
    textareaFocus: false,
    moods: presets.MOODS,
    themes: presets.THEMES,
    selectedMood: 'sweet',
    selectedMoodName: '甜甜的',
    selectedMoodImage: '/assets/moods/mood-sweet.png',
    selectedTheme: 'peach',
    selectedThemeName: '蜜桃奶油',
    inspiration: '',
    inspirationIndex: 0,
    sentSuccess: false,
    sentTimeText: ''
  },

  onLoad(options) {
    const app = getApp();
    const layout = (app.globalData && app.globalData.layout) || getLayout();
    const prompt = options && options.prompt ? this.decodePrompt(options.prompt) : '';

    let draft = null;
    if (!prompt) {
      try {
        draft = wx.getStorageSync(DRAFT_KEY);
      } catch (err) {
        draft = null;
      }
    }

    let content = '';
    let moodKey = 'sweet';
    let themeKey = 'peach';
    if (prompt) {
      content = `${prompt}\n`;
    } else if (draft && typeof draft === 'object') {
      content = typeof draft.content === 'string' ? draft.content.slice(0, MAX_LENGTH) : '';
      if (presets.MOODS.some((item) => item.key === draft.mood)) moodKey = draft.mood;
      if (presets.THEMES.some((item) => item.key === draft.theme)) themeKey = draft.theme;
    }

    const mood = presets.getMood(moodKey);
    const theme = presets.getTheme(themeKey);
    const dailyPrompt = presets.getDailyPrompt();
    const foundIndex = presets.PROMPTS.indexOf(dailyPrompt);
    this.inspirationIndex = foundIndex >= 0 ? foundIndex : 0;

    this.setData({
      layout,
      todayText: format.headerDate(Date.now()),
      content,
      charCount: Array.from(content).length,
      canSend: !!content.trim(),
      selectedMood: mood.key,
      selectedMoodName: mood.name,
      selectedMoodImage: mood.image,
      selectedTheme: theme.key,
      selectedThemeName: theme.name,
      inspiration: presets.PROMPTS[this.inspirationIndex],
      inspirationIndex: this.inspirationIndex
    });

    this.loadContext();
  },

  decodePrompt(value) {
    try {
      return decodeURIComponent(value);
    } catch (err) {
      return String(value || '');
    }
  },

  async loadContext() {
    try {
      const data = await service.getBootstrap();
      if (!data.user || !data.room || data.room.status !== 'active') {
        wx.reLaunch({ url: '/pages/pair/pair' });
        return;
      }
      this.setData({
        ready: true,
        loadError: '',
        user: data.user,
        partner: data.partner
      });
    } catch (err) {
      this.setData({ ready: true, loadError: err.message || '信纸还没铺好，再试一次吧' });
    }
  },

  retryContext() {
    this.setData({ ready: false, loadError: '' });
    this.loadContext();
  },

  persistDraft() {
    if (this.data.sentSuccess) return;
    if (!String(this.data.content || '').trim()) {
      try {
        wx.removeStorageSync(DRAFT_KEY);
      } catch (err) {
        // ignore
      }
      return;
    }
    try {
      wx.setStorageSync(DRAFT_KEY, {
        content: this.data.content,
        mood: this.data.selectedMood,
        theme: this.data.selectedTheme
      });
    } catch (err) {
      // 存储失败不打断书写
    }
  },

  handleContentInput(event) {
    const content = event.detail.value || '';
    this.setData({
      content,
      charCount: Array.from(content).length,
      canSend: !!content.trim()
    });
    this.persistDraft();
  },

  selectMood(event) {
    const key = event.currentTarget.dataset.key;
    const mood = presets.getMood(key);
    this.setData({
      selectedMood: mood.key,
      selectedMoodName: mood.name,
      selectedMoodImage: mood.image
    });
    this.persistDraft();
  },

  selectTheme(event) {
    const key = event.currentTarget.dataset.key;
    const theme = presets.getTheme(key);
    this.setData({
      selectedTheme: theme.key,
      selectedThemeName: theme.name
    });
    this.persistDraft();
  },

  cycleInspiration() {
    const next = (this.inspirationIndex + 1) % presets.PROMPTS.length;
    this.inspirationIndex = next;
    this.setData({
      inspirationIndex: next,
      inspiration: presets.PROMPTS[next]
    });
  },

  useInspiration() {
    if (String(this.data.content || '').trim()) return;
    const content = `${this.data.inspiration}\n`;
    this.setData({
      content,
      charCount: Array.from(content).length,
      canSend: true,
      textareaFocus: true
    });
    this.persistDraft();
  },

  async onSend() {
    if (this.data.sending || this.data.sentSuccess) return;
    const content = String(this.data.content || '').trim();
    const length = Array.from(content).length;
    if (!length) {
      toast('还没有写下想说的话呢');
      return;
    }
    if (length > MAX_LENGTH) {
      toast(`悄悄话最多写 ${MAX_LENGTH} 个字哦`);
      return;
    }

    this.setData({ sending: true });
    try {
      await service.sendWhisper({
        content,
        mood: this.data.selectedMood,
        theme: this.data.selectedTheme
      });
      try {
        wx.removeStorageSync(DRAFT_KEY);
      } catch (err) {
        // ignore
      }
      try {
        wx.vibrateShort({ type: 'light' });
      } catch (err) {
        // ignore
      }
      this.setData({
        sending: false,
        sentSuccess: true,
        sentTimeText: format.letterDate(Date.now()),
        content: '',
        charCount: 0,
        canSend: false,
        textareaFocus: false
      });
    } catch (err) {
      this.setData({ sending: false });
      toast(err.message || '信封没有封好，再试一次吧');
    }
  },

  writeAnother() {
    const next = (this.inspirationIndex + 1) % presets.PROMPTS.length;
    this.inspirationIndex = next;
    try {
      wx.removeStorageSync(DRAFT_KEY);
    } catch (err) {
      // ignore
    }
    this.setData({
      sentSuccess: false,
      sentTimeText: '',
      content: '',
      charCount: 0,
      canSend: false,
      selectedMood: 'sweet',
      selectedMoodName: '甜甜的',
      selectedMoodImage: '/assets/moods/mood-sweet.png',
      selectedTheme: 'peach',
      selectedThemeName: '蜜桃奶油',
      inspirationIndex: next,
      inspiration: presets.PROMPTS[next],
      textareaFocus: true
    });
  },

  goHome() {
    wx.reLaunch({ url: '/pages/home/home' });
  },

  goSentStatus() {
    wx.reLaunch({ url: '/pages/inbox/inbox?tab=sent' });
  },

  goBack() {
    if (this.data.sentSuccess) {
      this.goHome();
      return;
    }
    wx.navigateBack({
      delta: 1,
      fail: () => wx.reLaunch({ url: '/pages/home/home' })
    });
  }
});

const service = require('../../services/index');
const presets = require('../../data/presets');
const format = require('../../utils/format');
const reminder = require('../../utils/reminder');
const { getLayout } = require('../../utils/layout');

function toast(title) {
  wx.showToast({ title: title || '出了点小问题', icon: 'none', duration: 2200 });
}

Page({
  data: {
    layout: getLayout(),
    loading: true,
    error: '',
    topTitle: '拆一封悄悄话',
    phase: 'sealed',
    revealed: false,
    wasUnread: false,
    user: null,
    partner: null,
    letter: null,
    moodName: '',
    moodImage: '',
    themeMeta: null,
    pageStyle: '',
    createdDateText: '',
    letterDateText: '',
    fromName: '',
    toName: '',
    heartBusy: false,
    heartPop: false,
    reminderConfigured: false,
    reminderBacklogHours: 24,
    reminderSubscribed: false,
    subscribingReminder: false
  },

  onLoad(options) {
    try {
      wx.hideShareMenu();
    } catch (err) {
      // 某些旧版本没有该接口，忽略即可。
    }
    const app = getApp();
    const layout = (app.globalData && app.globalData.layout) || getLayout();
    const settings = reminder.getSettings();
    this.letterId = (options && options.id) || '';
    this.setData({
      layout,
      reminderConfigured: !!settings.templateId && !service.isDemo(),
      reminderBacklogHours: settings.backlogHours
    });
    this.loadLetter();
  },

  onUnload() {
    if (this.heartTimer) clearTimeout(this.heartTimer);
  },

  async loadLetter() {
    if (!this.letterId) {
      this.setData({ loading: false, error: '这封信好像没有写清楚收件地址，回到信箱再试一次吧。' });
      return;
    }
    this.setData({ loading: true, error: '' });
    try {
      const bootstrap = await service.getBootstrap();
      if (!bootstrap.user || !bootstrap.room || bootstrap.room.status !== 'active') {
        wx.reLaunch({ url: '/pages/pair/pair' });
        return;
      }

      const result = await service.getLetter(this.letterId);
      const letter = result.letter;
      const wasUnread = !!result.wasUnread;
      const mood = presets.getMood(letter.mood);
      const theme = presets.getTheme(letter.theme);
      const fromName = bootstrap.partner.nickname;
      const toName = bootstrap.user.nickname;
      const phase = wasUnread ? 'sealed' : 'paper';

      this.setData({
        loading: false,
        error: '',
        user: bootstrap.user,
        partner: bootstrap.partner,
        letter,
        wasUnread,
        phase,
        revealed: false,
        moodName: mood.name,
        moodImage: mood.image,
        themeMeta: theme,
        pageStyle: format.themePageStyle(letter.theme),
        createdDateText: format.calendarDate(letter.createdAt),
        letterDateText: format.letterDate(letter.createdAt),
        fromName,
        toName,
        topTitle: phase === 'sealed' ? '有一封悄悄话' : `来自 ${fromName} 的悄悄话`
      });
    } catch (err) {
      this.setData({
        loading: false,
        topTitle: '拆一封悄悄话',
        error: err.message || '这封信暂时打不开，再试一次吧'
      });
    }
  },

  retry() {
    this.loadLetter();
  },

  async openLetter() {
    if (this.opening || this.data.phase !== 'sealed' || !this.data.letter) return;
    this.opening = true;
    const id = this.data.letter.id;
    this.setData({
      phase: 'paper',
      revealed: true,
      topTitle: `来自 ${this.data.fromName} 的悄悄话`
    });
    try {
      wx.vibrateShort({ type: 'light' });
    } catch (err) {
      // ignore
    }
    try {
      const res = await service.markRead(id);
      if (this.data.letter && this.data.letter.id === id) {
        this.setData({
          letter: Object.assign({}, this.data.letter, {
            readAt: res.readAt || this.data.letter.readAt || Date.now()
          })
        });
      }
    } catch (err) {
      // 已读状态同步失败不挡住阅读，回到信箱时会重新拉取。
    } finally {
      this.opening = false;
    }
  },

  async onToggleHeart() {
    if (this.data.heartBusy || !this.data.letter || this.data.phase !== 'paper') return;
    this.setData({ heartBusy: true });
    try {
      const res = await service.toggleHeart(this.data.letter.id);
      this.setData({
        letter: Object.assign({}, this.data.letter, {
          hearted: !!res.hearted,
          readAt: this.data.letter.readAt || res.readAt || null
        }),
        heartPop: true
      });
      try {
        wx.vibrateShort({ type: 'light' });
      } catch (err) {
        // ignore
      }
      if (this.heartTimer) clearTimeout(this.heartTimer);
      this.heartTimer = setTimeout(() => {
        if (this.data.letter) this.setData({ heartPop: false });
      }, 460);
    } catch (err) {
      toast(err.message || '小心心没有收好，再试一次吧');
    } finally {
      this.setData({ heartBusy: false });
    }
  },

  async onSubscribeReminder() {
    if (!this.data.reminderConfigured || this.data.subscribingReminder) return;
    this.setData({ subscribingReminder: true });
    try {
      const res = await reminder.requestSubscribe();
      if (res.accepted) {
        this.setData({ reminderSubscribed: true });
        toast('来信提醒已开启');
      } else {
        toast(res.message || '没有完成提醒授权');
      }
    } catch (err) {
      toast(err.message || '开启提醒没有成功，请稍后再试');
    } finally {
      this.setData({ subscribingReminder: false });
    }
  },

  goWrite() {
    wx.navigateTo({ url: '/pages/write/write' });
  },

  goInbox() {
    wx.reLaunch({ url: '/pages/inbox/inbox' });
  },

  goBack() {
    wx.navigateBack({
      delta: 1,
      fail: () => wx.reLaunch({ url: '/pages/inbox/inbox' })
    });
  }
});

const service = require('../../services/index');
const presets = require('../../data/presets');
const format = require('../../utils/format');
const { getLayout } = require('../../utils/layout');

Page({
  data: {
    layout: getLayout(),
    loading: true,
    ready: false,
    error: '',
    user: null,
    partner: null,
    room: null,
    stats: { days: 0, received: 0, unread: 0, backlogUnread: 0, hearted: 0, sent: 0 },
    unread: 0,
    backlogUnread: 0,
    unreadTitle: '',
    unreadSub: '',
    greetingText: '',
    dateText: '',
    dayText: '',
    prompt: '',
    recent: []
  },

  onLoad() {
    const app = getApp();
    const layout = (app.globalData && app.globalData.layout) || getLayout();
    this.setData({ layout });
  },

  onShow() {
    this.loadHome();
  },

  async loadHome() {
    const firstLoad = !this.data.ready;
    if (firstLoad) this.setData({ loading: true, error: '' });

    try {
      const data = await service.getBootstrap();
      if (!data.user || !data.room || data.room.status !== 'active') {
        wx.reLaunch({ url: '/pages/pair/pair' });
        return;
      }

      const inbox = await service.getInbox({ tab: 'received', page: 1, pageSize: 2 });
      const now = Date.now();
      const relation = presets.getRelation(data.room.relationType);
      const partnerName = data.partner ? data.partner.nickname : 'TA';
      const recent = (inbox.items || []).map((item) =>
        format.decorateReceivedLetter(item, {
          now,
          maxLength: 44,
          mysteryText: `${partnerName} 给你留了一封还没拆开的悄悄话，快去拆开看看吧。`
        })
      );
      const backlogUnread = data.stats.backlogUnread || 0;
      const unreadTitle =
        backlogUnread > 0
          ? `有 ${backlogUnread} 封悄悄话已经等了太久`
          : `${partnerName} 给你留了 ${data.stats.unread} 封悄悄话`;
      const unreadSub =
        backlogUnread > 0 ? '别让 TA 的心意等太久，去拆开看看吧' : '还封着口呢，快去拆开看看吧';

      this.setData({
        loading: false,
        ready: true,
        error: '',
        user: data.user,
        partner: data.partner,
        room: data.room,
        stats: data.stats,
        unread: data.stats.unread,
        backlogUnread,
        unreadTitle,
        unreadSub,
        recent,
        greetingText: format.greeting(now),
        dateText: format.headerDate(now),
        dayText: format.relationDayText(data.room.relationType, data.stats.days),
        prompt: presets.getDailyPrompt(now),
        relationLabel: relation.label
      });
    } catch (err) {
      const message = err.message || '打开小窝时卡了一下，再试一次吧';
      if (firstLoad) {
        this.setData({ loading: false, error: message });
      } else {
        wx.showToast({ title: message, icon: 'none', duration: 2200 });
      }
    }
  },

  retry() {
    this.setData({ loading: true, error: '' });
    this.loadHome();
  },

  goWrite() {
    wx.navigateTo({ url: '/pages/write/write' });
  },

  goPrompt() {
    wx.navigateTo({ url: `/pages/write/write?prompt=${encodeURIComponent(this.data.prompt)}` });
  },

  goInbox() {
    wx.reLaunch({ url: '/pages/inbox/inbox' });
  },

  goUnread() {
    wx.reLaunch({ url: '/pages/inbox/inbox?tab=received&filter=unread' });
  },

  openLetter(event) {
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/letter/letter?id=${id}` });
  },

  onShareAppMessage() {
    return {
      title: '耳语小窝 · 把悄悄话，只说给你听',
      path: '/pages/home/home',
      imageUrl: '/assets/illustrations/share-cover.png'
    };
  }
});

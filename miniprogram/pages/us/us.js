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
    ready: false,
    error: '',
    isDemo: true,
    avatars: presets.AVATARS,
    user: null,
    partner: null,
    room: null,
    stats: { days: 0, received: 0, unread: 0, backlogUnread: 0, hearted: 0, sent: 0 },
    unread: 0,
    relationLabel: '',
    relationSymbol: '',
    relationDayPrefix: '',
    dayText: '',
    startDateText: '',
    reminderConfigured: false,
    reminderBacklogHours: 24,
    reminderSubscribed: false,
    subscribingReminder: false,
    editOpen: false,
    editNickname: '',
    editNicknameLength: 0,
    editAvatarKey: 'bear',
    editSaving: false
  },

  onLoad() {
    const app = getApp();
    const layout = (app.globalData && app.globalData.layout) || getLayout();
    const settings = reminder.getSettings();
    this.setData({
      layout,
      isDemo: service.isDemo(),
      reminderConfigured: !!settings.templateId,
      reminderBacklogHours: settings.backlogHours
    });
  },

  onShow() {
    this.refreshUs();
  },

  async refreshUs() {
    const firstLoad = !this.data.ready;
    if (firstLoad) this.setData({ loading: true, error: '' });

    try {
      const data = await service.getBootstrap();
      if (!data.user || !data.room || data.room.status !== 'active') {
        wx.reLaunch({ url: '/pages/pair/pair' });
        return;
      }
      const relation = presets.getRelation(data.room.relationType);
      this.setData({
        loading: false,
        ready: true,
        error: '',
        user: data.user,
        partner: data.partner,
        room: data.room,
        stats: data.stats,
        unread: data.stats.unread,
        relationLabel: relation.label,
        relationSymbol: relation.symbol,
        relationDayPrefix: relation.dayPrefix,
        dayText: format.relationDayText(data.room.relationType, data.stats.days),
        startDateText: format.calendarDate(data.room.activatedAt || data.room.createdAt)
      });
    } catch (err) {
      const message = err.message || '打开小窝时卡了一下，再试一次吧';
      if (firstLoad) {
        this.setData({ loading: false, error: message });
      } else {
        toast(message);
      }
    }
  },

  retry() {
    this.setData({ loading: true, error: '' });
    this.refreshUs();
  },

  noop() {},

  async onSubscribeReminder() {
    if (!this.data.reminderConfigured) {
      toast('需要先在 config.js 填写订阅消息模板 ID');
      return;
    }
    if (this.data.isDemo) {
      toast('当前是本地预览模式，开启云端小窝后才会真正推送提醒');
      return;
    }
    if (this.data.subscribingReminder) return;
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

  openEditProfile() {
    if (!this.data.user) return;
    const nickname = this.data.user.nickname;
    this.setData({
      editOpen: true,
      editNickname: nickname,
      editNicknameLength: Array.from(nickname).length,
      editAvatarKey: presets.getAvatar(this.data.user.avatarKey).key
    });
  },

  closeEditProfile() {
    if (this.data.editSaving) return;
    this.setData({ editOpen: false });
  },

  onEditNicknameInput(event) {
    const value = event.detail.value || '';
    this.setData({
      editNickname: value,
      editNicknameLength: Array.from(value).length
    });
  },

  onEditAvatarTap(event) {
    this.setData({ editAvatarKey: event.currentTarget.dataset.key });
  },

  async saveProfile() {
    if (this.data.editSaving) return;
    const nickname = String(this.data.editNickname || '').trim();
    const length = Array.from(nickname).length;
    if (!length) {
      toast('昵称可不能空着哦');
      return;
    }
    if (length > 12) {
      toast('昵称最多 12 个字哦');
      return;
    }

    this.setData({ editSaving: true });
    try {
      const result = await service.updateProfile({
        nickname,
        avatarKey: this.data.editAvatarKey
      });
      const user = result.user || { nickname, avatarKey: this.data.editAvatarKey };
      this.setData({
        editSaving: false,
        editOpen: false,
        user
      });
      toast('名片已经更新好啦');
    } catch (err) {
      this.setData({ editSaving: false });
      toast(err.message || '名片没有保存成功，再试一次吧');
    }
  },

  handleDissolve() {
    if (this.dissolving) return;
    wx.showModal({
      title: '要解散这个小窝吗？',
      content: '解散后，这里所有的悄悄话都会被清空，而且无法恢复。需要重新配对才能再次进入。',
      confirmText: '确定解散',
      confirmColor: '#EF6072',
      cancelText: '再想想',
      success: (res) => {
        if (res.confirm) this.doDissolve();
      }
    });
  },

  async doDissolve() {
    if (this.dissolving) return;
    this.dissolving = true;
    try {
      await service.dissolveRoom();
      wx.reLaunch({ url: '/pages/pair/pair' });
    } catch (err) {
      this.dissolving = false;
      toast(err.message || '小窝暂时没有解散成功，再试一次吧');
    }
  },

  handleResetDemo() {
    if (this.demoBusy) return;
    wx.showModal({
      title: '重新体验配对流程？',
      content: '当前本地预览的小窝和悄悄话会被清空，然后带你回到配对页。',
      confirmText: '重新体验',
      confirmColor: '#EF6072',
      cancelText: '先不用',
      success: (res) => {
        if (res.confirm) this.doResetDemo();
      }
    });
  },

  async doResetDemo() {
    if (this.demoBusy) return;
    this.demoBusy = true;
    try {
      await service.resetDemo();
      wx.reLaunch({ url: '/pages/pair/pair' });
    } catch (err) {
      this.demoBusy = false;
      toast(err.message || '重置失败了，再试一次吧');
    }
  },

  handleRestoreDemo() {
    if (this.demoBusy) return;
    wx.showModal({
      title: '恢复示例悄悄话？',
      content: '会用最初带示例来信的小窝，替换当前的本地预览数据。',
      confirmText: '恢复示例',
      confirmColor: '#EF6072',
      cancelText: '先不用',
      success: (res) => {
        if (res.confirm) this.doRestoreDemo();
      }
    });
  },

  async doRestoreDemo() {
    if (this.demoBusy) return;
    this.demoBusy = true;
    try {
      await service.restoreDemo();
      await this.refreshUs();
      this.demoBusy = false;
      toast('示例小窝已经回来啦');
    } catch (err) {
      this.demoBusy = false;
      toast(err.message || '恢复示例失败了，再试一次吧');
    }
  }
});

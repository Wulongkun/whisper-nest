const service = require('../../services/index');
const presets = require('../../data/presets');
const { getLayout } = require('../../utils/layout');

function normalizeCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function toast(title) {
  wx.showToast({ title: title || '出了点小问题', icon: 'none', duration: 2200 });
}

Page({
  data: {
    layout: getLayout(),
    isDemo: true,
    ready: false,
    step: 'form',
    mode: 'create',
    avatars: presets.AVATARS,
    relations: presets.RELATIONS,
    nickname: '',
    avatarKey: 'bunny',
    relationType: 'couple',
    relationDesc: presets.getRelation('couple').desc,
    inviteInput: '',
    inviteCodeParam: '',
    inviteContext: null,
    room: null,
    user: null,
    submitting: false,
    simulating: false,
    refreshing: false,
    copied: false
  },

  onLoad(options) {
    const app = getApp();
    const layout = (app.globalData && app.globalData.layout) || getLayout();
    const code = normalizeCode((options && (options.code || options.inviteCode)) || '');
    this.setData({
      layout,
      isDemo: service.isDemo(),
      inviteCodeParam: code,
      inviteInput: code
    });
    this.bootstrap(code);
  },

  onShow() {
    if (this.data.ready && this.data.step === 'waiting' && !service.isDemo()) {
      this.startWaitingPoll();
      this.silentCheckRoom();
    }
  },

  onHide() {
    this.stopWaitingPoll();
  },

  onUnload() {
    this.stopWaitingPoll();
    if (this.copyTimer) clearTimeout(this.copyTimer);
  },

  async bootstrap(code) {
    try {
      const data = await service.getBootstrap();

      if (data.room && data.room.status === 'active') {
        this.stopWaitingPoll();
        wx.reLaunch({ url: '/pages/home/home' });
        return;
      }

      const updates = { ready: true };

      if (data.user) {
        updates.user = data.user;
        if (!this.profileTouched) {
          updates.nickname = data.user.nickname;
          updates.avatarKey = data.user.avatarKey;
        }
      }

      if (data.room && data.room.status === 'waiting') {
        updates.step = 'waiting';
        updates.room = data.room;
        updates.inviteCodeParam = '';
        updates.inviteInput = '';
        updates.inviteContext = null;
        updates.nickname = data.user ? data.user.nickname : this.data.nickname;
        updates.avatarKey = data.user ? data.user.avatarKey : this.data.avatarKey;
        this.setData(updates);
        this.startWaitingPoll();
        return;
      }

      updates.step = 'form';
      updates.room = null;

      const inviteCode = normalizeCode(code || this.data.inviteCodeParam);
      if (inviteCode) {
        try {
          const invite = await service.lookupInvite(inviteCode);
          if (invite && invite.valid) {
            const relationKey = invite.relationType || 'couple';
            updates.inviteContext = {
              valid: true,
              code: invite.inviteCode || inviteCode,
              creator: invite.creator || { nickname: 'TA', avatarKey: 'bear' },
              relationType: relationKey,
              relationLabel: presets.getRelation(relationKey).label
            };
          } else {
            updates.inviteContext = {
              valid: false,
              message: (invite && invite.message) || '邀请码好像失效啦'
            };
          }
        } catch (err) {
          updates.inviteContext = {
            valid: false,
            message: err.message || '暂时无法验证这个邀请码，请稍后再试'
          };
        }
      } else {
        updates.inviteContext = null;
        updates.inviteInput = '';
      }

      this.setData(updates);
    } catch (err) {
      this.setData({ ready: true, step: 'form' });
      toast(err.message || '网络有点慢，请稍后再试');
    }
  },

  handleNicknameInput(event) {
    this.profileTouched = true;
    this.setData({ nickname: event.detail.value });
  },

  handleAvatarTap(event) {
    this.profileTouched = true;
    this.setData({ avatarKey: event.currentTarget.dataset.key });
  },

  handleRelationTap(event) {
    const key = event.currentTarget.dataset.key;
    const relation = presets.getRelation(key);
    this.setData({ relationType: relation.key, relationDesc: relation.desc });
  },

  handleModeChange(event) {
    const mode = event.currentTarget.dataset.mode === 'join' ? 'join' : 'create';
    this.setData({ mode });
  },

  handleInviteInput(event) {
    this.setData({ inviteInput: normalizeCode(event.detail.value) });
  },

  clearInvite() {
    this.setData({
      inviteCodeParam: '',
      inviteInput: '',
      inviteContext: null,
      mode: 'create'
    });
  },

  readProfile() {
    const nickname = String(this.data.nickname || '').trim();
    const length = Array.from(nickname).length;
    if (!length) {
      toast('先告诉我你的昵称吧');
      return null;
    }
    if (length > 12) {
      toast('昵称最多 12 个字哦');
      return null;
    }
    return { nickname, avatarKey: this.data.avatarKey };
  },

  async handleCreate() {
    if (this.data.submitting) return;
    const profile = this.readProfile();
    if (!profile) return;

    this.setData({ submitting: true });
    try {
      const result = await service.createRoom({
        relationType: this.data.relationType,
        nickname: profile.nickname,
        avatarKey: profile.avatarKey
      });
      this.setData({
        submitting: false,
        step: 'waiting',
        room: result.room,
        user: result.user,
        nickname: result.user.nickname,
        avatarKey: result.user.avatarKey,
        inviteContext: null,
        copied: false
      });
      if (!service.isDemo()) this.startWaitingPoll();
    } catch (err) {
      this.setData({ submitting: false });
      toast(err.message || '创建小窝时出了点小问题');
    }
  },

  async handleJoin() {
    if (this.data.submitting) return;
    const profile = this.readProfile();
    if (!profile) return;

    const code = normalizeCode(this.data.inviteCodeParam || this.data.inviteInput);
    if (code.length !== 6) {
      toast('邀请码是 6 位字母或数字哦');
      return;
    }

    this.setData({ submitting: true });
    try {
      await service.joinRoom({
        inviteCode: code,
        nickname: profile.nickname,
        avatarKey: profile.avatarKey
      });
      this.stopWaitingPoll();
      wx.reLaunch({ url: '/pages/home/home' });
    } catch (err) {
      this.setData({ submitting: false });
      toast(err.message || '加入小窝时出了点小问题');
    }
  },

  async handleSimulate() {
    if (this.data.simulating) return;
    this.setData({ simulating: true });
    try {
      await service.simulatePartnerJoin();
      this.stopWaitingPoll();
      wx.reLaunch({ url: '/pages/home/home' });
    } catch (err) {
      this.setData({ simulating: false });
      toast(err.message || 'TA 还没有推门进来，再试一次吧');
    }
  },

  handleCopy() {
    const code = this.data.room && this.data.room.inviteCode;
    if (!code) return;
    wx.setClipboardData({
      data: code,
      success: () => {
        this.setData({ copied: true });
        wx.showToast({ title: '邀请码已复制', icon: 'success', duration: 1500 });
        if (this.copyTimer) clearTimeout(this.copyTimer);
        this.copyTimer = setTimeout(() => {
          if (this.data.step === 'waiting') this.setData({ copied: false });
        }, 1800);
      },
      fail: () => toast('复制失败了，再点一次试试吧')
    });
  },

  startWaitingPoll() {
    if (service.isDemo() || this.waitTimer) return;
    this.waitTimer = setInterval(() => {
      this.silentCheckRoom();
    }, 3500);
  },

  stopWaitingPoll() {
    if (this.waitTimer) {
      clearInterval(this.waitTimer);
      this.waitTimer = null;
    }
  },

  async silentCheckRoom() {
    if (this.checkingRoom || this.data.step !== 'waiting') return;
    this.checkingRoom = true;
    try {
      const data = await service.getBootstrap();
      if (data.room && data.room.status === 'active') {
        this.stopWaitingPoll();
        wx.reLaunch({ url: '/pages/home/home' });
      } else if (!data.room) {
        this.stopWaitingPoll();
        this.setData({ step: 'form', room: null });
      }
    } catch (err) {
      // 后台轮询保持安静，用户仍可以手动刷新。
    } finally {
      this.checkingRoom = false;
    }
  },

  async handleRefresh() {
    if (this.data.refreshing) return;
    this.setData({ refreshing: true });
    try {
      const data = await service.getBootstrap();
      if (data.room && data.room.status === 'active') {
        this.stopWaitingPoll();
        wx.reLaunch({ url: '/pages/home/home' });
        return;
      }
      if (data.room && data.room.status === 'waiting') {
        this.setData({ room: data.room });
      } else {
        this.stopWaitingPoll();
        this.setData({ step: 'form', room: null });
      }
    } catch (err) {
      toast(err.message || '刷新失败，再试一次吧');
    } finally {
      this.setData({ refreshing: false });
    }
  },

  handleCancelWaiting() {
    wx.showModal({
      title: '解散这个空小窝？',
      content: '解散后这个邀请码会失效，之后可以重新建一个。',
      confirmText: '确定解散',
      confirmColor: '#EF6072',
      cancelText: '再等等',
      success: (res) => {
        if (res.confirm) this.cancelWaiting();
      }
    });
  },

  async cancelWaiting() {
    try {
      await service.dissolveRoom();
      this.stopWaitingPoll();
      this.setData({
        step: 'form',
        mode: 'create',
        room: null,
        inviteContext: null,
        inviteCodeParam: '',
        inviteInput: '',
        copied: false
      });
      toast('空小窝已经解散啦');
    } catch (err) {
      toast(err.message || '解散失败了，再试一次吧');
    }
  },

  onShareAppMessage() {
    const code = this.data.room && this.data.room.inviteCode;
    const nickname = this.data.nickname || '我';
    if (!code) {
      return {
        title: '耳语小窝 · 把悄悄话，只说给你听',
        path: '/pages/home/home',
        imageUrl: '/assets/illustrations/share-cover.png'
      };
    }
    return {
      title: `${nickname} 邀请你来「耳语小窝」说悄悄话`,
      path: `/pages/pair/pair?code=${code}`,
      imageUrl: '/assets/illustrations/share-cover.png'
    };
  }
});

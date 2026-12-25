const service = require('../../services/index');
const format = require('../../utils/format');
const { getLayout } = require('../../utils/layout');

const PAGE_SIZE = 20;

function toast(title) {
  wx.showToast({ title: title || '出了点小问题', icon: 'none', duration: 2200 });
}

Page({
  data: {
    layout: getLayout(),
    loading: true,
    ready: false,
    error: '',
    user: null,
    partner: null,
    stats: { days: 0, received: 0, unread: 0, backlogUnread: 0, hearted: 0, sent: 0 },
    unread: 0,
    activeTab: 'received',
    filter: 'all',
    filters: [
      { key: 'all', label: '全部' },
      { key: 'unread', label: '未拆' },
      { key: 'hearted', label: '已珍藏' }
    ],
    items: [],
    page: 1,
    hasMore: false,
    total: 0,
    loadingList: false,
    loadingMore: false,
    listError: ''
  },

  onLoad(options) {
    const app = getApp();
    const layout = (app.globalData && app.globalData.layout) || getLayout();
    const requestedTab = options && options.tab === 'sent' ? 'sent' : 'received';
    let requestedFilter = 'all';
    if (options && (options.filter === 'unread' || options.filter === 'hearted')) {
      requestedFilter = options.filter;
    }
    this.requestSeq = 0;
    this.setData({
      layout,
      activeTab: requestedTab,
      filter: requestedFilter
    });
  },

  onShow() {
    this.refreshAll();
  },

  onReachBottom() {
    this.loadMore();
  },

  decorate(items, tab) {
    return (items || []).map((item) =>
      tab === 'sent' ? format.decorateSentLetter(item) : format.decorateReceivedLetter(item, { maxLength: 88 })
    );
  },

  async requestList(page, tab, filter) {
    const params = { tab, page, pageSize: PAGE_SIZE };
    if (tab === 'received') params.filter = filter;
    const res = await service.getInbox(params);
    return {
      items: this.decorate(res.items, tab),
      hasMore: !!res.hasMore,
      total: res.total || 0,
      unreadCount: typeof res.unreadCount === 'number' ? res.unreadCount : null
    };
  },

  async refreshAll() {
    const firstLoad = !this.data.ready;
    const seq = ++this.requestSeq;
    if (firstLoad) this.setData({ loading: true, error: '' });

    try {
      const bootstrap = await service.getBootstrap();
      if (!bootstrap.user || !bootstrap.room || bootstrap.room.status !== 'active') {
        wx.reLaunch({ url: '/pages/pair/pair' });
        return;
      }

      const tab = this.data.activeTab;
      const filter = this.data.filter;
      const res = await this.requestList(1, tab, filter);
      if (seq !== this.requestSeq) return;

      this.setData({
        ready: true,
        loading: false,
        error: '',
        listError: '',
        user: bootstrap.user,
        partner: bootstrap.partner,
        stats: bootstrap.stats,
        unread: res.unreadCount === null ? bootstrap.stats.unread : res.unreadCount,
        items: res.items,
        page: 1,
        hasMore: res.hasMore,
        total: res.total,
        loadingList: false
      });
    } catch (err) {
      if (seq !== this.requestSeq) return;
      const message = err.message || '打开信箱时卡了一下，再试一次吧';
      if (firstLoad) {
        this.setData({ loading: false, error: message });
      } else {
        toast(message);
      }
    }
  },

  retry() {
    this.setData({ loading: true, error: '' });
    this.refreshAll();
  },

  async reloadList() {
    const seq = ++this.requestSeq;
    const tab = this.data.activeTab;
    const filter = this.data.filter;
    this.setData({ loadingList: true, listError: '' });

    try {
      const res = await this.requestList(1, tab, filter);
      if (seq !== this.requestSeq) return;
      this.setData({
        items: res.items,
        page: 1,
        hasMore: res.hasMore,
        total: res.total,
        loadingList: false,
        unread: res.unreadCount === null ? this.data.unread : res.unreadCount
      });
    } catch (err) {
      if (seq !== this.requestSeq) return;
      this.setData({
        loadingList: false,
        listError: err.message || '信箱暂时没打开，再试一次吧'
      });
    }
  },

  switchTab(event) {
    const tab = event.currentTarget.dataset.tab === 'sent' ? 'sent' : 'received';
    if (tab === this.data.activeTab) return;
    this.setData({
      activeTab: tab,
      items: [],
      page: 1,
      hasMore: false,
      total: 0,
      loadingMore: false
    });
    this.reloadList();
  },

  changeFilter(event) {
    const key = event.currentTarget.dataset.key;
    if (!key || key === this.data.filter) return;
    this.setData({
      filter: key,
      items: [],
      page: 1,
      hasMore: false,
      total: 0,
      loadingMore: false
    });
    this.reloadList();
  },

  showAll() {
    if (this.data.filter === 'all') return;
    this.setData({
      filter: 'all',
      items: [],
      page: 1,
      hasMore: false,
      total: 0,
      loadingMore: false
    });
    this.reloadList();
  },

  async loadMore() {
    if (!this.data.ready || this.data.loadingMore || this.data.loadingList) return;
    if (!this.data.hasMore || this.data.listError) return;

    const seq = this.requestSeq;
    const nextPage = this.data.page + 1;
    const tab = this.data.activeTab;
    const filter = this.data.filter;
    this.setData({ loadingMore: true });

    try {
      const res = await this.requestList(nextPage, tab, filter);
      if (seq !== this.requestSeq) return;
      const existing = this.data.items || [];
      const known = {};
      existing.forEach((item) => {
        known[item.id] = true;
      });
      const fresh = res.items.filter((item) => !known[item.id]);
      this.setData({
        items: existing.concat(fresh),
        page: nextPage,
        hasMore: res.hasMore,
        total: res.total,
        loadingMore: false
      });
    } catch (err) {
      if (seq !== this.requestSeq) return;
      this.setData({ loadingMore: false });
      toast(err.message || '加载更多失败啦，再试一次吧');
    }
  },

  openLetter(event) {
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/letter/letter?id=${id}` });
  },

  explainSentPrivacy() {
    wx.showModal({
      title: '这封悄悄话只属于 TA',
      content: '寄出后，正文只留在 TA 的信箱里。这里只记录送达与拆阅状态，不保存也不显示内容。',
      showCancel: false,
      confirmText: '知道啦',
      confirmColor: '#EF6072'
    });
  },

  goWrite() {
    wx.navigateTo({ url: '/pages/write/write' });
  }
});

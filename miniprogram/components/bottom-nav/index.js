Component({
  properties: {
    current: {
      type: String,
      value: 'home'
    },
    unread: {
      type: Number,
      value: 0
    }
  },

  methods: {
    handleNav(event) {
      const page = event.currentTarget.dataset.page;
      if (!page || page === this.data.current) return;
      wx.reLaunch({ url: `/pages/${page}/${page}` });
    },

    handleWrite() {
      wx.navigateTo({ url: '/pages/write/write' });
    }
  }
});

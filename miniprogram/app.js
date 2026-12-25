const config = require('./config');
const service = require('./services/index');
const { getLayout } = require('./utils/layout');

App({
  onLaunch() {
    const layout = getLayout();
    const mode = service.init({ cloudEnvId: config.cloudEnvId });
    this.globalData.layout = layout;
    this.globalData.mode = mode;
  },

  globalData: {
    layout: null,
    mode: 'demo'
  }
});

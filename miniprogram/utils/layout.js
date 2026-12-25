let cachedLayout = null;

function readWindowInfo() {
  try {
    if (wx.getWindowInfo) return wx.getWindowInfo();
    return wx.getSystemInfoSync();
  } catch (err) {
    return { statusBarHeight: 20, windowWidth: 375, windowHeight: 667 };
  }
}

function readMenuButton() {
  try {
    if (wx.getMenuButtonBoundingClientRect) return wx.getMenuButtonBoundingClientRect();
  } catch (err) {
    // 某些旧基础库或非手机端没有胶囊信息，使用兜底布局。
  }
  return null;
}

function getLayout() {
  if (cachedLayout) return cachedLayout;

  const win = readWindowInfo();
  const width = win.windowWidth || 375;
  const statusBarHeight = typeof win.statusBarHeight === 'number' ? win.statusBarHeight : 20;
  const menu = readMenuButton();

  let navBarHeight = 44;
  let capsuleSpace = 104;
  if (menu && menu.height > 0 && menu.left > 0) {
    navBarHeight = Math.max(40, (menu.top - statusBarHeight) * 2 + menu.height);
    capsuleSpace = Math.max(80, width - menu.left + 10);
  }

  cachedLayout = {
    statusBarHeight,
    navBarHeight,
    headerHeight: statusBarHeight + navBarHeight,
    capsuleSpace,
    windowWidth: width,
    windowHeight: win.windowHeight || 667
  };
  return cachedLayout;
}

module.exports = { getLayout };

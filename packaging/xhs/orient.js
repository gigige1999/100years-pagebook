/* 百年孤独 · 立体书｜打包版强制横屏（小红书小工具）
 * 这个作品只有横屏版式：竖屏宿主一律整页旋转 90°，不依赖玩家自己把手机转过来。
 *  - 竖屏时把 body 顺时针旋转 90°，逻辑尺寸 = 屏幕长边 × 屏幕短边；
 *  - 在 <html> 上写 class 与 CSS 变量（--app-w / --app-h）：rot-land 表示已旋转，
 *    ui-compact 表示逻辑高度 <= 520（紧凑版式，规则在 mobile.css）；
 *  - 容器允许时顺手请求系统横屏（screen.orientation.lock），失败就当没有——旋转已经保证版式；
 *  - 提供 window.__slView.point，把屏幕坐标换算成页面内部（旋转前）坐标，供取纸件用。
 * 纯经典脚本、无外部依赖。
 */
// 关注解锁只在打包版里开启（网页版 / 星匣版不加载这个脚本，等于关闭）
window.__SL_FOLLOW_GATE__ = true;

(function () {
  'use strict';
  var root = document.documentElement;
  var V = window.__slView = { rot: false, lw: 0, lh: 0, pw: 0, ph: 0 };

  /** 屏幕坐标 → 页面内部坐标（页面旋转 90° 时两轴互换）。 */
  V.point = function (cx, cy) {
    return V.rot ? { x: cy, y: V.pw - cx } : { x: cx, y: cy };
  };

  /** 尽力请求系统横屏：容器 / WebView 支持才生效，失败静默（版式已由旋转保证）。 */
  var locked = false;
  function lockLandscape() {
    if (locked) return;
    try {
      var so = window.screen && window.screen.orientation;
      if (!so || typeof so.lock !== 'function') return;
      var p = so.lock('landscape');
      if (p && p.then) p.then(function () { locked = true; }, function () { /* 不支持就算了 */ });
    } catch (e) { /* 同上 */ }
  }

  function apply() {
    var pw = window.innerWidth || root.clientWidth || 0;
    var ph = window.innerHeight || root.clientHeight || 0;
    if (!pw || !ph) return;

    // 强制横屏：只要视口是竖的，就旋转。不做「是不是手机」的判断，避免真机上不生效。
    var rot = ph > pw;
    var lw = rot ? ph : pw;
    var lh = rot ? pw : ph;
    // 手机横屏（逻辑高度约 340~430）用紧凑版式；桌面宽窗不动
    var compact = lh <= 520 && lw <= 1100;
    var changed = rot !== V.rot || lw !== V.lw || lh !== V.lh || compact !== V.compact;

    V.rot = rot; V.compact = compact; V.lw = lw; V.lh = lh; V.pw = pw; V.ph = ph;

    root.classList.toggle('rot-land', rot);
    root.classList.toggle('ui-compact', compact);
    root.style.setProperty('--app-w', lw + 'px');
    root.style.setProperty('--app-h', lh + 'px');
    if (rot) lockLandscape();
    if (changed) {
      // 通知游戏重新排布渲染尺寸（游戏侧监听 slview）
      window.dispatchEvent(new Event('slview'));
    }
  }

  var timers = [];
  function settle() {
    apply();
    // 部分 WebView 转屏后要晚一点才给出最终尺寸
    while (timers.length) clearTimeout(timers.pop());
    timers = [setTimeout(apply, 120), setTimeout(apply, 360)];
  }

  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', settle);
  window.addEventListener('pageshow', settle);
  // 首次触摸后再试一次系统横屏（部分容器要求用户手势）
  window.addEventListener('pointerdown', lockLandscape, { once: true });
  if (window.visualViewport && window.visualViewport.addEventListener) {
    window.visualViewport.addEventListener('resize', apply);
  }
  document.addEventListener('DOMContentLoaded', settle);
})();

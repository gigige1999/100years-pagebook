/* 百年孤独 · 立体书｜打包版横屏适配（小红书小工具）
 * 目标：无论宿主是竖屏（小红书容器 / 手机竖持）还是横屏，整页始终以横屏呈现。
 *  - 竖屏时把 body 顺时针旋转 90°，逻辑尺寸 = 屏幕长边 × 屏幕短边；
 *  - 在 <html> 上写 class 与 CSS 变量（--app-w / --app-h），mobile.css 依赖它们；
 *  - 提供 window.__slView.point，把屏幕坐标换算成页面内部（旋转前）坐标，供取纸件用。
 * 纯经典脚本、无外部依赖。
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var V = window.__slView = { rot: false, lw: 0, lh: 0, pw: 0, ph: 0 };

  /** 屏幕坐标 → 页面内部坐标（页面旋转 90° 时两轴互换）。 */
  V.point = function (cx, cy) {
    return V.rot ? { x: cy, y: V.pw - cx } : { x: cx, y: cy };
  };

  function isTouch() {
    return (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
  }

  function apply() {
    var pw = window.innerWidth || root.clientWidth || 0;
    var ph = window.innerHeight || root.clientHeight || 0;
    if (!pw || !ph) return;
    // 竖屏（且不像桌面宽窗）才旋转：桌面浏览器窗口窄时也照样转，手机上就是横屏
    var rot = ph > pw && (pw <= 900 || isTouch());
    var lw = rot ? ph : pw;
    var lh = rot ? pw : ph;
    var changed = rot !== V.rot || lw !== V.lw || lh !== V.lh;

    V.rot = rot; V.lw = lw; V.lh = lh; V.pw = pw; V.ph = ph;

    root.classList.toggle('rot-land', rot);
    root.style.setProperty('--app-w', lw + 'px');
    root.style.setProperty('--app-h', lh + 'px');
    if (changed) {
      // 通知游戏重新排布渲染尺寸（自定义事件，游戏侧监听）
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
  if (window.visualViewport && window.visualViewport.addEventListener) {
    window.visualViewport.addEventListener('resize', apply);
  }
  document.addEventListener('DOMContentLoaded', settle);
})();

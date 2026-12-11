// 小红书关注解锁：第二章之前要关注作者的小红书账号。
// 平台没有「关注校验」接口（小工具 API 里只有笔记/相册/存储/文件/评论/云存储/排行榜），
// 所以这里的流程是：给出去关注的路径 → 玩家自己点关注 → 回来点「我已经关注了」→ 记住这个标记。
// 标记按环境挑存储：星匣宿主写 sdk.storage，小红书容器写容器 Storage，纯网页才退到 localStorage。
import { kvGet, kvSet } from './platform.js';

export const ACCOUNT = '风系魔法师鸽鸽';
export const LINK = 'https://xhslink.com/o/775G6k416zd';   // AUDIT_ALLOW 关注链接：只当作字符串，容器内不联网、不加载
const KEY = 'follow:v1';

/** 门禁开关由构建注入：只有小红书小工具包会在 orient.js 里置 true，网页版与星匣版不设，等于关闭。 */
export const gateEnabled = () => window.__SL_FOLLOW_GATE__ === true;

let unlocked = false;

/** 小工具容器里（控制台看不到 window.xhs 时当作普通网页）。 */
export const inContainer = () => !!(window.xhs && window.xhs.miniTool);

export function isFollowed() {
  return !gateEnabled() || unlocked;
}

/** 启动时读一次解锁标记。读失败按未解锁处理，但不覆盖已有数据。 */
export async function loadFollow() {
  try {
    const v = await kvGet(KEY);
    unlocked = !!(v && v.v === 1);
  } catch {
    unlocked = false;
  }
  return unlocked;
}

/** 记下「已关注」。写失败也先放行本次游玩（本地内存已置位），只是下次要再点一次。 */
export async function markFollowed() {
  unlocked = true;
  try { await kvSet(KEY, { v: 1, at: Date.now() }); } catch { /* 写不进去也不拦玩家 */ }
}

/**
 * 打开关注链接。容器里不联网、也不允许开新窗口，所以只在普通网页分支调用；
 * 容器内由界面提示玩家自己去小红书搜索关注。
 * AUDIT_ALLOW window.open —— 仅普通网页分支，容器里走不进来。
 */
export function openFollowLink() {
  if (inContainer()) return false;
  try {
    window.open(LINK, '_blank', 'noopener,noreferrer');
    return true;
  } catch {
    return false;
  }
}

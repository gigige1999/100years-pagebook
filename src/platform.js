// 平台接入：初始化 GameSDK、保存/恢复阅读进度、上报业务日志。
// 未在平台宿主内运行时（本地直接开 HTML）所有能力静默降级，不影响游戏本身。
const SAVE_KEY = 'progress:v1';
const SAVE_SCHEMA = 1;
const GAME_VERSION = '1.0.0';
const startedAt = Date.now();

let platformSdk = null;
let ready = false;
let pending = null;
let flushing = false;

function sdkError(err) {
  return window.GameSDK?.isPlatformSDKError?.(err) ? err : null;
}

/** 初始化平台 SDK；失败时返回 false，游戏照常运行。 */
export async function initPlatform() {
  if (!window.GameSDK) {
    console.info('[platform] GameSDK not loaded, running standalone');
    return false;
  }
  try {
    platformSdk = await window.GameSDK.init({ diagnostics: { captureConsole: false } });
    ready = true;
    log(`book:start gameId=${platformSdk.context?.gameId ?? '?'} env=${platformSdk.context?.env ?? '?'}`);
    return true;
  } catch (err) {
    // 典型场景：直接用 http 打开 index.html（SDK_NOT_EMBEDDED）
    console.info('[platform] running without host', err?.code || err?.message || err);
    ready = false;
    return false;
  }
}

/** 业务日志：本地写入、不抛错，只用于关键节点。 */
export function log(message, detail) {
  try {
    platformSdk?.log?.info?.(message, detail);
  } catch { /* 日志失败不影响游戏 */ }
}

export function warnLog(message, detail) {
  try {
    platformSdk?.log?.warn?.(message, detail);
  } catch { /* 同上 */ }
}

/** 读取云端阅读进度；没有存档或读取失败时返回 null（不当作空档写回）。 */
export async function loadProgress() {
  if (!ready) return null;
  try {
    const { value } = await platformSdk.storage.get({ key: SAVE_KEY });
    if (!value || value.schemaVersion !== SAVE_SCHEMA) return null;
    const spread = Number(value.spread);
    return Number.isInteger(spread) ? spread : null;
  } catch (err) {
    const known = sdkError(err);
    warnLog('progress:load-failed', { code: known?.code, message: String(err?.message || err) });
    return null;
  }
}

/**
 * 记下当前跨页。写入串行化：连续的翻页只保留最新一次待写值，
 * 避免连点翻页把请求堆成并发流。
 */
export function saveProgress(spread, label) {
  if (!ready) return;
  pending = { spread, label };
  void flush();
}

async function flush() {
  if (flushing) return;
  flushing = true;
  while (pending) {
    const next = pending;
    pending = null;
    try {
      await platformSdk.storage.set({
        key: SAVE_KEY,
        value: { schemaVersion: SAVE_SCHEMA, spread: next.spread, updatedAt: Date.now() },
        saveMeta: {
          label: next.label,
          progress: `${Math.max(0, next.spread + 1)}/9`,
          gameVersion: GAME_VERSION,
          playedTime: Math.round((Date.now() - startedAt) / 1000),
        },
      });
    } catch (err) {
      const known = sdkError(err);
      warnLog('progress:save-failed', { code: known?.code, spread: next.spread, message: String(err?.message || err) });
    }
  }
  flushing = false;
}

// ---- 通用小 KV（关注解锁这类标记）-------------------------------------------------------------------------
// 按环境挑后端：星匣宿主 → sdk.storage（平台能力，落云）；小红书容器 → 容器 Storage；纯网页 → localStorage。
// 注意：星匣宿主下绝不会走 localStorage，解锁状态一律落在平台存储里。
const LS_PREFIX = 'sl:book:';

function localStore() {
  try { return window.localStorage || null; } catch { return null; }
}

/** 读一个标记；读不到 / 读失败都返回 null（调用方自己决定默认值）。 */
export async function kvGet(key) {
  if (ready) {
    try {
      const { value } = await platformSdk.storage.get({ key });
      return value ?? null;
    } catch (err) {
      warnLog('kv:get-failed', { key, message: String(err?.message || err) });
      return null;
    }
  }
  const mt = window.xhs && window.xhs.miniTool;
  if (mt && typeof mt.getStorage === 'function') {
    try {
      const res = await mt.getStorage({ key });
      return res && typeof res.data === 'string' ? JSON.parse(res.data) : null;
    } catch { return null; }
  }
  const ls = localStore();
  try { const raw = ls && ls.getItem(LS_PREFIX + key); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** 写一个标记；写不进去返回 false，不抛。 */
export async function kvSet(key, value) {
  if (ready) {
    try {
      await platformSdk.storage.set({ key, value });
      return true;
    } catch (err) {
      warnLog('kv:set-failed', { key, message: String(err?.message || err) });
      return false;
    }
  }
  const mt = window.xhs && window.xhs.miniTool;
  if (mt && typeof mt.setStorage === 'function') {
    try { await mt.setStorage({ key, data: JSON.stringify(value) }); return true; } catch { return false; }
  }
  const ls = localStore();
  try {
    if (!ls) return false;
    ls.setItem(LS_PREFIX + key, JSON.stringify(value));
    return true;
  } catch { return false; }
}

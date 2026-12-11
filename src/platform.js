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

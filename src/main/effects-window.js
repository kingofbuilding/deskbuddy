'use strict';

/**
 * 全屏特效覆盖层（主进程）。
 *
 * 设计原则：
 *  - 独立透明窗口铺满所有显示器的联合包围盒；
 *  - setIgnoreMouseEvents(true)：完全点击穿透；
 *  - focusable: false + showInactive()：永不抢焦点；
 *  - 特效结束后自动隐藏并清理 current 状态，防止残留锚点推送。
 */

const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('node:path');

const RENDERER_DIR = path.join(__dirname, '..', 'renderer');
const OVERLAY_HTML = path.join(RENDERER_DIR, 'effects-overlay.html');
const { DURATIONS } = require('../renderer/effects.js');

/** @type {BrowserWindow|null} */
let overlay = null;
let hideTimer = null;
let pending = null;
let ready = false;
let current = null;
let onPresent = null;
let readyListenerBound = false;

function relativeFrame(frame, bounds) {
  if (!frame || !frame.anchor) return {};
  const a = frame.anchor;
  return {
    startedAt: frame.startedAt,
    anchor: {
      hand: { x: a.hand.x - bounds.x, y: a.hand.y - bounds.y },
      impact: { x: a.impact.x - bounds.x, y: a.impact.y - bounds.y },
      body: {
        x: a.body.x - bounds.x,
        y: a.body.y - bounds.y,
        width: a.body.width,
        height: a.body.height
      }
    }
  };
}

/** 所有显示器的联合包围盒 */
function unionBounds() {
  const displays = screen.getAllDisplays();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const display of displays) {
    const b = display.bounds;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  if (!Number.isFinite(minX)) {
    return screen.getPrimaryDisplay().bounds;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function bindReadyIpc() {
  if (readyListenerBound) return;
  readyListenerBound = true;
  ipcMain.on('overlay:ready', (event) => {
    if (!overlay || overlay.isDestroyed() || event.sender.id !== overlay.webContents.id) return;
    ready = true;
    if (pending) deliver(overlay);
  });
}

function ensureOverlay() {
  if (overlay && !overlay.isDestroyed()) return overlay;
  bindReadyIpc();

  overlay = new BrowserWindow({
    width: 800,
    height: 600,
    x: 0,
    y: 0,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    show: false,
    enableLargerThanScreen: true,
    title: 'DeskBuddy FX',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'overlay-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
      devTools: false
    }
  });

  overlay.setIgnoreMouseEvents(true, { forward: false });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setBounds(unionBounds());
  overlay.loadFile(OVERLAY_HTML);

  overlay.webContents.on('did-finish-load', () => {
    ready = true;
    if (pending) deliver(overlay);
  });

  overlay.on('closed', () => {
    overlay = null;
    ready = false;
    pending = null;
    current = null;
  });

  return overlay;
}

/**
 * 播放全屏特效。
 * @param {string} name slash | crack | confetti | reminder
 * @param {string} [holder] 持有者标识（与宠物窗口状态机同步）
 */
function play(name, holder, kind, frame) {
  if (!Object.prototype.hasOwnProperty.call(DURATIONS, name)) {
    return { ok: false, error: 'bad_name' };
  }

  const win = ensureOverlay();
  const bounds = unionBounds();
  try {
    win.setBounds(bounds);
  } catch (_) {
    /* 窗口可能在销毁边缘 */
  }

  const duration = DURATIONS[name];
  pending = Object.assign(
    {
      name,
      holder: holder || '',
      duration,
      kind: kind === 'break' ? 'break' : 'focus_done',
      bounds
    },
    relativeFrame(frame, bounds)
  );

  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }

  if (ready) deliver(win);
  return { ok: true, duration };
}

function deliver(win) {
  if (!pending || win.isDestroyed()) return;
  const payload = pending;
  current = { name: payload.name, holder: payload.holder };
  pending = null;
  if (!win.isVisible()) win.showInactive();
  win.webContents.send('overlay:play', payload);
  if (onPresent) onPresent();

  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    hideTimer = null;
    current = null;
    if (overlay && !overlay.isDestroyed() && overlay.isVisible()) {
      overlay.hide();
    }
  }, payload.duration + 300);
}

function hide() {
  pending = null;
  current = null;
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  if (overlay && !overlay.isDestroyed() && overlay.isVisible()) {
    overlay.hide();
  }
}

function destroy() {
  hide();
  if (overlay && !overlay.isDestroyed()) {
    overlay.destroy();
  }
  overlay = null;
}

function isAlive() {
  return Boolean(overlay && !overlay.isDestroyed());
}

function getWindow() {
  return overlay;
}

function updateAnchor(frame) {
  if (
    !frame ||
    !current ||
    frame.name !== current.name ||
    frame.holder !== current.holder ||
    !overlay ||
    overlay.isDestroyed()
  ) {
    return;
  }
  overlay.webContents.send(
    'overlay:anchor',
    Object.assign({ name: frame.name, holder: frame.holder }, relativeFrame(frame, overlay.getBounds()))
  );
}

module.exports = {
  play,
  hide,
  destroy,
  isAlive,
  getWindow,
  DURATIONS,
  updateAnchor,
  setOnPresent: (callback) => {
    onPresent = callback;
  }
};

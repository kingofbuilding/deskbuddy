'use strict';

/**
 * 窗口管理（主进程）。
 *
 * 职责：
 *  - 无边框、透明、置顶、可拖动的桌宠窗口，按不透明轮廓贴边限制。
 *  - 子面板（任务 / 专注 / 设置 / 陪伴）独立窗口，聚焦显示、失焦隐藏。
 *  - 任务栏常驻控制窗（独立承载任务栏蓝鲸图标与找回入口）。
 *  - 所有位置与尺寸夹取到目标显示器工作区，支持启动时还原自定义缩放比例。
 */

const { BrowserWindow, screen, nativeImage } = require('electron');
const path = require('node:path');

const RENDERER_DIR = path.join(__dirname, '..', 'renderer');
const PRELOAD = path.join(__dirname, '..', 'preload', 'preload.js');

// 宠物本体可以缩放，所以窗口留足空间给气泡和特效
const PET_WINDOW = { width: 320, height: 380 };

const PANEL_SIZE = {
  tasks: { width: 380, height: 520 },
  focus: { width: 380, height: 540 },
  settings: { width: 380, height: 560 },
  companion: { width: 360, height: 460 }
};

function scaledPetSize(scale) {
  const numeric = typeof scale === 'number' && Number.isFinite(scale) ? scale : 1;
  const clamped = Math.min(1.6, Math.max(0.75, numeric));
  return {
    width: Math.round(PET_WINDOW.width * clamped),
    height: Math.round(PET_WINDOW.height * clamped)
  };
}

function clampToWorkArea(x, y, width, height, display) {
  const area = (display || screen.getPrimaryDisplay()).workArea;
  const minX = area.x;
  const maxX = area.x + area.width - width;
  const minY = area.y;
  const maxY = area.y + area.height - height;
  return {
    x: Math.min(Math.max(Math.round(x), minX), Math.max(minX, maxX)),
    y: Math.min(Math.max(Math.round(y), minY), Math.max(minY, maxY))
  };
}

function defaultPetPosition(width, height) {
  const area = screen.getPrimaryDisplay().workArea;
  return clampToWorkArea(
    area.x + area.width - width - 24,
    area.y + area.height - height - 24,
    width,
    height
  );
}

let silhouette = null;

function petShape(width, height) {
  if (!silhouette) {
    const image = nativeImage.createFromPath(path.join(RENDERER_DIR, 'assets', 'girl-idle.png'));
    const size = image.getSize();
    const pixels = image.toBitmap();
    if (!size.width || !size.height || !pixels.length) {
      silhouette = { left: 0.15, top: 0.08, right: 0.85, bottom: 0.96, ratio: 1 };
    } else {
      let left = size.width;
      let top = size.height;
      let right = 0;
      let bottom = 0;
      for (let y = 0; y < size.height; y += 1) {
        for (let x = 0; x < size.width; x += 1) {
          if (pixels[(y * size.width + x) * 4 + 3] > 20) {
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x + 1);
            bottom = Math.max(bottom, y + 1);
          }
        }
      }
      if (right <= left || bottom <= top) {
        silhouette = { left: 0, top: 0, right: 1, bottom: 1, ratio: size.width / size.height };
      } else {
        silhouette = {
          left: left / size.width,
          top: top / size.height,
          right: right / size.width,
          bottom: bottom / size.height,
          ratio: size.width / size.height
        };
      }
    }
  }
  const actor = (176 * width) / PET_WINDOW.width;
  const fitW = Math.min(actor, actor * silhouette.ratio);
  const fitH = Math.min(actor, actor / silhouette.ratio);
  const x = (width - fitW) / 2;
  const y = height - 6 - actor + (actor - fitH) / 2;
  return {
    left: x + fitW * silhouette.left,
    top: y + fitH * silhouette.top,
    right: x + fitW * silhouette.right,
    bottom: y + fitH * silhouette.bottom
  };
}

function clampPetToWorkArea(x, y, width, height, display) {
  const area = (display || screen.getPrimaryDisplay()).workArea;
  const shape = petShape(width, height);
  return {
    x: Math.round(Math.min(Math.max(x, area.x - shape.left), area.x + area.width - shape.right)),
    y: Math.round(Math.min(Math.max(y, area.y - shape.top), area.y + area.height - shape.bottom))
  };
}

/** 确保保存的位置仍落在某块屏幕上（显示器拔插后） */
function ensureOnScreen(saved, width, height) {
  if (!saved || typeof saved.x !== 'number' || typeof saved.y !== 'number') {
    return defaultPetPosition(width, height);
  }
  const displays = screen.getAllDisplays();
  const inside = displays.some((display) => {
    const a = display.workArea;
    return (
      saved.x + width > a.x + 40 &&
      saved.x < a.x + a.width - 40 &&
      saved.y + height > a.y + 40 &&
      saved.y < a.y + a.height - 40
    );
  });
  if (!inside) return defaultPetPosition(width, height);
  const matched = screen.getDisplayMatching({ x: saved.x, y: saved.y, width, height });
  return clampPetToWorkArea(saved.x, saved.y, width, height, matched);
}

function baseWebPreferences() {
  return {
    preload: PRELOAD,
    contextIsolation: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    experimentalFeatures: false,
    spellcheck: false,
    devTools: process.argv.includes('--dev'),
    backgroundThrottling: false
  };
}

function createPetWindow(options) {
  const opts = options || {};
  const size = scaledPetSize(opts.scale);
  const initial = ensureOnScreen(opts.position, size.width, size.height);

  const win = new BrowserWindow({
    width: size.width,
    height: size.height,
    x: initial.x,
    y: initial.y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: true,
    minimizable: true,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: opts.alwaysOnTop !== false,
    focusable: true,
    show: false,
    title: '别摸鱼 · NoSlacking',
    icon: path.join(RENDERER_DIR, 'assets', 'tray.ico'),
    webPreferences: baseWebPreferences()
  });

  // 需要“浮在其他应用之上”，但不主动抢夺键盘焦点
  win.setAlwaysOnTop(opts.alwaysOnTop !== false, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });

  win.loadFile(path.join(RENDERER_DIR, 'index.html'));

  win.once('ready-to-show', () => {
    win.showInactive();
  });

  return win;
}

function createPanelWindow(kind, options) {
  const opts = options || {};
  const size = PANEL_SIZE[kind] || PANEL_SIZE.tasks;
  const anchor = opts.anchor || defaultPetPosition(PET_WINDOW.width, PET_WINDOW.height);
  const anchorHeight = opts.anchorHeight || PET_WINDOW.height;

  // 面板贴着宠物左侧展开，并保证在屏幕内
  const preferredX = anchor.x - size.width - 8;
  const preferredY = anchor.y + anchorHeight - size.height;
  const pos = clampToWorkArea(preferredX, preferredY, size.width, size.height, opts.display);

  const win = new BrowserWindow({
    width: size.width,
    height: size.height,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: opts.alwaysOnTop !== false,
    show: false,
    title: 'DeskBuddy - ' + kind,
    webPreferences: baseWebPreferences()
  });

  win.setAlwaysOnTop(opts.alwaysOnTop !== false, 'screen-saver');
  win.loadFile(path.join(RENDERER_DIR, 'index.html'), { query: { panel: kind } });

  return win;
}

/** 根据宠物窗口位置重新摆放面板窗口 */
function positionPanelNear(panelWin, petWin) {
  if (!panelWin || panelWin.isDestroyed() || !petWin || petWin.isDestroyed()) return;
  const petBounds = petWin.getBounds();
  const [width, height] = panelWin.getSize();
  const display = screen.getDisplayMatching(petBounds);
  const preferredX = petBounds.x - width - 8;
  const preferredY = petBounds.y + petBounds.height - height;
  const pos = clampToWorkArea(preferredX, preferredY, width, height, display);
  panelWin.setPosition(pos.x, pos.y, false);
}

function createTaskbarWindow() {
  const win = new BrowserWindow({
    width: 350,
    height: 280,
    useContentSize: true,
    show: false,
    frame: true,
    transparent: false,
    backgroundColor: '#fbfdff',
    resizable: false,
    maximizable: false,
    minimizable: true,
    skipTaskbar: false,
    title: '别摸鱼 · 鱼鱼桌宠',
    icon: path.join(RENDERER_DIR, 'assets', 'tray.ico'),
    webPreferences: baseWebPreferences()
  });
  win.loadFile(path.join(RENDERER_DIR, 'taskbar.html'));
  return win;
}

module.exports = {
  PET_WINDOW,
  PANEL_SIZE,
  RENDERER_DIR,
  scaledPetSize,
  clampToWorkArea,
  clampPetToWorkArea,
  petShape,
  defaultPetPosition,
  ensureOnScreen,
  createPetWindow,
  createPanelWindow,
  createTaskbarWindow,
  positionPanelNear
};

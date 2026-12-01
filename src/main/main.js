'use strict';

/**
 * Electron 主进程入口与生命周期编排器。
 *
 * 职责拆分：
 *  - storage.js          本地原子存储与损坏恢复
 *  - pet-window.js       桌宠 / 面板 / 任务栏窗口创建与边界夹取
 *  - pet-visits.js       全桌面游走与主动来访动画
 *  - effects-window.js   全屏穿透特效覆盖层
 *  - tray.js             系统托盘与桌面找回快捷方式
 *  - activity-service.js 前台活动采样、娱乐督促与游走调度
 *  - ipc-handlers.js     白名单 IPC 路由与参数校验
 */

const path = require('node:path');
const fs = require('node:fs');

const {
  app,
  BrowserWindow,
  shell,
  screen,
  dialog,
  globalShortcut
} = require('electron');

const {
  APP_USER_MODEL_ID,
  MAIN_MESSAGE_CHANNEL,
  POINTER_POLL_INTERVAL_MS
} = require('./constants.js');
const { createStore } = require('./storage.js');
const windows = require('./pet-window.js');
const selftest = require('./selftest.js');
const fxOverlay = require('./effects-window.js');
const settingsCore = require('../renderer/core/settings.js');
const { createWindowsActivity } = require('./windows-activity.js');
const { createPetVisits } = require('./pet-visits.js');
const { createTrayManager, buildRecoveryLaunchArguments, createRecoveryShortcut } = require('./tray.js');
const { createActivityService } = require('./activity-service.js');
const { registerIpcHandlers } = require('./ipc-handlers.js');

const ARGV = new Set(process.argv.slice(1));
const IS_DEV = ARGV.has('--dev');
const SMOKE = ARGV.has('--smoke');
const REMINDER_TEST = ARGV.has('--reminder-test');
const BREAK_TEST = ARGV.has('--break-test');
const IS_AUTOMATED = [...ARGV].some((arg) => arg === '--smoke' || /-test(?:=|$)/.test(arg));

function getRestartPhase() {
  for (const arg of ARGV) {
    if (arg.startsWith('--restart-test=')) return arg.split('=')[1];
  }
  return null;
}
const RESTART_PHASE = getRestartPhase();

/** @type {ReturnType<typeof createStore>|null} */
let store = null;
/** @type {BrowserWindow|null} */
let petWindow = null;
/** @type {BrowserWindow|null} */
let taskbarWindow = null;
let popupHome = null;
/** @type {Map<string, BrowserWindow>} */
const panels = new Map();
let isQuitting = false;
let lastSnapshot = null;
let recallShortcut = false;
let bossKeyShortcut = false;
let pendingRecovery = false;

function userDataDir() {
  return app.getPath('userData');
}

function ensureStore() {
  if (!store) store = createStore({ dir: userDataDir() });
  return store;
}

const activityMonitor = createWindowsActivity({
  getTempDir: () => path.join(userDataDir(), 'native-cache')
});

const visits = createPetVisits({
  screen,
  getWindow: () => petWindow,
  getShape: windows.petShape,
  onMotion: (motion) => {
    if (petWindow && !petWindow.isDestroyed()) {
      petWindow.webContents.send(MAIN_MESSAGE_CHANNEL, {
        channel: 'pet:state',
        payload: { motion }
      });
    }
  }
});

const activityService = createActivityService({
  activityMonitor,
  visits,
  getPetWindow: () => petWindow,
  getLastSnapshot: () => lastSnapshot,
  isQuitting: () => isQuitting,
  forwardToPet
});

const trayManager = createTrayManager({
  userDataDir,
  getPetWindow: () => petWindow,
  togglePetVisibility,
  recoverPet,
  resetPetPosition,
  openPanel,
  showPet,
  forwardToPet,
  demoPetEffect,
  openDataFolder,
  quitApp
});

/* ------------------------------------------------------------------ *
 * 安全加固
 * ------------------------------------------------------------------ */

app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  contents.on('will-navigate', (event, url) => {
    const allowed = url.startsWith('file://') || url.startsWith('devtools://');
    if (!allowed) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    }
  });

  contents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
});

/* ------------------------------------------------------------------ *
 * 窗口控制与状态桥接
 * ------------------------------------------------------------------ */

function broadcast(channel, payload) {
  const message = { channel, payload };
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send(MAIN_MESSAGE_CHANNEL, message);
    }
  }
}

function forwardToPet(action) {
  if (!petWindow || petWindow.isDestroyed()) return { ok: false, error: 'pet_window_missing' };
  petWindow.webContents.send(MAIN_MESSAGE_CHANNEL, { channel: 'app:action', payload: action });
  return { ok: true };
}

function currentPetPosition() {
  if (!petWindow || petWindow.isDestroyed()) return null;
  const visitHome = visits.homePosition();
  if (visitHome) return visitHome;
  if (popupHome) return { x: popupHome.x, y: popupHome.y };
  const [x, y] = petWindow.getPosition();
  return { x, y };
}

function persistCurrentPetPosition() {
  if (!store || !petWindow || petWindow.isDestroyed()) return;
  const position = currentPetPosition();
  if (!position) return;
  const existing = store.loadOne('settings');
  const merged = settingsCore.normalizeSettings(
    Object.assign({}, existing || {}, { petPosition: position })
  );
  store.saveOne('settings', merged);
}

function fitPetPopup(visible) {
  if (!petWindow || petWindow.isDestroyed()) return;
  if (!visible) {
    if (popupHome) {
      const home = popupHome;
      popupHome = null;
      petWindow.setPosition(home.x, home.y, false);
    }
    return;
  }
  if (popupHome || visits.homePosition()) return;
  const bounds = petWindow.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const target = windows.clampToWorkArea(bounds.x, bounds.y, bounds.width, bounds.height, display);
  if (target.x !== bounds.x || target.y !== bounds.y) {
    popupHome = { x: bounds.x, y: bounds.y };
    petWindow.setPosition(target.x, target.y, false);
  }
}

function createTaskbarEntry() {
  if (taskbarWindow && !taskbarWindow.isDestroyed()) return;
  taskbarWindow = windows.createTaskbarWindow();
  const win = taskbarWindow;
  win.once('ready-to-show', () => {
    win.showInactive();
    win.minimize();
  });
  win.on('restore', () => showPet());
  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.minimize();
    }
  });
  win.on('closed', () => {
    taskbarWindow = null;
  });
}

function createMainWindow(initialSettings) {
  petWindow = windows.createPetWindow({
    position: initialSettings && initialSettings.petPosition,
    scale: initialSettings && initialSettings.petScale,
    alwaysOnTop: !initialSettings || initialSettings.alwaysOnTop !== false
  });

  fxOverlay.setOnPresent(() => {
    if (petWindow && !petWindow.isDestroyed() && !petWindow.isMinimized()) {
      petWindow.moveTop();
    }
  });

  // Windows 鼠标穿透转发偶尔中断；用原生光标位置定期刷新命中状态。
  const pointerWindow = petWindow;
  let wasInside = false;
  const pointerTimer = setInterval(() => {
    if (pointerWindow.isDestroyed() || !pointerWindow.isVisible() || pointerWindow.isMinimized()) return;
    const point = screen.getCursorScreenPoint();
    const b = pointerWindow.getBounds();
    const inside = point.x >= b.x && point.x < b.x + b.width && point.y >= b.y && point.y < b.y + b.height;
    if (inside || wasInside) {
      pointerWindow.webContents.send(MAIN_MESSAGE_CHANNEL, {
        channel: 'pet:pointer',
        payload: { x: point.x - b.x, y: point.y - b.y }
      });
    }
    wasInside = inside;
  }, POINTER_POLL_INTERVAL_MS);
  pointerTimer.unref();
  pointerWindow.once('closed', () => clearInterval(pointerTimer));

  petWindow.on('closed', () => {
    petWindow = null;
  });

  petWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      hidePet();
      trayManager.displayBalloon({
        iconType: 'info',
        title: '别摸鱼 · NoSlacking 还在运行',
        content: '鱼鱼已收起到任务栏。按 Ctrl+Alt+H 一键唤醒，或按 Ctrl+Alt+P 复原位置。'
      });
    }
  });

  const hidePanels = () => {
    for (const win of panels.values()) {
      if (!win.isDestroyed()) win.hide();
    }
  };

  petWindow.on('hide', hidePanels);
  petWindow.on('minimize', () => {
    hidePanels();
    fxOverlay.hide();
    activityService.clearVisitEscape();
    trayManager.refresh();
  });
  petWindow.on('restore', () => trayManager.refresh());
  petWindow.on('blur', () => {
    if (!petWindow.isDestroyed()) {
      petWindow.webContents.send(MAIN_MESSAGE_CHANNEL, {
        channel: 'pet:state',
        payload: { closeMenu: true }
      });
    }
  });

  petWindow.on('moved', () => {
    for (const win of panels.values()) {
      if (!win.isDestroyed() && win.isVisible()) windows.positionPanelNear(win, petWindow);
    }
  });

  return petWindow;
}

function openPanel(kind) {
  if (!Object.prototype.hasOwnProperty.call(windows.PANEL_SIZE, kind)) {
    return { ok: false, error: 'bad_kind' };
  }
  const existing = panels.get(kind);
  if (existing && !existing.isDestroyed()) {
    windows.positionPanelNear(existing, petWindow);
    existing.show();
    existing.focus();
    return { ok: true, reused: true };
  }

  const petBounds = petWindow && !petWindow.isDestroyed() ? petWindow.getBounds() : null;
  const win = windows.createPanelWindow(kind, {
    anchor: currentPetPosition() || undefined,
    anchorHeight: petBounds ? petBounds.height : windows.PET_WINDOW.height,
    alwaysOnTop: true
  });
  panels.set(kind, win);

  win.on('blur', () => {
    if (!win.isDestroyed() && !IS_DEV) win.hide();
  });
  win.on('closed', () => {
    panels.delete(kind);
    broadcast('pet:state', { panelClosed: kind });
  });

  win.webContents.once('did-finish-load', () => {
    if (lastSnapshot) {
      win.webContents.send(MAIN_MESSAGE_CHANNEL, { channel: 'app:snapshot', payload: lastSnapshot });
    }
    win.show();
    win.focus();
  });

  return { ok: true };
}

function closePanel(kind) {
  const win = panels.get(kind);
  if (!win) return { ok: false };
  if (!win.isDestroyed()) win.hide();
  return { ok: true };
}

function hidePet() {
  activityService.clearVisitEscape();
  visits.cancel(true);
  if (!petWindow || petWindow.isDestroyed()) return { ok: false };
  fxOverlay.hide();
  petWindow.minimize();
  if (taskbarWindow && !taskbarWindow.isDestroyed()) taskbarWindow.minimize();
  return { ok: true };
}

function showPet() {
  if (!petWindow || petWindow.isDestroyed()) {
    createMainWindow(store ? store.loadOne('settings') : null);
    return { ok: true, recreated: true };
  }
  if (petWindow.isMinimized()) petWindow.restore();
  petWindow.showInactive();
  return { ok: true };
}

function resetPetPosition() {
  if (!petWindow || petWindow.isDestroyed()) return { ok: false };
  visits.cancel(false);
  popupHome = null;
  const bounds = petWindow.getBounds();
  const pos = windows.defaultPetPosition(bounds.width, bounds.height);
  if (petWindow.isMinimized()) petWindow.restore();
  petWindow.setPosition(pos.x, pos.y, false);
  petWindow.showInactive();
  petWindow.moveTop();
  forwardToPet({ type: 'settings/update', patch: { petPosition: pos } });
  persistCurrentPetPosition();
  trayManager.refresh();
  return { ok: true, position: pos };
}

function recoverPet() {
  if (!petWindow || petWindow.isDestroyed()) {
    createMainWindow(store ? store.loadOne('settings') : null);
  }
  visits.cancel(false);
  fxOverlay.hide();
  activityService.clearVisitEscape();
  popupHome = null;

  const position = windows.defaultPetPosition(windows.PET_WINDOW.width, windows.PET_WINDOW.height);
  if (petWindow.isMinimized()) petWindow.restore();
  petWindow.setBounds(Object.assign({}, position, windows.PET_WINDOW), false);
  petWindow.showInactive();
  petWindow.moveTop();

  forwardToPet({ type: 'settings/update', patch: { petScale: 1, petPosition: position } });
  petWindow.webContents.send(MAIN_MESSAGE_CHANNEL, {
    channel: 'pet:state',
    payload: { recoveredPet: true }
  });
  forwardToPet({ type: 'pet/wave' });
  trayManager.refresh();
  return { ok: true };
}

function togglePetVisibility() {
  if (petWindow && !petWindow.isDestroyed() && petWindow.isVisible() && !petWindow.isMinimized()) {
    hidePet();
  } else {
    showPet();
  }
  trayManager.refresh();
}

function openDataFolder() {
  const dir = userDataDir();
  shell.openPath(dir).then((error) => {
    if (error) dialog.showErrorBox('无法打开数据目录', error);
  });
}

function demoPetEffect(name) {
  showPet();
  return forwardToPet({ type: 'effect/play', name, manual: true });
}

function screenActorFrame(frame) {
  if (!frame || !frame.anchor || !petWindow || petWindow.isDestroyed()) return undefined;
  const a = frame.anchor;
  for (const point of [a.hand, a.impact, a.body]) {
    if (
      !point ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y) ||
      Math.abs(point.x) > 10000 ||
      Math.abs(point.y) > 10000
    ) {
      return undefined;
    }
  }
  if (
    !Number.isFinite(a.body.width) ||
    !Number.isFinite(a.body.height) ||
    a.body.width <= 0 ||
    a.body.height <= 0 ||
    a.body.width > 2000 ||
    a.body.height > 2000
  ) {
    return undefined;
  }
  const b = petWindow.getBounds();
  return {
    name: frame.name,
    holder: typeof frame.holder === 'string' ? frame.holder : '',
    startedAt: frame.startedAt,
    anchor: {
      hand: { x: b.x + a.hand.x, y: b.y + a.hand.y },
      impact: { x: b.x + a.impact.x, y: b.y + a.impact.y },
      body: { x: b.x + a.body.x, y: b.y + a.body.y, width: a.body.width, height: a.body.height }
    }
  };
}

function playFullscreenEffect(name, holder, kind, frame) {
  try {
    if (!petWindow || petWindow.isDestroyed() || petWindow.isMinimized()) {
      return { ok: false, error: 'pet_minimized' };
    }
    const result = fxOverlay.play(name, holder, kind, screenActorFrame(frame));
    petWindow.moveTop();
    return result;
  } catch (error) {
    process.stderr.write('[DeskBuddy] 全屏特效播放失败: ' + ((error && error.message) || error) + '\n');
    return { ok: false, error: 'overlay_exception' };
  }
}

function broadcastToPanels(snapshot) {
  lastSnapshot = snapshot;
  if (visits.kind() === 'wander' && !activityService.mayWander(snapshot)) {
    visits.cancel(true);
  }
  if (pendingRecovery) {
    pendingRecovery = false;
    setImmediate(recoverPet);
  }
  for (const win of panels.values()) {
    if (!win.isDestroyed()) {
      win.webContents.send(MAIN_MESSAGE_CHANNEL, { channel: 'app:snapshot', payload: snapshot });
    }
  }
}

function quitApp() {
  isQuitting = true;
  app.quit();
}

function applyLaunchAtLogin(enabled) {
  // 只在打包后启用，开发环境注册自启会指向 electron.exe，容易造成困扰
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: Boolean(enabled), args: ['--hidden'] });
}

/* ------------------------------------------------------------------ *
 * 启动与生命周期
 * ------------------------------------------------------------------ */

function bootstrap() {
  pendingRecovery = ARGV.has('--recover-pet');
  if (process.platform === 'win32') app.setAppUserModelId(APP_USER_MODEL_ID);

  const loaded = ensureStore().loadAll();
  const settings = settingsCore.normalizeSettings(loaded.settings);
  activityService.setInitialSettings(settings);

  createMainWindow(settings);
  createTaskbarEntry();
  trayManager.init();
  createRecoveryShortcut(app, userDataDir(), IS_AUTOMATED);

  registerIpcHandlers({
    isDev: IS_DEV,
    windows,
    visits,
    fxOverlay,
    trayManager,
    activityService,
    userDataDir,
    ensureStore,
    getPetWindow: () => petWindow,
    getTaskbarWindow: () => taskbarWindow,
    getLastSnapshot: () => lastSnapshot,
    hasRecallShortcut: () => recallShortcut,
    hasBossKeyShortcut: () => bossKeyShortcut,
    currentPetPosition,
    persistCurrentPetPosition,
    clearPopupHome: () => {
      popupHome = null;
    },
    fitPetPopup,
    openPanel,
    closePanel,
    hidePet,
    showPet,
    recoverPet,
    openDataFolder,
    forwardToPet,
    broadcastToPanels,
    screenActorFrame,
    playFullscreenEffect,
    applyLaunchAtLogin,
    quitApp
  });

  activityService.bindPowerEvents(() => {
    visits.cancel(true);
    fxOverlay.hide();
  });

  applyLaunchAtLogin(settings.launchAtLogin);
  if (!recallShortcut) {
    recallShortcut = globalShortcut.register('CommandOrControl+Alt+P', recoverPet);
  }
  if (!bossKeyShortcut) {
    bossKeyShortcut = globalShortcut.register('CommandOrControl+Alt+H', togglePetVisibility);
  }
  if (process.platform === 'win32') {
    app.setUserTasks([
      {
        program: process.execPath,
        arguments: buildRecoveryLaunchArguments(app, userDataDir()),
        iconPath: process.execPath,
        iconIndex: 0,
        title: '找回桌宠',
        description: '恢复桌宠的正常大小和默认位置'
      }
    ]);
  }
  activityService.start(IS_AUTOMATED);

  if (loaded.issues.length > 0) {
    petWindow.webContents.once('did-finish-load', () => {
      broadcast('pet:state', { recoveredIssues: loaded.issues });
    });
  }
}

// 单实例锁
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, args) => {
    if (args.includes('--recover-pet')) recoverPet();
    else showPet();
    if (petWindow && !petWindow.isDestroyed()) {
      petWindow.show();
      petWindow.focus();
    }
  });

  if (process.env.DESKBUDDY_COMPAT === '1') {
    app.commandLine.appendSwitch('no-sandbox');
    app.commandLine.appendSwitch('disable-gpu');
  }

  app.commandLine.appendSwitch('enable-transparent-visuals');
  app.disableHardwareAcceleration();

  app.whenReady().then(() => {
    bootstrap();
    runAutomatedHookIfRequested();
  }).catch((error) => {
    dialog.showErrorBox('DeskBuddy 启动失败', String((error && error.stack) || error));
    app.exit(1);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) bootstrap();
    else showPet();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('before-quit', () => {
    activityService.dispose();
    persistCurrentPetPosition();
    visits.dispose();
    fxOverlay.destroy();
  });

  app.on('will-quit', () => {
    if (recallShortcut) globalShortcut.unregister('CommandOrControl+Alt+P');
    if (bossKeyShortcut) globalShortcut.unregister('CommandOrControl+Alt+H');
    trayManager.destroy();
  });
}

/* ------------------------------------------------------------------ *
 * 自动化验收钩子（仅在命令行携带测试标志时加载）
 * ------------------------------------------------------------------ */

function runAutomatedHookIfRequested() {
  if (SMOKE) runSmokeCheck();
  if (RESTART_PHASE) runPhaseScript('../../scripts/restart-phase.js', 'runPhase', {
    app,
    BrowserWindow,
    ipcMain: require('electron').ipcMain,
    store,
    petWindow,
    settingsCore
  });
  if (REMINDER_TEST) runPhaseScript('../../scripts/reminder-phase.js', 'run', { app, petWindow, store });
  if (BREAK_TEST) runPhaseScript('../../scripts/break-phase.js', 'run', { app, petWindow, store });
  if (ARGV.has('--initiative-test')) {
    require('../../scripts/initiative-phase.js').run({ app, petWindow, openPanel, panels });
  }
  if (ARGV.has('--actor-test')) {
    require('../../scripts/actor-phase.js').run({
      app,
      petWindow,
      getFxWindow: () => fxOverlay.getWindow(),
      recoverPet
    });
  }
  if (ARGV.has('--usability-test')) {
    require('../../scripts/usability-phase.js').run({ app, petWindow, taskbarWindow });
  }
  if (ARGV.has('--autonomy-test')) {
    require('../../scripts/autonomy-phase.js').run({
      app,
      petWindow,
      getFxWindow: () => fxOverlay.getWindow()
    });
  }
}

async function runPhaseScript(modulePath, methodName, context) {
  try {
    const phaseModule = require(modulePath);
    await phaseModule[methodName](context);
  } catch (error) {
    process.stdout.write('PHASE_RESULT=FAIL reason=' + ((error && error.message) || error) + '\n');
    app.exit(1);
  }
}

async function runSmokeCheck() {
  const report = await selftest.runSelfTest({
    petWindow,
    openPanel,
    panels,
    store,
    userDataDir: userDataDir(),
    getFxWindow: () => fxOverlay.getWindow()
  });

  const failed = report.failed;
  const full = {
    at: new Date().toISOString(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    passed: report.passed,
    failed,
    results: report.results
  };

  const reportPath = path.join(userDataDir(), 'smoke-report.json');
  try {
    fs.writeFileSync(reportPath, JSON.stringify(full, null, 2));
  } catch (_) {
    /* 报告写失败不影响结论 */
  }

  process.stdout.write('SMOKE_REPORT_PATH=' + reportPath + '\n');
  process.stdout.write('SMOKE_RESULT=' + (failed === 0 ? 'PASS' : 'FAIL') + '\n');
  for (const item of report.results) {
    process.stdout.write(
      (item.ok ? '  [PASS] ' : '  [FAIL] ') + item.name + (item.detail ? ' :: ' + item.detail : '') + '\n'
    );
  }

  setTimeout(() => app.exit(failed === 0 ? 0 : 1), 250);
}

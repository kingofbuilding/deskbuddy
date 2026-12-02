'use strict';

/**
 * 主进程 IPC 路由注册表。
 *
 * 所有来自渲染进程的调用都在此集中校验参数与发送者身份。
 */

const { app, BrowserWindow, dialog, ipcMain, screen } = require('electron');
const backup = require('./backup.js');
const settingsCore = require('../renderer/core/settings.js');
const tasksCore = require('../renderer/core/tasks.js');

function sanitizeTasks(input) {
  const issues = [];
  const tasks = tasksCore.normalizeTasks(input, issues);
  return { tasks, issues };
}

function sanitizeSettings(input) {
  const issues = [];
  const settings = settingsCore.normalizeSettings(input, issues);
  return { settings, issues };
}

function registerIpcHandlers(ctx) {
  let dragOrigin = null;

  function isFromPetWindow(event) {
    const petWindow = ctx.getPetWindow();
    return Boolean(petWindow && !petWindow.isDestroyed() && event.sender.id === petWindow.webContents.id);
  }

  ipcMain.handle('app:info', () => {
    const taskbar = ctx.getTaskbarWindow();
    return {
      recallShortcut: ctx.hasRecallShortcut(),
      bossKeyShortcut: ctx.hasBossKeyShortcut(),
      tray: ctx.trayManager.getStatus(),
      taskbar:
        taskbar && !taskbar.isDestroyed()
          ? { ready: true, minimized: taskbar.isMinimized(), title: taskbar.getTitle() }
          : { ready: false },
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      platform: process.platform,
      dataDir: ctx.userDataDir(),
      dev: ctx.isDev
    };
  });

  ipcMain.handle('data:load', () => {
    const store = ctx.ensureStore();
    const loaded = store.loadAll();
    const tasks = sanitizeTasks(loaded.tasks);
    const settings = sanitizeSettings(loaded.settings);

    const issues = loaded.issues.slice();
    for (const issue of tasks.issues) issues.push({ kind: 'tasks', level: 'warn', message: issue });
    for (const issue of settings.issues) issues.push({ kind: 'settings', level: 'warn', message: issue });

    const session = loaded.session && typeof loaded.session === 'object' ? loaded.session : null;
    return {
      ok: true,
      tasks: tasks.tasks,
      settings: settings.settings,
      session,
      issues
    };
  });

  ipcMain.handle('data:save-tasks', (_event, payload) => {
    const store = ctx.ensureStore();
    const sanitized = sanitizeTasks(payload);
    const saved = store.saveOne('tasks', sanitized.tasks);
    return saved.ok
      ? { ok: true, tasks: sanitized.tasks }
      : { ok: false, error: saved.error, tasks: sanitized.tasks };
  });

  ipcMain.handle('data:save-settings', (_event, payload) => {
    const store = ctx.ensureStore();
    const sanitized = sanitizeSettings(payload);

    // 记住宠物位置，方便下次启动还原
    const position = ctx.currentPetPosition();
    if (position) sanitized.settings.petPosition = position;

    const saved = store.saveOne('settings', sanitized.settings);
    const petWindow = ctx.getPetWindow();
    if (petWindow && !petWindow.isDestroyed()) {
      petWindow.setAlwaysOnTop(sanitized.settings.alwaysOnTop, 'screen-saver');
    }
    ctx.applyLaunchAtLogin(sanitized.settings.launchAtLogin);
    ctx.trayManager.refresh();

    return saved.ok
      ? { ok: true, settings: sanitized.settings }
      : { ok: false, error: saved.error, settings: sanitized.settings };
  });

  ipcMain.handle('data:save-session', (_event, payload) => {
    const store = ctx.ensureStore();
    const session = payload && typeof payload === 'object' ? payload : {};
    const saved = store.saveOne('session', session);
    return saved.ok ? { ok: true } : { ok: false, error: saved.error };
  });

  ipcMain.handle('backup:export', (event, data) => {
    if (!isFromPetWindow(event)) return { ok: false };
    try {
      const position = ctx.currentPetPosition();
      if (position) data.settings.petPosition = position;
      return backup.exportBackup(dialog, BrowserWindow.getFocusedWindow() || ctx.getPetWindow(), ctx.ensureStore(), data);
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('backup:restore', (event) => {
    if (!isFromPetWindow(event)) return { ok: false };
    const pet = ctx.getPetWindow();
    let result;
    try {
      result = backup.restoreBackup(dialog, BrowserWindow.getFocusedWindow() || pet, ctx.ensureStore());
    } catch (error) {
      return { ok: false, error: error.message };
    }
    if (!result.ok) return result;
    const settings = result.data.settings;
    try {
      ctx.visits.cancel(false);
      ctx.clearPopupHome();
      ctx.activityService.clearVisitEscape();
      ctx.fxOverlay.hide();
      const size = ctx.windows.scaledPetSize(settings.petScale);
      const position = ctx.windows.ensureOnScreen(settings.petPosition, size.width, size.height);
      pet.setBounds({ ...position, ...size }, false);
      pet.setAlwaysOnTop(settings.alwaysOnTop, 'screen-saver');
      ctx.applyLaunchAtLogin(settings.launchAtLogin);
      ctx.trayManager.refresh();
    } catch (error) {
      result.warning = '数据已恢复，部分桌面设置需要重启后生效：' + error.message;
    }
    return result;
  });

  ipcMain.handle('window:drag-start', () => {
    const petWindow = ctx.getPetWindow();
    if (!petWindow || petWindow.isDestroyed()) return { ok: false };
    ctx.visits.cancel(false);
    ctx.clearPopupHome();
    ctx.activityService.clearVisitEscape();
    const [x, y] = petWindow.getPosition();
    dragOrigin = { x, y, startedAt: Date.now() };
    return { ok: true };
  });

  ipcMain.handle('window:drag-move', (_event, payload) => {
    const petWindow = ctx.getPetWindow();
    if (!petWindow || petWindow.isDestroyed() || !dragOrigin) return { ok: false };
    const dx = Number(payload && payload.dx);
    const dy = Number(payload && payload.dy);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { ok: false };
    if (Math.abs(dx) > 4000 || Math.abs(dy) > 4000) return { ok: false };

    const bounds = petWindow.getBounds();
    const display = screen.getDisplayMatching(bounds);
    const target = ctx.windows.clampPetToWorkArea(
      dragOrigin.x + dx,
      dragOrigin.y + dy,
      bounds.width,
      bounds.height,
      display
    );
    petWindow.setPosition(target.x, target.y, false);
    return { ok: true, position: target };
  });

  ipcMain.handle('window:drag-end', () => {
    dragOrigin = null;
    ctx.persistCurrentPetPosition();
    return { ok: true, position: ctx.currentPetPosition() };
  });

  ipcMain.handle('window:position', () => ctx.currentPetPosition());

  ipcMain.handle('window:always-on-top', (_event, on) => {
    const petWindow = ctx.getPetWindow();
    if (!petWindow || petWindow.isDestroyed()) return { ok: false };
    petWindow.setAlwaysOnTop(Boolean(on), 'screen-saver');
    return { ok: true, alwaysOnTop: Boolean(on) };
  });

  ipcMain.handle('window:set-scale', (_event, scale) => {
    const value = Number(scale);
    if (!Number.isFinite(value) || value < 0.75 || value > 1.6) {
      return { ok: false, error: 'bad_scale' };
    }
    const petWindow = ctx.getPetWindow();
    if (!petWindow || petWindow.isDestroyed()) return { ok: false };
    const { width, height } = ctx.windows.scaledPetSize(value);
    const bounds = petWindow.getBounds();
    const display = screen.getDisplayMatching(bounds);
    const pos = ctx.windows.clampPetToWorkArea(bounds.x, bounds.y, width, height, display);
    petWindow.setBounds({ x: pos.x, y: pos.y, width, height }, false);
    return { ok: true, scale: value };
  });

  ipcMain.handle('window:open-panel', (_event, kind) => ctx.openPanel(String(kind || '')));
  ipcMain.handle('window:close-panel', (_event, kind) => ctx.closePanel(String(kind || '')));

  ipcMain.handle('window:hide-pet', () => {
    const result = ctx.hidePet();
    ctx.trayManager.refresh();
    return result;
  });

  ipcMain.handle('window:show-pet', () => {
    const result = ctx.showPet();
    ctx.trayManager.refresh();
    return result;
  });

  ipcMain.handle('window:recover-pet', () => ctx.recoverPet());

  ipcMain.on('window:pet-popup', (event, on) => {
    if (isFromPetWindow(event)) ctx.fitPetPopup(on === true);
  });

  ipcMain.on('window:pet-interactive', (event, on) => {
    if (isFromPetWindow(event)) {
      ctx.getPetWindow().setIgnoreMouseEvents(on !== true, { forward: true });
    }
  });

  ipcMain.on('app:actor-anchor', (event, frame) => {
    if (!isFromPetWindow(event)) return;
    ctx.fxOverlay.updateAnchor(ctx.screenActorFrame(frame));
  });

  ipcMain.handle('window:set-badge', () => ({ ok: true }));

  ipcMain.handle('app:open-data-folder', () => {
    ctx.openDataFolder();
    return { ok: true };
  });

  ipcMain.handle('app:get-snapshot', () => ({ ok: true, snapshot: ctx.getLastSnapshot() }));

  ipcMain.handle('app:dispatch', (_event, action) => {
    if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
      return { ok: false, error: 'bad_action' };
    }
    return ctx.forwardToPet(action);
  });

  ipcMain.handle('app:broadcast-state', (_event, snapshot) => {
    if (!snapshot || typeof snapshot !== 'object') return { ok: false };
    ctx.broadcastToPanels(snapshot);
    return { ok: true };
  });

  ipcMain.handle('app:fullscreen-fx', (_event, payload) => {
    const name = payload && typeof payload.name === 'string' ? payload.name : '';
    return ctx.playFullscreenEffect(
      name,
      payload && payload.holder,
      payload && payload.kind,
      payload && payload.frame
    );
  });

  ipcMain.handle('app:quit', () => {
    ctx.quitApp();
    return { ok: true };
  });

  ipcMain.handle('window:pet-visit', async (event, request) => {
    if (!isFromPetWindow(event)) return { ok: false };
    const kind = typeof request === 'string' ? request : request && request.kind;
    const holder = request && typeof request.holder === 'string' ? request.holder : '';
    const settings = ctx.activityService.currentSettings();
    if (
      !ctx.activityService.desktopActive() ||
      settings.doNotDisturb ||
      (kind === 'wander' && !ctx.activityService.mayWander(ctx.getLastSnapshot()))
    ) {
      return { ok: false };
    }
    if (!['water', 'task_nudge', 'wander'].includes(kind)) return { ok: false };

    ctx.fitPetPopup(false);
    const result = ctx.visits.visit(kind, holder);
    if (result.ok && kind !== 'wander') {
      ctx.activityService.armVisitEscape();
    }
    if (kind === 'task_nudge' && settings.guardMode === 'minimize' && result.ok) {
      await ctx.activityService.operateEntertainment('minimize');
    }
    return result;
  });

  ipcMain.handle('window:pet-return', (event) => {
    if (!isFromPetWindow(event)) return { ok: false };
    ctx.activityService.clearVisitEscape();
    ctx.fxOverlay.hide();
    return ctx.visits.cancel(true);
  });

  ipcMain.handle('activity:window-action', (event, command) => {
    if (!isFromPetWindow(event) || !['minimize', 'close'].includes(command)) {
      return { ok: false };
    }
    return ctx.activityService.operateEntertainment(command);
  });

  ipcMain.handle('activity:list-apps', () => ctx.activityService.listRunningApps());
}

module.exports = { registerIpcHandlers };

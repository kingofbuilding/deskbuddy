'use strict';

/**
 * 活动采样与主动督促服务（主进程）。
 *
 * 职责：
 *  - 定时采集系统空闲秒数与前台进程名（仅在启用娱乐督促时采样）；
 *  - 校验娱乐应用名单并过滤系统受保护进程；
 *  - 处理受限窗口操作（最小化、带二次确认的正常关闭请求）；
 *  - 管理全桌面游走资格与访客期间的全局 Escape 退场快捷键。
 */

const { dialog, globalShortcut, powerMonitor } = require('electron');
const settingsCore = require('../renderer/core/settings.js');
const initiativeCore = require('../renderer/core/initiative.js');
const {
  PROTECTED_PROCESSES,
  ENTERTAINMENT_TARGET_TTL_MS,
  ACTIVITY_POLL_INTERVAL_MS,
  VISIT_ESCAPE_TIMEOUT_MS
} = require('./constants.js');

function parseGuardedApps(settings) {
  return String((settings && settings.entertainmentApps) || '')
    .toLowerCase()
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter((name) => Boolean(name) && !PROTECTED_PROCESSES.has(name));
}

function createActivityService(deps) {
  const { activityMonitor, visits } = deps;

  let activityInterval = null;
  let pollingActivity = false;
  let entertainmentTarget = null;
  let initialActivitySettings = settingsCore.DEFAULT_SETTINGS;
  let visitEscapeTimer = null;
  let ownsVisitEscape = false;
  let desktopLocked = false;
  let desktopSuspended = false;

  function desktopActive() {
    return !desktopLocked && !desktopSuspended;
  }

  function setInitialSettings(settings) {
    initialActivitySettings = settingsCore.normalizeSettings(settings);
  }

  function currentSettings() {
    const snapshot = deps.getLastSnapshot();
    return settingsCore.normalizeSettings(
      (snapshot && snapshot.settings) || initialActivitySettings
    );
  }

  function mayWander(snapshot, idleSeconds, matchedApp) {
    const s = snapshot || deps.getLastSnapshot() || {};
    const settings = s.settings || initialActivitySettings;
    return (
      settings.wanderEnabled &&
      settings.lifeEnabled &&
      settings.effectsEnabled &&
      !settings.doNotDisturb &&
      !(s.ui && s.ui.bubble) &&
      initiativeCore.canRoam({
        desktopActive: desktopActive(),
        focusRunning: Boolean(s.timers && s.timers.focus && s.timers.focus.status === 'running'),
        pendingCount: (Array.isArray(s.tasks) ? s.tasks : []).filter((t) => !t.completed).length,
        idleSeconds:
          idleSeconds !== undefined
            ? idleSeconds
            : (s.initiative && s.initiative.idleSeconds) || 0,
        matchedApp:
          matchedApp !== undefined
            ? matchedApp
            : (s.initiative && s.initiative.matchedApp) || ''
      })
    );
  }

  function clearVisitEscape() {
    if (visitEscapeTimer) clearTimeout(visitEscapeTimer);
    visitEscapeTimer = null;
    if (ownsVisitEscape) {
      try {
        globalShortcut.unregister('Escape');
      } catch (_) {
        /* 忽略注销异常 */
      }
    }
    ownsVisitEscape = false;
  }

  function armVisitEscape() {
    clearVisitEscape();
    ownsVisitEscape = globalShortcut.register('Escape', () => {
      clearVisitEscape();
      visits.cancel(true);
      deps.forwardToPet({ type: 'bubble/dismiss' });
    });
    visitEscapeTimer = setTimeout(clearVisitEscape, VISIT_ESCAPE_TIMEOUT_MS);
  }

  function hasValidEntertainmentTarget() {
    const settings = currentSettings();
    const snapshot = deps.getLastSnapshot();
    const bubble = snapshot && snapshot.ui && snapshot.ui.bubble;
    return Boolean(
      settings.gameGuardEnabled &&
        !settings.doNotDisturb &&
        bubble &&
        bubble.kind === 'task_nudge' &&
        entertainmentTarget &&
        Date.now() - entertainmentTarget.sampledAt < ENTERTAINMENT_TARGET_TTL_MS &&
        parseGuardedApps(settings).includes(entertainmentTarget.expected) &&
        Array.isArray(snapshot.tasks) &&
        snapshot.tasks.some((task) => !task.completed)
    );
  }

  async function operateEntertainment(command) {
    if (!hasValidEntertainmentTarget()) {
      return {
        ok: false,
        error: '没有可操作的娱乐窗口；请先回到列表中的应用再触发提醒。'
      };
    }

    const target = Object.assign({}, entertainmentTarget);
    if (command === 'close') {
      const petWindow = deps.getPetWindow();
      const answer = await dialog.showMessageBox(petWindow, {
        type: 'question',
        title: '让鱼鱼关闭娱乐窗口？',
        message: '关闭 ' + target.expected + ' 的当前窗口？',
        detail:
          '请先保存游戏或网页里的进度。鱼鱼会发送正常的关闭请求，应用自己的保存提示仍会显示。',
        buttons: ['关闭这个窗口', '继续保留'],
        defaultId: 1,
        cancelId: 1,
        noLink: true
      });
      if (answer.response !== 0) return { ok: false, cancelled: true };
      if (!hasValidEntertainmentTarget() || entertainmentTarget.handle !== target.handle) {
        return { ok: false, error: '窗口已变化，请重新选择。' };
      }
    }

    return activityMonitor.operate(command, target);
  }

  async function poll() {
    const petWindow = deps.getPetWindow();
    if (pollingActivity || !petWindow || petWindow.isDestroyed()) return;
    pollingActivity = true;
    try {
      const settings = currentSettings();
      let matchedApp = '';
      if (desktopActive() && settings.gameGuardEnabled && !settings.doNotDisturb) {
        const foreground = await activityMonitor.sample();
        if (foreground.ok && parseGuardedApps(settings).includes(foreground.process)) {
          matchedApp = foreground.process;
          entertainmentTarget = {
            handle: foreground.handle,
            processId: foreground.processId,
            expected: foreground.process,
            sampledAt: Date.now()
          };
        }
      } else {
        activityMonitor.stop();
        entertainmentTarget = null;
      }

      const idleSeconds = powerMonitor.getSystemIdleTime();
      if (visits.kind() === 'wander' && !mayWander(deps.getLastSnapshot(), idleSeconds, matchedApp)) {
        visits.cancel(true);
      }

      if (!deps.isQuitting()) {
        deps.forwardToPet({
          type: 'activity/sample',
          now: Date.now(),
          idleSeconds,
          matchedApp,
          desktopActive: desktopActive()
        });
      }
    } catch (_) {
      // 当前桌面不可读（锁屏/系统切换）时跳过，不把未知状态当作娱乐或活跃工作。
    } finally {
      pollingActivity = false;
    }
  }

  function start(isAutomated) {
    if (activityInterval) clearInterval(activityInterval);
    activityInterval = null;
    if (!isAutomated) {
      activityInterval = setInterval(poll, ACTIVITY_POLL_INTERVAL_MS);
    }
  }

  function bindPowerEvents(onInactive) {
    powerMonitor.on('lock-screen', () => {
      desktopLocked = true;
      onInactive();
      poll();
    });
    powerMonitor.on('unlock-screen', () => {
      desktopLocked = false;
      poll();
    });
    powerMonitor.on('suspend', () => {
      desktopSuspended = true;
      onInactive();
      poll();
    });
    powerMonitor.on('resume', () => {
      desktopSuspended = false;
      poll();
    });
  }

  async function listRunningApps() {
    const result = await activityMonitor.listApps();
    if (!result || !result.ok) {
      return { ok: false, apps: [], error: (result && result.error) || 'unavailable' };
    }
    const raw = Array.isArray(result.apps) ? result.apps : typeof result.apps === 'string' ? [result.apps] : [];
    const filtered = raw
      .map((name) => String(name || '').toLowerCase().trim())
      .filter((name) => /^[a-z0-9_. -]{1,80}\.exe$/.test(name) && !PROTECTED_PROCESSES.has(name));
    return { ok: true, apps: Array.from(new Set(filtered)).slice(0, 40) };
  }

  function dispose() {
    clearVisitEscape();
    if (activityInterval) clearInterval(activityInterval);
    activityInterval = null;
    activityMonitor.stop();
  }

  return {
    desktopActive,
    setInitialSettings,
    currentSettings,
    mayWander,
    clearVisitEscape,
    armVisitEscape,
    operateEntertainment,
    listRunningApps,
    poll,
    start,
    bindPowerEvents,
    dispose
  };
}

module.exports = {
  parseGuardedApps,
  createActivityService
};

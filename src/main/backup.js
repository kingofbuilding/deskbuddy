'use strict';

const fs = require('node:fs');
const { isDeepStrictEqual } = require('node:util');
const tasks = require('../renderer/core/tasks.js');
const settings = require('../renderer/core/settings.js');
const stats = require('../renderer/core/stats.js');
const appState = require('../renderer/core/app-state.js');
const { writeJsonAtomic } = require('./storage.js');

const filters = [{ name: 'NoSlacking 备份', extensions: ['json'] }];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const optionalTime = value => value === null || isCount(value);
const taskId = value => value === null || typeof value === 'string';

function validDay(key) {
  const timestamp = Date.parse(key + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === key;
}

function validTimers(timers) {
  if (!object(timers)) return false;
  const { focus, breakTimer, meta } = timers;
  if (!object(focus) || !object(breakTimer) || !object(meta)) return false;
  if (!['idle', 'running', 'paused'].includes(focus.status) || !taskId(focus.taskId)) return false;
  if (![focus.completedSessions, focus.durationMs, focus.totalMs, focus.pausedRemainingMs].every(isCount)) return false;
  if (![focus.startedAt, focus.endsAt, meta.lastReminderAt].every(optionalTime)) return false;
  if (focus.status !== 'idle' && (!focus.totalMs || focus.startedAt === null)) return false;
  if ((focus.status === 'running') !== (focus.endsAt !== null)) return false;
  const minutes = breakTimer.intervalMs / 60000;
  const { min, max } = settings.LIMITS.breakReminderMinutes;
  return Number.isInteger(minutes) && minutes >= min && minutes <= max &&
    ['nextDueAt', 'lastConfirmedAt', 'snoozedUntil', 'suppressedUntil'].every(k => optionalTime(breakTimer[k]));
}

function validate(data) {
  if (!object(data) || !Array.isArray(data.tasks) || data.tasks.length > tasks.MAX_TASKS ||
      data.tasks.some(item => !object(item) || !isDeepStrictEqual(tasks.normalizeTask(item), item)) ||
      new Set(data.tasks.map(item => item.id)).size !== data.tasks.length) {
    throw new Error('备份中的任务无效');
  }
  if (!isDeepStrictEqual(settings.normalizeSettings(data.settings), data.settings)) {
    throw new Error('备份中的设置无效');
  }
  const session = data.session;
  if (!object(session) || !validTimers(session.timers) ||
      !isDeepStrictEqual(stats.normalizeStats(session.stats), session.stats) ||
      !Object.keys(session.stats.days).every(validDay) ||
      (session.focusTaskId !== undefined && !taskId(session.focusTaskId)) ||
      (session.savedAt !== undefined && !isCount(session.savedAt)) ||
      (session.initiative !== undefined && (!object(session.initiative) ||
        !Object.values(session.initiative).every(isCount)))) {
    throw new Error('备份中的专注记录无效');
  }
}

function exportBackup(dialog, owner, store, data) {
  validate(data);
  const file = dialog.showSaveDialogSync(owner, {
    title: '备份任务、设置与专注记录', defaultPath: 'NoSlacking-backup.json', filters
  });
  if (!file) return { canceled: true };
  store.ensureDir();
  if (store.isManagedPath(file)) throw new Error('请选择应用数据文件以外的备份位置');
  writeJsonAtomic(file, { format: 'NoSlacking-backup', version: 1, data });
  return { ok: true };
}

function restoreBackup(dialog, owner, store) {
  const files = dialog.showOpenDialogSync(owner, { title: '选择 NoSlacking 备份', properties: ['openFile'], filters });
  if (!files || !files.length) return { canceled: true };
  const backup = JSON.parse(fs.readFileSync(files[0], 'utf8'));
  if (!object(backup) || backup.format !== 'NoSlacking-backup' || backup.version !== 1) {
    throw new Error('不支持的备份格式或版本');
  }
  validate(backup.data);
  const answer = dialog.showMessageBoxSync(owner, {
    type: 'question', title: '恢复本地备份', message: '用备份替换当前任务、设置和专注记录？',
    detail: '备份包含 ' + backup.data.tasks.length + ' 条任务和 ' + backup.data.session.stats.totalFocusSessions + ' 轮专注。',
    buttons: ['取消', '恢复'], defaultId: 0, cancelId: 0, noLink: true
  });
  if (answer !== 1) return { canceled: true };
  const restoredAt = Date.now();
  const { data } = backup;
  const restored = appState.hydrate(data, restoredAt);
  let session = data.session;
  if (restored.completedFocus) {
    session = { ...session, timers: restored.state.timers, stats: restored.state.stats, focusTaskId: restored.state.ui.focusTaskId };
  }
  store.replaceAll({ ...data, session });
  // The current window can show the missed reminder once. Restarts read the settled session.
  return { ok: true, data, restoredAt };
}

module.exports = { exportBackup, restoreBackup };

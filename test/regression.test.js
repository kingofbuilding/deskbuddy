'use strict';

/**
 * 重构与 Bug 修复回归测试套件。
 * 覆盖主进程存储、窗口走位、受保护进程过滤、核心状态机与统计持久化等关键修复。
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createStore } = require('../src/main/storage.js');
const { createPetVisits, pickWanderTarget } = require('../src/main/pet-visits.js');
const appState = require('../src/renderer/core/app-state.js');
const statsCore = require('../src/renderer/core/stats.js');
const { PROTECTED_PROCESSES } = require('../src/main/constants.js');

const MIN = 60 * 1000;
const T0 = new Date(2026, 10, 1, 10, 0, 0).getTime();

test('storage: 多次 loadAll 不会重复叠加 issues，且支持单文件 loadOne', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbuddy-store-'));
  try {
    fs.writeFileSync(path.join(dir, 'tasks.json'), '{not-valid-json', 'utf8');
    const store = createStore({ dir });

    const first = store.loadAll();
    assert.equal(first.issues.length, 1, '第一次加载损坏文件应报告 1 条告警');

    // 损坏文件已被备份移走，第二次 loadAll 不应继续保留或叠加旧告警
    const second = store.loadAll();
    assert.equal(second.issues.length, 0, '第二次加载不应累积旧 issues');

    // saveOne + loadOne 单文件读取
    const saved = store.saveOne('settings', { focusDurationMinutes: 45, petScale: 1.2 });
    assert.equal(saved.ok, true);
    const loadedSettings = store.loadOne('settings');
    assert.equal(loadedSettings.focusDurationMinutes, 45);
    assert.equal(loadedSettings.petScale, 1.2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('restoring an idle focus timer preserves completed rounds', () => {
  const initial = appState.createInitialState({ now: T0 });
  const running = appState.reduce(initial, { type: 'focus/start', minutes: 1 }).state;
  const finished = appState.reduce(running, { type: 'tick', now: T0 + MIN }).state;
  assert.equal(finished.timers.focus.completedSessions, 1);
  const session = { timers: finished.timers, stats: finished.stats };
  const reopened = appState.hydrate({ tasks: [], settings: finished.settings, session }, T0 + 2 * MIN);
  assert.equal(reopened.state.timers.focus.completedSessions, 1);
  assert.equal(reopened.state.stats.totalFocusSessions, 1);
});

test('import commits expired focus exactly once on its end date, before the app can restart', t => {
  const backup = require('../src/main/backup.js');
  const ended = new Date(2026, 10, 1, 23, 59, 0).getTime();
  const restoredAt = ended + 2 * MIN;
  t.mock.method(Date, 'now', () => restoredAt);
  const initial = appState.createInitialState({ now: ended - 25 * MIN });
  const running = appState.reduce(initial, { type: 'focus/start', minutes: 25 }).state;
  const data = { tasks: running.tasks, settings: running.settings, session: { timers: running.timers, stats: running.stats } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbuddy-expired-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'focus.json');
  const storeDir = path.join(dir, 'live');
  const store = createStore({ dir: storeDir });
  const dialog = { showSaveDialogSync: () => file, showOpenDialogSync: () => [file], showMessageBoxSync: () => 1 };
  backup.exportBackup(dialog, {}, store, data);
  const reply = backup.restoreBackup(dialog, {}, store);
  assert.equal(reply.restoredAt, restoredAt);
  const current = appState.hydrate(reply.data, reply.restoredAt);
  assert.equal(current.missed?.kind, 'focus');
  const durable = createStore({ dir: storeDir }).loadAll();
  assert.equal(durable.session.timers.focus.status, 'idle');
  for (const state of [current.state, appState.hydrate(durable, restoredAt + 1000).state]) {
    assert.equal(state.timers.focus.completedSessions, 1);
    assert.equal(state.stats.totalFocusSessions, 1);
    assert.equal(statsCore.dayStats(state.stats, ended).focusMinutes, 25);
    assert.equal(statsCore.dayStats(state.stats, restoredAt).focusSessions, 0);
  }
  assert.equal(appState.hydrate(durable, restoredAt + 1000).missed, null);
});

test('a restored timer crossing midnight before its next tick uses its scheduled end date', () => {
  const end = new Date(2026, 10, 1, 23, 59, 59, 950).getTime();
  const initial = appState.createInitialState({ now: end - MIN });
  const running = appState.reduce(initial, { type: 'focus/start', minutes: 1 }).state;
  const session = { timers: running.timers, stats: running.stats };
  const restored = appState.hydrate({ tasks: [], settings: initial.settings, session }, end - 100);
  const finished = appState.reduce(restored.state, { type: 'tick', now: end + 100 }).state;
  assert.equal(statsCore.dayStats(finished.stats, end).focusSessions, 1);
  assert.equal(statsCore.dayStats(finished.stats, end + 100).focusSessions, 0);
});

test('a stale expired focus records its minutes even when no reminder is due', () => {
  const initial = appState.createInitialState({ now: T0 });
  const running = appState.reduce(initial, { type: 'focus/start', minutes: 10 }).state;
  const restored = appState.hydrate({ tasks: [], settings: initial.settings,
    session: { timers: running.timers, stats: running.stats } }, T0 + 24 * 60 * MIN);
  assert.equal(restored.missed, null);
  assert.equal(statsCore.dayStats(restored.state.stats, T0).focusMinutes, 10);
});

test('hydrate: 能从 session.stats 恢复统计数据而不清零', () => {
  const initial = appState.createInitialState({ now: T0 });
  const added = appState.reduce(initial, { type: 'tasks/add', title: '完成重构' }).state;
  const completed = appState.reduce(added, { type: 'tasks/toggle', id: added.tasks[0].id }).state;
  assert.equal(completed.stats.totalCompleted, 1);

  const hydrated = appState.hydrate(
    {
      settings: completed.settings,
      tasks: completed.tasks,
      session: {
        timers: completed.timers,
        stats: completed.stats,
        initiative: completed.initiative,
        focusTaskId: completed.ui.focusTaskId
      }
    },
    T0 + 5000
  );

  assert.equal(hydrated.state.stats.totalCompleted, 1, '重启后总完成数应保留');
  assert.equal(statsCore.dayStats(hydrated.state.stats, T0 + 5000).completed, 1, '当日完成数应保留');
});

test('settings/update: 关闭陪伴模式不弹出空白气泡', () => {
  let state = appState.createInitialState({ now: T0 });
  state = appState.reduce(state, { type: 'settings/update', patch: { companionMode: true } }).state;
  assert.equal(state.ui.companionMode, true);
  assert.equal(state.ui.bubble.title, '陪伴模式');

  state = appState.reduce(state, { type: 'settings/update', patch: { companionMode: false } }).state;
  assert.equal(state.ui.companionMode, false);
  assert.equal(state.ui.bubble, null, '关闭陪伴模式时不应产生空白气泡');
});

test('tick: 普通闲聊气泡不会吞掉到期的专注结束提醒', () => {
  let state = appState.createInitialState({ now: T0 });
  state = appState.reduce(state, { type: 'focus/start', minutes: 1 }).state;
  // 专注开始时会附带一个 info 类型的提示气泡，模拟它恰好在专注结束时仍未关闭
  assert.equal(state.ui.bubble.kind, 'info');

  const finished = appState.reduce(state, { type: 'tick', now: T0 + MIN });
  assert.equal(finished.state.timers.focus.status, 'idle');
  assert.equal(finished.state.ui.bubble.kind, 'focus_done', '专注结束提醒应替换普通提示气泡');
  assert.equal(finished.state.pet.current, 'reminder');
});

test('bubble/dismiss: 关闭普通信息气泡不会无谓触发 pet-return，关闭来访气泡只触发一次', () => {
  let state = appState.createInitialState({ now: T0 });
  state = appState.reduce(state, { type: 'tasks/add', title: '测试任务' }).state;
  assert.equal(state.ui.bubble.kind, 'info');

  const dismissInfo = appState.reduce(state, { type: 'bubble/dismiss' });
  assert.equal(
    dismissInfo.effects.some((e) => e.type === 'pet-return'),
    false,
    '普通气泡关闭不应发 pet-return'
  );

  const waterState = appState.reduce(dismissInfo.state, { type: 'initiative/demo', kind: 'water' }).state;
  const dismissWater = appState.reduce(waterState, { type: 'bubble/dismiss' });
  const returnEffects = dismissWater.effects.filter((e) => e.type === 'pet-return');
  assert.equal(returnEffects.length, 1, '来访气泡关闭只应触发一次 pet-return');
});

test('pet-visits: 回家途中允许高优先级来访抢占，且空显示器列表不崩溃', () => {
  assert.deepEqual(pickWanderTarget([], { x: 100, y: 200 }, { left: 0, top: 0, right: 50, bottom: 50 }), {
    x: 100,
    y: 200
  });

  const bounds = { x: 1200, y: 600, width: 320, height: 380 };
  const fakeWin = {
    isDestroyed: () => false,
    isVisible: () => true,
    isMinimized: () => false,
    getBounds: () => Object.assign({}, bounds),
    setPosition: (x, y) => {
      bounds.x = x;
      bounds.y = y;
    }
  };
  const fakeScreen = {
    getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }),
    getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }]
  };

  const visits = createPetVisits({
    screen: fakeScreen,
    getWindow: () => fakeWin,
    onMotion: () => {}
  });

  try {
    assert.equal(visits.visit('wander').ok, true);
    // 取消游走并开始回家（此时 home 非空但 currentKind 为空）
    assert.equal(visits.cancel(true).ok, true);
    assert.ok(visits.homePosition(), '回家途中 home 应仍被保留');
    // 回家途中收到高优先级喝水提醒应被接受
    const waterVisit = visits.visit('water', 'bubble-1');
    assert.equal(waterVisit.ok, true, '回家途中应允许高优先级来访抢占');
    assert.equal(visits.kind(), 'water');
  } finally {
    visits.dispose();
  }
});

test('constants: 受保护进程清单不包含开发工具残留', () => {
  assert.equal(PROTECTED_PROCESSES.has('codex.exe'), false);
  assert.equal(PROTECTED_PROCESSES.has('explorer.exe'), true);
  assert.equal(PROTECTED_PROCESSES.has('electron.exe'), true);
  assert.equal(PROTECTED_PROCESSES.has('noslacking.exe'), true);
});

test('tasks/edit & tasks/clear-completed: 支持原地编辑标题与清空已完成任务', () => {
  let state = appState.createInitialState({ now: T0 });
  state = appState.reduce(state, { type: 'tasks/add', title: '初版标题' }).state;
  state = appState.reduce(state, { type: 'tasks/add', title: '另一条任务' }).state;
  const id1 = state.tasks[0].id;

  const dupEdit = appState.reduce(state, { type: 'tasks/edit', id: id1, title: '另一条任务' });
  assert.equal(dupEdit.ok, false);
  assert.equal(dupEdit.error, 'duplicate');

  const edited = appState.reduce(state, { type: 'tasks/edit', id: id1, title: '修改后的标题' });
  assert.equal(edited.ok, true);
  assert.equal(edited.state.tasks[0].title, '修改后的标题');

  const done = appState.reduce(edited.state, { type: 'tasks/toggle', id: id1 }).state;
  const cleared = appState.reduce(done, { type: 'tasks/clear-completed' });
  assert.equal(cleared.ok, true);
  assert.equal(cleared.removed, 1);
  assert.equal(cleared.state.tasks.length, 1);
  assert.equal(cleared.state.tasks[0].title, '另一条任务');
});

test('stats.recentDays & focus/bind-task: 近 7 天统计趋势与切换专注关联任务', () => {
  let state = appState.createInitialState({ now: T0 });
  state = appState.reduce(state, { type: 'tasks/add', title: '写设计稿' }).state;
  state = appState.reduce(state, { type: 'tasks/add', title: '发版本' }).state;
  state = appState.reduce(state, { type: 'focus/start', minutes: 25, taskId: state.tasks[0].id }).state;
  assert.equal(state.timers.focus.taskId, state.tasks[0].id);

  const rebound = appState.reduce(state, { type: 'focus/bind-task', taskId: state.tasks[1].id });
  assert.equal(rebound.ok, true);
  assert.equal(rebound.state.timers.focus.taskId, state.tasks[1].id);
  assert.equal(rebound.state.ui.focusTaskId, state.tasks[1].id);

  let stats = statsCore.createStats();
  stats = statsCore.recordTaskCompleted(stats, T0);
  stats = statsCore.recordFocusSession(stats, T0 - 24 * 60 * MIN, 25);
  const recent = statsCore.recentDays(stats, 7, T0);
  assert.equal(recent.length, 7);
  assert.equal(recent[6].label, '今');
  assert.equal(recent[6].completed, 1);
  assert.equal(recent[5].focusSessions, 1);
});

test('pet/poke: 连戳 3 次触发软萌彩蛋，连戳 6 次触发气鼓鼓砍刀警告', () => {
  let state = appState.createInitialState({ now: T0 });
  let res;
  for (let i = 1; i <= 3; i += 1) {
    res = appState.reduce(state, { type: 'pet/poke', now: T0 + i * 300 });
    state = res.state;
  }
  assert.equal(res.level, 'soft');
  assert.equal(state.ui.bubble.title, '摸摸鱼鱼');
  assert.ok(res.effects.some((e) => e.type === 'pet-wave'));

  for (let i = 4; i <= 6; i += 1) {
    res = appState.reduce(state, { type: 'pet/poke', now: T0 + i * 300 });
    state = res.state;
  }
  assert.equal(state.pet.current, 'effect');
  assert.equal(state.pet.effect, 'slash');
  assert.ok(res.effects.some((e) => e.type === 'effect' && e.name === 'slash'));
});

test('list and focus explicit completion count once, undo debits the original day', () => {
  const nextDay = T0 + 24 * 60 * MIN;
  const initial = appState.createInitialState({ now: T0 });
  const added = appState.reduce(initial, { type: 'tasks/add', title: '交报告' }).state;
  const id = added.tasks[0].id;
  const done = appState.reduce(added, { type: 'tasks/toggle', id }).state;
  const later = appState.reduce(done, { type: 'tick', now: nextDay }).state;
  const repeated = appState.reduce(later, { type: 'tasks/toggle', id, completed: true });
  assert.equal(repeated.state.tasks[0].completedAt, T0);
  assert.equal(repeated.state.stats.totalCompleted, 1);
  assert.deepEqual(repeated.effects, []);
  const undone = appState.reduce(repeated.state, { type: 'tasks/toggle', id, completed: false });
  assert.equal(undone.state.stats.totalCompleted, 0);
  assert.equal(statsCore.dayStats(undone.state.stats, T0).completed, 0);
  assert.ok(undone.effects.some(e => e.type === 'persist-stats'));
  assert.equal(appState.reduce(undone.state, { type: 'tasks/toggle', id }).state.stats.days['2026-11-02'].completed, 1);
});

test('restoring a backup switches all records together and survives restart or a failed write', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbuddy-backup-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = createStore({ dir });
  store.saveOne('tasks', ['old']);
  const state = appState.createInitialState({ now: T0 });
  const data = { tasks: [], settings: state.settings, session: { stats: state.stats, timers: state.timers } };
  const original = store.loadAll();
  const rename = fs.renameSync;
  const failure = t.mock.method(fs, 'renameSync', (from, to) => {
    if (path.basename(to) === 'settings.json') throw new Error('disk full');
    return rename(from, to);
  });
  assert.throws(() => store.replaceAll(data), /disk full/);
  assert.deepEqual(createStore({ dir }).loadAll(), original);
  failure.mock.restore();
  store.replaceAll(data);
  assert.deepEqual(createStore({ dir }).loadAll(), { ...data, issues: [] });
});


test('backup dialogs round-trip a versioned file and reject canceled or damaged imports before writing', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbuddy-dialog-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = createStore({ dir: path.join(dir, 'live') });
  const file = path.join(dir, 'portable.json');
  const initial = appState.createInitialState({ now: T0 });
  const focused = statsCore.recordFocusSession(initial.stats, T0, 25);
  const added = appState.reduce(initial, { type: 'tasks/add', title: '备份任务' }).state;
  const data = { tasks: added.tasks, settings: { ...initial.settings, soundEnabled: false }, session: { stats: focused, timers: initial.timers } };
  const dialogs = {
    showSaveDialogSync: () => file,
    showOpenDialogSync: () => [file],
    showMessageBoxSync: () => 1
  };
  const backup = require('../src/main/backup.js');
  assert.equal(backup.exportBackup(dialogs, {}, store, data).ok, true);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.version, 1);
  store.saveOne('tasks', ['original']);
  const before = store.loadAll();
  assert.ok(backup.restoreBackup({ ...dialogs, showMessageBoxSync: () => 0 }, {}, store).canceled);
  assert.ok(backup.restoreBackup({ ...dialogs, showOpenDialogSync: () => undefined }, {}, store).canceled);
  assert.ok(backup.exportBackup({ ...dialogs, showSaveDialogSync: () => undefined }, {}, store, data).canceled);
  assert.throws(() => backup.exportBackup({ ...dialogs, showSaveDialogSync: () => store.paths.tasks }, {}, store, data));
  assert.deepEqual(store.loadAll(), before);
  for (const mutate of [
    b => { b.version = 2; },
    b => { b.data.tasks = [{}]; },
    b => { delete b.data.session.stats.days; },
    b => { b.data.session.timers.focus.status = 'bad'; },
    b => { b.data.session.timers.breakTimer.intervalMs = 0; },
    b => { b.data.session.timers.focus.status = 'paused'; },
    b => { b.data.session.stats.days['2026-99-99'] = { completed: 0, focusSessions: 0, focusMinutes: 0 }; },
    b => { b.data.settings.petScale = 999; }
  ]) {
    const damaged = structuredClone(saved);
    mutate(damaged);
    fs.writeFileSync(file, JSON.stringify(damaged));
    assert.throws(() => backup.restoreBackup(dialogs, {}, store));
    assert.deepEqual(store.loadAll(), before);
  }
  fs.writeFileSync(file, JSON.stringify(saved));
  assert.deepEqual(backup.restoreBackup(dialogs, {}, store).data, data);
  assert.deepEqual(store.loadAll(), { ...data, issues: [] });
});


test('a finished focus reminder keeps its original task even if it was already completed or rebound', () => {
  let state = appState.createInitialState({ now: T0 });
  for (const title of ['第一项', '第二项']) state = appState.reduce(state, { type: 'tasks/add', title }).state;
  const [first, second] = state.tasks;
  state = appState.reduce(state, { type: 'tasks/toggle', id: first.id }).state;
  state.ui.focusTaskId = second.id;
  state.ui.bubble = appState.makeBubble({ kind: 'focus_done', taskId: first.id });
  const result = appState.reduce(state, { type: 'reminder/action', actionId: 'complete' }).state;
  assert.equal(result.tasks[1].completed, false);
  assert.equal(result.stats.totalCompleted, 1);
  assert.notEqual(result.ui.bubble?.kind, 'task_pick');
});


test('undo after traveling still debits the local day credited when completing the task', () => {
  const oldTZ = process.env.TZ;
  try {
    process.env.TZ = 'Asia/Shanghai';
    const when = Date.UTC(2026, 10, 1, 19);
    const initial = appState.createInitialState({ now: when });
    const added = appState.reduce(initial, { type: 'tasks/add', title: '旅行' }).state;
    const id = added.tasks[0].id;
    const done = appState.reduce(added, { type: 'tasks/toggle', id }).state;
    assert.equal(done.stats.days['2026-11-02'].completed, 1);
    process.env.TZ = 'America/New_York';
    const reloaded = appState.hydrate({ tasks: done.tasks, stats: done.stats }, when).state;
    const undone = appState.reduce(reloaded, { type: 'tasks/toggle', id }).state;
    assert.equal(undone.stats.days['2026-11-02'].completed, 0);
    assert.equal(undone.stats.totalCompleted, 0);
  } finally {
    if (oldTZ === undefined) delete process.env.TZ;
    else process.env.TZ = oldTZ;
  }
});

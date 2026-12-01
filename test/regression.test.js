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
});

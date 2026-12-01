'use strict';

/**
 * 宠物桌面走位控制器（主进程）。
 *
 * 规则：
 *  - 游走（wander）覆盖所有显示器的可用工作区，并始终保证角色不透明轮廓落在屏内。
 *  - home 始终记录用户最后拖放的位置；来访或散步结束后回到 home。
 *  - 正在散步或正在返回途中，若收到高优先级主动来访（water / task_nudge），立即打断并前往新目标。
 */

function pickWanderTarget(displays, origin, shape, random = Math.random) {
  if (!Array.isArray(displays) || displays.length === 0) {
    return { x: Math.round(origin.x), y: Math.round(origin.y) };
  }
  let target = { x: Math.round(origin.x), y: Math.round(origin.y) };
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const index = Math.min(displays.length - 1, Math.floor(random() * displays.length));
    const area = displays[index].workArea;
    const spanX = Math.max(0, area.width - (shape.right - shape.left));
    const spanY = Math.max(0, area.height - (shape.bottom - shape.top));
    target = {
      x: Math.round(area.x - shape.left + random() * spanX),
      y: Math.round(area.y - shape.top + random() * spanY)
    };
    const minJump = Math.min(300, Math.min(area.width, area.height) * 0.4);
    if (Math.hypot(target.x - origin.x, target.y - origin.y) >= minJump) {
      break;
    }
  }
  return target;
}

function createPetVisits(options) {
  const { screen, getWindow, onMotion } = options;
  const random = options.random || Math.random;

  let home = null;
  let moving = null;
  let returning = null;
  let currentKind = '';
  let currentHolder = '';

  const available = () => {
    const win = getWindow();
    return win && !win.isDestroyed() ? win : null;
  };

  function clearTimers() {
    if (moving) clearInterval(moving);
    if (returning) clearTimeout(returning);
    moving = null;
    returning = null;
  }

  function moveTo(win, destination, done, slow = false) {
    clearTimers();
    const origin = win.getBounds();
    const started = Date.now();
    const kind = currentKind;
    const holder = currentHolder;
    const distance = Math.hypot(destination.x - origin.x, destination.y - origin.y);
    const duration = slow
      ? Math.max(1100, Math.min(6500, (distance / 280) * 1000))
      : 1100;

    onMotion({
      walking: true,
      facing: destination.x >= origin.x ? 'right' : 'left',
      kind,
      holder
    });

    moving = setInterval(() => {
      if (win.isDestroyed()) {
        clearTimers();
        home = null;
        return;
      }
      const t = Math.min(1, (Date.now() - started) / duration);
      const ease = t * t * (3 - 2 * t);
      const nextX = Math.round(origin.x + (destination.x - origin.x) * ease);
      const nextY = Math.round(origin.y + (destination.y - origin.y) * ease);
      win.setPosition(nextX, nextY, false);

      if (t === 1) {
        clearInterval(moving);
        moving = null;
        onMotion({ walking: false, arrived: true, kind, holder });
        if (done) done();
      }
    }, 32);
  }

  function cancel(restore) {
    clearTimers();
    const win = available();
    const destination = home;
    currentKind = '';
    currentHolder = '';
    onMotion({ walking: false, cancelled: true });
    if (restore && win && destination) {
      moveTo(win, destination, () => {
        home = null;
      });
    } else {
      home = null;
    }
    return { ok: true };
  }

  function visit(kind, holder = '') {
    const win = available();
    if (!win || !win.isVisible() || win.isMinimized()) {
      return { ok: false, error: 'pet_hidden' };
    }

    if (home) {
      // 允许高优先级提醒打断散步（wander）或正在返回家（currentKind === ''）的过程
      const canPreempt = kind !== 'wander' && (currentKind === 'wander' || currentKind === '');
      if (canPreempt) {
        clearTimers();
      } else {
        return { ok: false, error: 'already_visiting' };
      }
    }

    const origin = win.getBounds();
    const area = screen.getDisplayMatching(origin).workArea;
    if (!home) {
      home = { x: origin.x, y: origin.y };
    }
    currentKind = kind;
    currentHolder = holder;

    if (kind === 'wander') {
      let hops = 3;
      const hop = () => {
        const bounds = win.getBounds();
        const shape = options.getShape
          ? options.getShape(bounds.width, bounds.height)
          : { left: 0, top: 0, right: bounds.width, bottom: bounds.height };
        const target = pickWanderTarget(screen.getAllDisplays(), bounds, shape, random);
        moveTo(
          win,
          target,
          () => {
            hops -= 1;
            returning = setTimeout(hops > 0 ? hop : () => cancel(true), 2000 + random() * 1800);
          },
          true
        );
      };
      hop();
    } else {
      const x = area.x + (area.width - origin.width) / 2;
      const y =
        kind === 'task_nudge'
          ? area.y + (area.height - origin.height) / 2
          : area.y + area.height - origin.height - 20;
      const target = {
        x: Math.round(Math.min(area.x + area.width - origin.width, Math.max(area.x, x))),
        y: Math.round(Math.min(area.y + area.height - origin.height, Math.max(area.y, y)))
      };
      moveTo(win, target, () => {
        returning = setTimeout(() => cancel(true), 12000);
      });
    }

    return { ok: true };
  }

  return {
    visit,
    cancel,
    homePosition: () => (home ? { x: home.x, y: home.y } : null),
    kind: () => currentKind,
    dispose: () => cancel(false)
  };
}

module.exports = { createPetVisits, pickWanderTarget };

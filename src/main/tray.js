'use strict';

/**
 * 系统托盘与桌面快捷找回入口（主进程）。
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Menu, Tray, nativeImage, shell } = require('electron');

const { APP_USER_MODEL_ID, TRAY_TOOLTIP } = require('./constants.js');

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'renderer', 'assets', 'tray.ico'),
    path.join(__dirname, '..', 'renderer', 'assets', 'tray.png'),
    path.join(__dirname, '..', 'renderer', 'assets', 'icon.png')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function buildRecoveryLaunchArguments(app, userDataDir) {
  const compatibility = ['--no-sandbox', '--disable-gpu']
    .filter((flag) => process.argv.includes(flag))
    .join(' ');
  const application = app.isPackaged ? '' : '"' + path.join(__dirname, '..', '..') + '" ';
  return (application + '--recover-pet --user-data-dir="' + userDataDir + '" ' + compatibility).trim();
}

function createRecoveryShortcut(app, userDataDir, isAutomated) {
  if (process.platform !== 'win32' || isAutomated) return;
  const shortcut = path.join(app.getPath('desktop'), '找回别摸鱼桌宠.lnk');
  // 只新增一次，不覆盖用户编辑过的快捷方式。
  if (fs.existsSync(shortcut)) return;
  const created = shell.writeShortcutLink(shortcut, 'create', {
    target: process.execPath,
    cwd: path.join(__dirname, '..', '..'),
    args: buildRecoveryLaunchArguments(app, userDataDir),
    description: '找回别摸鱼鲸鱼娘，恢复正常大小和位置',
    icon: resolveIconPath(),
    iconIndex: 0,
    appUserModelId: APP_USER_MODEL_ID
  });
  if (!created) {
    process.stderr.write('[NoSlacking] 无法创建找回快捷方式: ' + shortcut + '\n');
  }
}

function createTrayManager(deps) {
  let tray = null;

  function buildMenu() {
    const petWindow = deps.getPetWindow();
    const visible = Boolean(
      petWindow && !petWindow.isDestroyed() && petWindow.isVisible() && !petWindow.isMinimized()
    );

    return Menu.buildFromTemplate([
      { label: visible ? '一键隐身（老板键）  Ctrl+Alt+H' : '唤醒鱼鱼  Ctrl+Alt+H', click: () => deps.togglePetVisibility() },
      { label: '找回宠物（大小与位置复原）  Ctrl+Alt+P', click: () => deps.recoverPet() },
      { type: 'separator' },
      { label: '今日任务', click: () => deps.openPanel('tasks') },
      { label: '专注与休息', click: () => deps.openPanel('focus') },
      { label: '设置与督促', click: () => deps.openPanel('settings') },
      { label: '陪伴聊天', click: () => deps.openPanel('companion') },
      {
        label: '演示全屏特效',
        submenu: [
          {
            label: '鱼鱼提醒（喝水）',
            click: () => {
              deps.showPet();
              deps.forwardToPet({ type: 'initiative/demo', kind: 'water' });
            }
          },
          {
            label: '鱼鱼提醒（起来休息）',
            click: () => {
              deps.showPet();
              deps.forwardToPet({ type: 'initiative/demo', kind: 'break' });
            }
          },
          { label: '四十米砍刀', click: () => deps.demoPetEffect('slash') },
          { label: '真实裂屏', click: () => deps.demoPetEffect('crack') },
          { label: '撒花庆祝', click: () => deps.demoPetEffect('confetti') }
        ]
      },
      { type: 'separator' },
      { label: '重置窗口位置', click: () => deps.resetPetPosition() },
      { type: 'separator' },
      { label: '打开数据文件夹', click: () => deps.openDataFolder() },
      { label: '退出 别摸鱼 · NoSlacking', click: () => deps.quitApp() }
    ]);
  }

  function init() {
    const file = resolveIconPath();
    if (!file) return null;
    const image = nativeImage.createFromPath(file);
    if (image.isEmpty()) return null;

    // 多实例或不同数据目录并存时生成稳定 GUID
    const hash = crypto
      .createHash('sha256')
      .update(process.execPath + '\n' + deps.userDataDir())
      .digest('hex');
    const guid =
      hash.slice(0, 8) +
      '-' +
      hash.slice(8, 12) +
      '-5' +
      hash.slice(13, 16) +
      '-a' +
      hash.slice(17, 20) +
      '-' +
      hash.slice(20, 32);

    tray = new Tray(file, guid);
    tray.setToolTip(TRAY_TOOLTIP);
    tray.setContextMenu(buildMenu());
    tray.on('click', () => deps.recoverPet());
    tray.on('double-click', () => deps.recoverPet());
    return tray;
  }

  function refresh() {
    if (tray && !tray.isDestroyed()) {
      tray.setToolTip(TRAY_TOOLTIP);
      tray.setContextMenu(buildMenu());
    }
  }

  function displayBalloon(options) {
    if (tray && !tray.isDestroyed() && typeof tray.displayBalloon === 'function') {
      tray.displayBalloon(options);
    }
  }

  function getStatus() {
    return tray && !tray.isDestroyed()
      ? { ready: true, bounds: tray.getBounds() }
      : { ready: false };
  }

  function destroy() {
    if (tray && !tray.isDestroyed()) {
      tray.destroy();
    }
    tray = null;
  }

  return {
    init,
    refresh,
    displayBalloon,
    getStatus,
    destroy
  };
}

module.exports = {
  resolveIconPath,
  buildRecoveryLaunchArguments,
  createRecoveryShortcut,
  createTrayManager
};

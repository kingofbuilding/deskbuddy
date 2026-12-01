'use strict';

/**
 * 主进程共享常量与策略配置。
 */

const APP_NAME = '别摸鱼 · NoSlacking';

const APP_USER_MODEL_ID = 'com.noslacking.pet';

const TRAY_TOOLTIP = '别摸鱼 · NoSlacking（单击找回鱼鱼，右键打开菜单）';

/** 绝不允许纳入娱乐督促的系统/宿主进程 */
const PROTECTED_PROCESSES = new Set([
  'electron.exe',
  'deskbuddy.exe',
  'noslacking.exe',
  'powershell.exe',
  'pwsh.exe',
  'explorer.exe',
  'cmd.exe',
  'conhost.exe',
  'dwm.exe',
  'csrss.exe',
  'winlogon.exe'
]);

/** 渲染进程允许接收的主进程消息通道 */
const MAIN_MESSAGE_CHANNEL = 'main:message';

/** 娱乐目标缓存有效期（毫秒） */
const ENTERTAINMENT_TARGET_TTL_MS = 2 * 60 * 1000;

/** 活动采样轮询间隔（毫秒） */
const ACTIVITY_POLL_INTERVAL_MS = 5000;

/** 鼠标穿透原生轮询间隔（毫秒） */
const POINTER_POLL_INTERVAL_MS = 80;

/** 访客期间 Escape 快捷键自动释放时长（毫秒） */
const VISIT_ESCAPE_TIMEOUT_MS = 14000;

module.exports = {
  APP_NAME,
  APP_USER_MODEL_ID,
  TRAY_TOOLTIP,
  PROTECTED_PROCESSES,
  MAIN_MESSAGE_CHANNEL,
  ENTERTAINMENT_TARGET_TTL_MS,
  ACTIVITY_POLL_INTERVAL_MS,
  POINTER_POLL_INTERVAL_MS,
  VISIT_ESCAPE_TIMEOUT_MS
};

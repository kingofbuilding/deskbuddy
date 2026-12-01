'use strict';

/**
 * Windows 前台窗口采样与受限窗口操作客户端（主进程）。
 *
 * 仅与同目录固定的 windows-activity.ps1 通过白名单 JSON 行协议通信：
 *  - sample：读取前台窗口进程名、PID、句柄
 *  - minimize / close：校验进程名与 PID 一致后再操作
 *
 * 容错：
 *  - 子进程异常退出或错误时清理所有挂起请求并释放句柄，下次请求自动重启；
 *  - 连续超时达到阈值时主动重启子进程，防止卡死。
 */

const { spawn } = require('node:child_process');
const path = require('node:path');
const readline = require('node:readline');
const fs = require('node:fs');

const ALLOWED_COMMANDS = new Set(['sample', 'minimize', 'close', 'list_apps']);
const REQUEST_TIMEOUT_MS = 5000;
const MAX_CONSECUTIVE_TIMEOUTS = 3;

function createWindowsActivity(options) {
  let child = null;
  let reader = null;
  let sequence = 0;
  let consecutiveTimeouts = 0;
  const requests = new Map();

  function formatDiagnostic(value) {
    if (typeof value === 'string') return value;
    if (value && typeof value.message === 'string') return value.message;
    return '';
  }

  function clearPending(diagnostic) {
    const detail = formatDiagnostic(diagnostic);
    for (const item of requests.values()) {
      clearTimeout(item.timer);
      item.resolve({ ok: false, error: 'monitor_unavailable', diagnostic: detail });
    }
    requests.clear();
  }

  function teardown(diagnostic) {
    if (reader) {
      try {
        reader.close();
      } catch (_) {
        /* 忽略 */
      }
      reader = null;
    }
    if (child) {
      const target = child;
      child = null;
      try {
        target.stdin.end();
      } catch (_) {
        /* 忽略 */
      }
      try {
        target.kill();
      } catch (_) {
        /* 忽略 */
      }
    }
    consecutiveTimeouts = 0;
    clearPending(diagnostic);
  }

  function ensure() {
    if (child) return;
    const tempDir =
      options && options.getTempDir
        ? options.getTempDir()
        : path.join(__dirname, '..', '..', '.tmp', 'native-runtime');
    fs.mkdirSync(tempDir, { recursive: true });

    const spawned = spawn(
      'powershell.exe',
      [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        path.join(__dirname, 'windows-activity.ps1'),
        '-Daemon'
      ],
      {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: Object.assign({}, process.env, { TEMP: tempDir, TMP: tempDir })
      }
    );

    child = spawned;
    let diagnostic = '';

    spawned.stderr.on('data', (data) => {
      diagnostic = (diagnostic + data.toString()).slice(-3000);
    });

    reader = readline.createInterface({ input: spawned.stdout });
    reader.on('line', (line) => {
      let result;
      try {
        result = JSON.parse(line);
      } catch (_) {
        return;
      }
      const item = requests.get(result.id);
      if (!item) return;
      clearTimeout(item.timer);
      requests.delete(result.id);
      consecutiveTimeouts = 0;
      item.resolve(result);
    });

    const handleFailure = (error) => {
      if (child === spawned) {
        teardown(error || diagnostic);
      }
    };

    spawned.on('error', handleFailure);
    spawned.stdin.on('error', handleFailure);
    spawned.on('exit', () => {
      if (child === spawned) {
        teardown(diagnostic);
      }
    });
  }

  function request(command, target) {
    if (process.platform !== 'win32') {
      return Promise.resolve({ ok: false, error: 'unsupported_platform' });
    }
    if (!ALLOWED_COMMANDS.has(command)) {
      return Promise.resolve({ ok: false, error: 'bad_command' });
    }

    try {
      ensure();
    } catch (error) {
      return Promise.resolve({
        ok: false,
        error: 'monitor_spawn_failed',
        diagnostic: formatDiagnostic(error)
      });
    }

    return new Promise((resolve) => {
      const id = ++sequence;
      const timer = setTimeout(() => {
        requests.delete(id);
        consecutiveTimeouts += 1;
        resolve({ ok: false, error: 'monitor_timeout' });
        if (consecutiveTimeouts >= MAX_CONSECUTIVE_TIMEOUTS) {
          teardown('monitor_timeout_restart');
        }
      }, REQUEST_TIMEOUT_MS);

      requests.set(id, { resolve, timer });
      try {
        child.stdin.write(JSON.stringify(Object.assign({}, target || {}, { id, command })) + '\n');
      } catch (error) {
        clearTimeout(timer);
        requests.delete(id);
        teardown(error);
        resolve({ ok: false, error: 'monitor_write_failed', diagnostic: formatDiagnostic(error) });
      }
    });
  }

  function stop() {
    teardown('');
  }

  return {
    sample: () => request('sample'),
    listApps: () => request('list_apps'),
    operate: (command, target) => request(command, target),
    stop
  };
}

module.exports = { createWindowsActivity };

'use strict';

/**
 * 本地存储层（主进程）。
 *
 * 设计约束：
 *  - 数据放在 app.getPath('userData')，绝不写入安装目录。
 *  - 每个文件带 schema 版本号，解析失败时备份损坏文件并回退默认值，不崩溃。
 *  - 原子写入（写临时文件 + fsync + rename），失败时清理残留 .tmp 文件。
 *  - 写入失败返回结构化错误，由界面提示用户，不静默吞掉。
 *  - 支持按需单文件读写（loadOne / saveOne）与批量加载（loadAll），每次加载返回独立 issues 避免累积重复。
 */

const fs = require('node:fs');
const path = require('node:path');

const SCHEMA_VERSION = 1;

const FILES = {
  tasks: 'tasks.json',
  settings: 'settings.json',
  session: 'session.json'
};

function nowIso() {
  return new Date().toISOString();
}

function safeUnlink(filePath) {
  try {
    fs.unlinkSync(filePath);
  } catch (_) {
    /* 忽略清理失败 */
  }
}

/** 原子写：先写临时文件并 fsync，再 rename 覆盖；失败时清理临时文件 */
function writeJsonAtomic(target, data) {
  const dir = path.dirname(target);
  const stamp = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  const tmp = path.join(dir, '.' + path.basename(target) + '.' + process.pid + '.' + stamp + '.tmp');
  const payload = JSON.stringify(data, null, 2);
  let fd = null;
  try {
    fd = fs.openSync(tmp, 'w');
    fs.writeFileSync(fd, payload, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, target);
  } catch (error) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch (_) {
        /* 忽略关闭失败 */
      }
    }
    safeUnlink(tmp);
    throw error;
  }
}

/**
 * 读取并解析一个 JSON 文件。
 * @returns {{ok:true, data:any, existed:boolean} | {ok:false, error:string, corrupt:boolean, backupPath?:string, existed:boolean}}
 */
function readJsonFile(target, options) {
  const opts = options || {};
  let raw;
  try {
    raw = fs.readFileSync(target, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return { ok: false, error: 'missing', corrupt: false, existed: false };
    }
    return {
      ok: false,
      error: String((error && error.message) || error),
      corrupt: false,
      existed: true
    };
  }

  try {
    const data = JSON.parse(raw);
    return { ok: true, data, existed: true };
  } catch (error) {
    let backupPath = null;
    if (opts.backupCorrupt !== false) {
      backupPath = target + '.corrupt-' + Date.now() + '.json';
      try {
        fs.renameSync(target, backupPath);
      } catch (_) {
        backupPath = null;
      }
    }
    return {
      ok: false,
      error: String((error && error.message) || error),
      corrupt: true,
      backupPath,
      existed: true
    };
  }
}

function createStore(options) {
  const opts = options || {};
  const dir = opts.dir;
  if (!dir) throw new Error('createStore 需要 dir');

  const issues = [];
  // Existing installations keep their original files until the first restore.
  // A single atomic pointer switches all three files after the inactive set is durable.
  const pointer = path.join(dir, 'active-data.json');
  const slots = ['data-a', 'data-b'];
  const active = readJsonFile(pointer, { backupCorrupt: false });
  if (active.existed && (!active.ok || !slots.includes(active.data))) {
    throw new Error('无法读取当前数据目录记录');
  }
  let slot = active.ok ? active.data : '';
  function filesIn(folder) {
    return Object.fromEntries(Object.entries(FILES).map(([kind, name]) => [kind, path.join(dir, folder, name)]));
  }
  const paths = filesIn(slot);

  function replaceAll(data) {
    const nextSlot = slot === slots[0] ? slots[1] : slots[0];
    const target = filesIn(nextSlot);
    fs.mkdirSync(path.join(dir, nextSlot), { recursive: true });
    for (const kind of Object.keys(FILES)) writeJsonAtomic(target[kind], envelope(kind, data[kind]));
    writeJsonAtomic(pointer, nextSlot);
    slot = nextSlot;
    Object.assign(paths, target);
  }

  function isManagedPath(file) {
    const relative = path.relative(fs.realpathSync(dir), path.join(fs.realpathSync(path.dirname(file)), path.basename(file)));
    const first = relative.split(path.sep)[0].toLowerCase();
    return slots.includes(first) || [...Object.values(FILES), path.basename(pointer)].includes(relative.toLowerCase());
  }

  function ensureDir() {
    fs.mkdirSync(dir, { recursive: true });
  }

  function envelope(kind, data) {
    return { version: SCHEMA_VERSION, kind, savedAt: nowIso(), data };
  }

  function unwrap(kind, parsed) {
    if (parsed && typeof parsed === 'object' && parsed.kind === kind && 'data' in parsed) {
      return { data: parsed.data, version: parsed.version };
    }
    // 兼容没有 envelope 的裸数据
    if (parsed && typeof parsed === 'object') return { data: parsed, version: 0 };
    return { data: null, version: -1 };
  }

  function loadOneInternal(kind, collector) {
    if (!Object.prototype.hasOwnProperty.call(paths, kind)) {
      return null;
    }
    const result = readJsonFile(paths[kind]);
    if (!result.ok) {
      if (result.corrupt) {
        collector.push({
          kind,
          level: 'warn',
          message:
            '数据文件损坏，已备份为 ' +
            (result.backupPath ? path.basename(result.backupPath) : '(未备份)') +
            ' 并恢复默认值。'
        });
      } else if (result.existed) {
        collector.push({ kind, level: 'error', message: '无法读取数据文件：' + result.error });
      }
      return null;
    }
    const unwrapped = unwrap(kind, result.data);
    if (unwrapped.version > SCHEMA_VERSION) {
      collector.push({ kind, level: 'warn', message: '数据来自更新版本，已尽量兼容读取。' });
    }
    return unwrapped.data;
  }

  /** 读取单个数据文件，不触发其它文件 I/O */
  function loadOne(kind) {
    ensureDir();
    const localIssues = [];
    const data = loadOneInternal(kind, localIssues);
    if (localIssues.length > 0) issues.push.apply(issues, localIssues);
    return data;
  }

  /**
   * 一次性载入全部数据。
   * 每次调用只返回本次加载产生的 issues，避免多次 loadAll 重复叠加旧告警。
   * @returns {{tasks:any, settings:any, session:any, issues:Array}}
   */
  function loadAll() {
    ensureDir();
    const batchIssues = [];
    const data = {
      tasks: loadOneInternal('tasks', batchIssues),
      settings: loadOneInternal('settings', batchIssues),
      session: loadOneInternal('session', batchIssues)
    };
    issues.length = 0;
    issues.push.apply(issues, batchIssues);
    return {
      tasks: data.tasks,
      settings: data.settings,
      session: data.session,
      issues: batchIssues.slice()
    };
  }

  function saveOne(kind, data) {
    if (!Object.prototype.hasOwnProperty.call(paths, kind)) {
      return { ok: false, error: 'unknown_kind' };
    }
    try {
      ensureDir();
      writeJsonAtomic(paths[kind], envelope(kind, data));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: String((error && error.message) || error) };
    }
  }

  function saveAll(data) {
    const out = { ok: true, errors: [] };
    for (const kind of Object.keys(FILES)) {
      if (data && Object.prototype.hasOwnProperty.call(data, kind)) {
        const result = saveOne(kind, data[kind]);
        if (!result.ok) {
          out.ok = false;
          out.errors.push({ kind, error: result.error });
        }
      }
    }
    return out;
  }

  function info() {
    return {
      dir,
      files: Object.assign({}, paths),
      schemaVersion: SCHEMA_VERSION
    };
  }

  function takeIssues() {
    const copy = issues.slice();
    issues.length = 0;
    return copy;
  }

  return {
    dir,
    paths,
    SCHEMA_VERSION,
    loadOne,
    loadAll,
    saveOne,
    saveAll,
    replaceAll,
    isManagedPath,
    info,
    takeIssues,
    ensureDir
  };
}

module.exports = {
  SCHEMA_VERSION,
  FILES,
  createStore,
  readJsonFile,
  writeJsonAtomic
};

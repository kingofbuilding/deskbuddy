'use strict';

/**
 * 便携版打包脚本：从已安装的 Electron 运行时组装免安装目录。
 */

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version || '1.3.0';
const output = path.join(root, 'dist', 'submission-' + Date.now(), 'DeskBuddy');
const runtime = path.join(root, 'node_modules', 'electron', 'dist');

if (!fs.existsSync(runtime)) {
  console.error('找不到 Electron 运行时，请先执行 npm install');
  process.exit(1);
}

fs.mkdirSync(output, { recursive: true });
for (const entry of fs.readdirSync(runtime)) {
  fs.cpSync(path.join(runtime, entry), path.join(output, entry), { recursive: true });
}

fs.renameSync(path.join(output, 'electron.exe'), path.join(output, 'DeskBuddy.exe'));
if (fs.existsSync(path.join(output, 'electron_wer.dll'))) {
  fs.renameSync(path.join(output, 'electron_wer.dll'), path.join(output, 'DeskBuddy_wer.dll'));
}

const application = path.join(output, 'resources', 'app');
fs.mkdirSync(application, { recursive: true });
fs.cpSync(path.join(root, 'src'), path.join(application, 'src'), { recursive: true });
fs.writeFileSync(
  path.join(application, 'package.json'),
  JSON.stringify(
    {
      name: pkg.name || 'deskbuddy',
      productName: 'DeskBuddy',
      version,
      description: pkg.description || '鲸鱼娘桌面宠物与专注提醒',
      main: pkg.main || 'src/main/main.js',
      license: pkg.license || 'MIT'
    },
    null,
    2
  )
);

const guideSrc = path.join(root, 'submission', '运行说明.txt');
if (fs.existsSync(guideSrc)) {
  fs.copyFileSync(guideSrc, path.join(output, '运行说明.txt'));
}

fs.writeFileSync(
  path.join(output, '兼容启动.cmd'),
  '@echo off\r\nset "ELECTRON_RUN_AS_NODE="\r\nstart "" "%~dp0DeskBuddy.exe" --no-sandbox --disable-gpu\r\nexit /b\r\n'
);

fs.mkdirSync(path.join(root, '.tmp'), { recursive: true });
fs.writeFileSync(
  path.join(root, '.tmp', 'portable-build.json'),
  JSON.stringify(
    { output, executable: path.join(output, 'DeskBuddy.exe'), version },
    null,
    2
  )
);

console.log(output);

'use strict';

/**
 * 任务栏常驻小控制台交互脚本。
 */
const api = window.deskbuddy;

document.getElementById('recover').addEventListener('click', () => {
  api.window.recover().catch(() => {});
});

document.getElementById('hide').addEventListener('click', () => {
  api.window.hidePet().catch(() => {});
});

document.getElementById('quit').addEventListener('click', () => {
  api.window.quit().catch(() => {});
});

document.querySelectorAll('[data-panel]').forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      await api.window.showPet();
      await api.window.openPanel(button.dataset.panel);
    } catch (_) {
      /* 忽略瞬时窗口状态异常 */
    }
  });
});

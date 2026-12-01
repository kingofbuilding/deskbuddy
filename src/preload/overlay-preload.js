'use strict';

/**
 * 全屏特效覆盖层的 preload。
 * 只暴露白名单事件监听与就绪上报，没有任何文件或系统能力。
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deskbuddyOverlay', {
  onPlay: (handler) => {
    if (typeof handler !== 'function') return () => {};
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on('overlay:play', listener);
    return () => ipcRenderer.removeListener('overlay:play', listener);
  },
  onAnchor: (handler) => {
    if (typeof handler !== 'function') return () => {};
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on('overlay:anchor', listener);
    return () => ipcRenderer.removeListener('overlay:anchor', listener);
  },
  ready: () => {
    ipcRenderer.send('overlay:ready');
  }
});

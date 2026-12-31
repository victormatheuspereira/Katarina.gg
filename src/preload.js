'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app', {
  chamar: (acao, dado) => ipcRenderer.invoke('acao', acao, dado),
  ouvir: (canal, fn) => { if (['estado', 'fala', 'gravar', 'mover'].includes(canal)) ipcRenderer.on(canal, (_e, d) => fn(d)); },
});

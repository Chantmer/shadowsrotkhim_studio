'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('studio', {
  call: async (name, ...args) => {
    const r = await ipcRenderer.invoke('api', name, args);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  },
});

/**
 * FolioForge - Electron Preload Script
 *
 * Exposes a secure, context-isolated bridge between the Electron main process
 * and the browser-based FolioForge Studio renderer.
 */
import { contextBridge, ipcRenderer } from 'electron';
const api = {
    isElectron: true,
    platform: process.platform,
    getEnvironmentInfo: () => ipcRenderer.invoke('folioforge:get-environment-info'),
    loadSampleProject: () => ipcRenderer.invoke('folioforge:load-sample-project'),
    openProjectFile: () => ipcRenderer.invoke('folioforge:open-project-dialog'),
    saveProjectFile: (project, filePath) => ipcRenderer.invoke('folioforge:save-project', { project, filePath }),
    saveMarkdownFile: (content, filePath, title) => ipcRenderer.invoke('folioforge:save-markdown', { content, filePath, title }),
    importCustomFont: (projectFilePath) => ipcRenderer.invoke('folioforge:import-custom-font', { projectFilePath }),
    exportEpub: (project, targetPath) => ipcRenderer.invoke('folioforge:export-epub', { project, targetPath }),
    exportPdf: (project, targetPath) => ipcRenderer.invoke('folioforge:export-pdf', { project, targetPath }),
    importMarkdownText: (content) => ipcRenderer.invoke('folioforge:import-markdown', { content }),
    revealInFolder: (filePath) => ipcRenderer.invoke('folioforge:reveal-item', filePath),
    openProjectDirectory: (projectFilePath) => ipcRenderer.invoke('folioforge:open-project-directory', projectFilePath),
    openExternal: (url) => ipcRenderer.invoke('folioforge:open-external', url),
    onMenuAction: (callback) => {
        const handler = (_event, action) => callback(action);
        ipcRenderer.on('folioforge:menu-action', handler);
        return () => {
            ipcRenderer.removeListener('folioforge:menu-action', handler);
        };
    },
    onProjectLoaded: (callback) => {
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('folioforge:project-loaded', handler);
        return () => {
            ipcRenderer.removeListener('folioforge:project-loaded', handler);
        };
    },
    onToast: (callback) => {
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('folioforge:toast', handler);
        return () => {
            ipcRenderer.removeListener('folioforge:toast', handler);
        };
    }
};
contextBridge.exposeInMainWorld('kerningNative', api);
contextBridge.exposeInMainWorld('folioforgeNative', api);
//# sourceMappingURL=preload.js.map
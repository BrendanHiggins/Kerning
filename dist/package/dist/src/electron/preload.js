/**
 * FolioForge - Electron Preload Script
 *
 * Exposes a secure, context-isolated bridge between the Electron main process
 * and the browser-based FolioForge Studio renderer.
 *
 * Note: Electron preload scripts (.js) execute inside a CommonJS wrapper even when
 * package.json sets "type": "module". Using require('electron') without top-level
 * ESM import/export ensures compatibility across both tsc and Bun bundler builds.
 */
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { contextBridge, ipcRenderer } = require('electron');
const api = {
    isElectron: true,
    platform: process.platform,
    getEnvironmentInfo: () => ipcRenderer.invoke('folioforge:get-environment-info'),
    loadSampleProject: () => ipcRenderer.invoke('folioforge:load-sample-project'),
    openProjectFile: () => ipcRenderer.invoke('folioforge:open-project-dialog'),
    openProjectPath: (filePath) => ipcRenderer.invoke('folioforge:open-project-path', filePath),
    createProject: (project, manuscriptFilename) => ipcRenderer.invoke('folioforge:create-project', { project, manuscriptFilename }),
    relinkManuscript: (options) => ipcRenderer.invoke('folioforge:relink-manuscript', options),
    openMarkdownFile: (defaultDir) => ipcRenderer.invoke('folioforge:open-markdown-dialog', { defaultDir }),
    readMarkdownFile: (filePath) => ipcRenderer.invoke('folioforge:read-markdown-file', filePath),
    confirmUnsavedChanges: (action) => ipcRenderer.invoke('folioforge:confirm-unsaved', { action }),
    saveProjectFile: (project, filePath, defaultDir) => ipcRenderer.invoke('folioforge:save-project', { project, filePath, defaultDir }),
    saveMarkdownFile: (content, filePath, title, defaultDir, projectFilePath) => ipcRenderer.invoke('folioforge:save-markdown', { content, filePath, title, defaultDir, projectFilePath }),
    importCustomFont: (arg) => ipcRenderer.invoke('folioforge:import-custom-font', arg && typeof arg === 'object' ? { role: arg.role || 'body', projectFilePath: arg.projectFilePath || undefined } : { role: 'body', projectFilePath: arg }),
    selectCoverImage: (projectFilePath) => ipcRenderer.invoke('folioforge:select-cover-image', { projectFilePath: projectFilePath || undefined }),
    exportEpub: (project, targetPath, projectFilePath) => ipcRenderer.invoke('folioforge:export-epub', { project, targetPath, projectFilePath: projectFilePath || undefined }),
    exportPdf: (project, targetPath, projectFilePath) => ipcRenderer.invoke('folioforge:export-pdf', { project, targetPath, projectFilePath: projectFilePath || undefined }),
    importMarkdownText: (content) => ipcRenderer.invoke('folioforge:import-markdown', { content }),
    resolveAsset: (assetName, contextPath) => ipcRenderer.invoke('folioforge:resolve-asset', { assetName, contextPath }),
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
export {};
//# sourceMappingURL=preload.js.map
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
const { contextBridge, ipcRenderer } = require('electron') as typeof import('electron');

type BookProject = import('../types/book.js').BookProject;
type CustomFontDefinition = import('../types/book.js').CustomFontDefinition;

interface NativeApi {
  isElectron: boolean;
  platform: string;
  getEnvironmentInfo: () => Promise<{
    appVersion: string;
    electronVersion: string;
    nodeVersion: string;
    bunVersion?: string;
    platform: string;
  }>;
  loadSampleProject: () => Promise<{ success: boolean; project?: BookProject; error?: string }>;
  openProjectFile: () => Promise<{ canceled: boolean; filePath?: string; project?: BookProject; missingFonts?: string[]; relinked?: boolean; manuscriptUnlinked?: boolean; error?: string }>;
  openProjectPath?: (filePath: string) => Promise<{ canceled: boolean; filePath?: string; project?: BookProject; missingFonts?: string[]; relinked?: boolean; manuscriptUnlinked?: boolean; notFound?: boolean; error?: string }>;
  createProject?: (project: BookProject, manuscriptFilename?: string) => Promise<{ canceled: boolean; filePath?: string; manuscriptPath?: string; error?: string }>;
  relinkManuscript?: (options?: { projectFilePath?: string; defaultDir?: string }) => Promise<{ canceled: boolean; filePath?: string; relativePath?: string; content?: string; error?: string }>;
  openMarkdownFile?: (defaultDir?: string) => Promise<{ canceled: boolean; filePath?: string; content?: string; error?: string }>;
  readMarkdownFile?: (filePath: string) => Promise<{ success: boolean; filePath?: string; content?: string; error?: string; notFound?: boolean }>;
  confirmUnsavedChanges?: (action?: string) => Promise<'save' | 'discard' | 'cancel'>;
  saveProjectFile: (project: BookProject, filePath?: string, defaultDir?: string) => Promise<{ canceled: boolean; filePath?: string; manuscript?: { path: string; absolutePath?: string }; error?: string }>;
  saveMarkdownFile?: (content: string, filePath?: string, title?: string, defaultDir?: string, projectFilePath?: string) => Promise<{ canceled: boolean; filePath?: string; error?: string }>;
  importCustomFont?: (arg?: string | { role?: 'body' | 'heading' | 'inset'; projectFilePath?: string | null }) => Promise<{ canceled: boolean; font?: CustomFontDefinition; error?: string }>;
  selectCoverImage?: (projectFilePath?: string | null) => Promise<{ canceled: boolean; path?: string; dataUrl?: string; fileName?: string; error?: string }>;
  exportEpub: (project: BookProject, targetPath?: string, projectFilePath?: string | null) => Promise<{ canceled: boolean; filePath?: string; sizeBytes?: number; warnings?: string[]; error?: string }>;
  exportPdf: (project: BookProject, targetPath?: string, projectFilePath?: string | null) => Promise<{ canceled: boolean; filePath?: string; sizeBytes?: number; error?: string }>;
  importMarkdownText: (content: string) => Promise<{ success: boolean; project?: BookProject; error?: string }>;
  resolveAsset?: (assetName: string, contextPath?: string) => Promise<{ success: boolean; filePath?: string; dataUrl?: string; error?: string }>;
  revealInFolder: (filePath: string) => Promise<void>;
  openProjectDirectory?: (projectFilePath?: string) => Promise<{ success: boolean; dirPath?: string; error?: string }>;
  openExternal: (url: string) => Promise<void>;
  onMenuAction: (callback: (action: string) => void) => () => void;
  onProjectLoaded?: (callback: (data: { project: BookProject; filePath: string; missingFonts?: string[] }) => void) => () => void;
  onToast?: (callback: (data: { message: string }) => void) => () => void;
}

const api: NativeApi = {
  isElectron: true,
  platform: process.platform,

  getEnvironmentInfo: () => ipcRenderer.invoke('folioforge:get-environment-info'),
  loadSampleProject: () => ipcRenderer.invoke('folioforge:load-sample-project'),
  openProjectFile: () => ipcRenderer.invoke('folioforge:open-project-dialog'),
  openProjectPath: (filePath: string) => ipcRenderer.invoke('folioforge:open-project-path', filePath),
  createProject: (project: BookProject, manuscriptFilename?: string) => ipcRenderer.invoke('folioforge:create-project', { project, manuscriptFilename }),
  relinkManuscript: (options?: { projectFilePath?: string; defaultDir?: string }) => ipcRenderer.invoke('folioforge:relink-manuscript', options),
  openMarkdownFile: (defaultDir?: string) => ipcRenderer.invoke('folioforge:open-markdown-dialog', { defaultDir }),
  readMarkdownFile: (filePath: string) => ipcRenderer.invoke('folioforge:read-markdown-file', filePath),
  confirmUnsavedChanges: (action?: string) => ipcRenderer.invoke('folioforge:confirm-unsaved', { action }),
  saveProjectFile: (project: BookProject, filePath?: string, defaultDir?: string) => ipcRenderer.invoke('folioforge:save-project', { project, filePath, defaultDir }),
  saveMarkdownFile: (content: string, filePath?: string, title?: string, defaultDir?: string, projectFilePath?: string) => ipcRenderer.invoke('folioforge:save-markdown', { content, filePath, title, defaultDir, projectFilePath }),
  importCustomFont: (arg?: any) => ipcRenderer.invoke('folioforge:import-custom-font',
    arg && typeof arg === 'object' ? { role: arg.role || 'body', projectFilePath: arg.projectFilePath || undefined } : { role: 'body', projectFilePath: arg }),
  selectCoverImage: (projectFilePath?: string | null) => ipcRenderer.invoke('folioforge:select-cover-image', { projectFilePath: projectFilePath || undefined }),
  exportEpub: (project: BookProject, targetPath?: string, projectFilePath?: string | null) => ipcRenderer.invoke('folioforge:export-epub', { project, targetPath, projectFilePath: projectFilePath || undefined }),
  exportPdf: (project: BookProject, targetPath?: string, projectFilePath?: string | null) => ipcRenderer.invoke('folioforge:export-pdf', { project, targetPath, projectFilePath: projectFilePath || undefined }),
  importMarkdownText: (content: string) => ipcRenderer.invoke('folioforge:import-markdown', { content }),
  resolveAsset: (assetName: string, contextPath?: string) => ipcRenderer.invoke('folioforge:resolve-asset', { assetName, contextPath }),
  revealInFolder: (filePath: string) => ipcRenderer.invoke('folioforge:reveal-item', filePath),
  openProjectDirectory: (projectFilePath?: string) => ipcRenderer.invoke('folioforge:open-project-directory', projectFilePath),
  openExternal: (url: string) => ipcRenderer.invoke('folioforge:open-external', url),

  onMenuAction: (callback: (action: string) => void) => {
    const handler = (_event: any, action: string) => callback(action);
    ipcRenderer.on('folioforge:menu-action', handler);
    return () => {
      ipcRenderer.removeListener('folioforge:menu-action', handler);
    };
  },

  onProjectLoaded: (callback: (data: { project: BookProject; filePath: string }) => void) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on('folioforge:project-loaded', handler);
    return () => {
      ipcRenderer.removeListener('folioforge:project-loaded', handler);
    };
  },

  onToast: (callback: (data: { message: string }) => void) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on('folioforge:toast', handler);
    return () => {
      ipcRenderer.removeListener('folioforge:toast', handler);
    };
  }
};

contextBridge.exposeInMainWorld('kerningNative', api);
contextBridge.exposeInMainWorld('folioforgeNative', api);

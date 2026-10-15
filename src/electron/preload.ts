/**
 * FolioForge - Electron Preload Script
 * 
 * Exposes a secure, context-isolated bridge between the Electron main process
 * and the browser-based FolioForge Studio renderer.
 */

import { contextBridge, ipcRenderer } from 'electron';
import type { BookProject, CustomFontDefinition } from '../types/book.js';

export interface NativeApi {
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
  openProjectFile: () => Promise<{ canceled: boolean; filePath?: string; project?: BookProject; missingFonts?: string[]; error?: string }>;
  saveProjectFile: (project: BookProject, filePath?: string) => Promise<{ canceled: boolean; filePath?: string; error?: string }>;
  saveMarkdownFile?: (content: string, filePath?: string, title?: string) => Promise<{ canceled: boolean; filePath?: string; error?: string }>;
  importCustomFont?: (projectFilePath?: string) => Promise<{ canceled: boolean; font?: CustomFontDefinition; error?: string }>;
  exportEpub: (project: BookProject, targetPath?: string) => Promise<{ canceled: boolean; filePath?: string; sizeBytes?: number; warnings?: string[]; error?: string }>;
  exportPdf: (project: BookProject, targetPath?: string) => Promise<{ canceled: boolean; filePath?: string; sizeBytes?: number; error?: string }>;
  importMarkdownText: (content: string) => Promise<{ success: boolean; project?: BookProject; error?: string }>;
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
  saveProjectFile: (project: BookProject, filePath?: string) => ipcRenderer.invoke('folioforge:save-project', { project, filePath }),
  saveMarkdownFile: (content: string, filePath?: string, title?: string) => ipcRenderer.invoke('folioforge:save-markdown', { content, filePath, title }),
  importCustomFont: (projectFilePath?: string) => ipcRenderer.invoke('folioforge:import-custom-font', { projectFilePath }),
  exportEpub: (project: BookProject, targetPath?: string) => ipcRenderer.invoke('folioforge:export-epub', { project, targetPath }),
  exportPdf: (project: BookProject, targetPath?: string) => ipcRenderer.invoke('folioforge:export-pdf', { project, targetPath }),
  importMarkdownText: (content: string) => ipcRenderer.invoke('folioforge:import-markdown', { content }),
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

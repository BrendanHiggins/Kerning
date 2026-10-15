/**
 * FolioForge - Electron Preload Script
 *
 * Exposes a secure, context-isolated bridge between the Electron main process
 * and the browser-based FolioForge Studio renderer.
 */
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
    loadSampleProject: () => Promise<{
        success: boolean;
        project?: BookProject;
        error?: string;
    }>;
    openProjectFile: () => Promise<{
        canceled: boolean;
        filePath?: string;
        project?: BookProject;
        missingFonts?: string[];
        error?: string;
    }>;
    saveProjectFile: (project: BookProject, filePath?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        error?: string;
    }>;
    saveMarkdownFile?: (content: string, filePath?: string, title?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        error?: string;
    }>;
    importCustomFont?: (projectFilePath?: string) => Promise<{
        canceled: boolean;
        font?: CustomFontDefinition;
        error?: string;
    }>;
    exportEpub: (project: BookProject, targetPath?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        sizeBytes?: number;
        warnings?: string[];
        error?: string;
    }>;
    exportPdf: (project: BookProject, targetPath?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        sizeBytes?: number;
        error?: string;
    }>;
    importMarkdownText: (content: string) => Promise<{
        success: boolean;
        project?: BookProject;
        error?: string;
    }>;
    revealInFolder: (filePath: string) => Promise<void>;
    openProjectDirectory?: (projectFilePath?: string) => Promise<{
        success: boolean;
        dirPath?: string;
        error?: string;
    }>;
    openExternal: (url: string) => Promise<void>;
    onMenuAction: (callback: (action: string) => void) => () => void;
    onProjectLoaded?: (callback: (data: {
        project: BookProject;
        filePath: string;
        missingFonts?: string[];
    }) => void) => () => void;
    onToast?: (callback: (data: {
        message: string;
    }) => void) => () => void;
}
//# sourceMappingURL=preload.d.ts.map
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
        relinked?: boolean;
        manuscriptUnlinked?: boolean;
        error?: string;
    }>;
    openProjectPath?: (filePath: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        project?: BookProject;
        missingFonts?: string[];
        relinked?: boolean;
        manuscriptUnlinked?: boolean;
        notFound?: boolean;
        error?: string;
    }>;
    createProject?: (project: BookProject, manuscriptFilename?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        manuscriptPath?: string;
        error?: string;
    }>;
    relinkManuscript?: (options?: {
        projectFilePath?: string;
        defaultDir?: string;
    }) => Promise<{
        canceled: boolean;
        filePath?: string;
        relativePath?: string;
        content?: string;
        error?: string;
    }>;
    openMarkdownFile?: (defaultDir?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        content?: string;
        error?: string;
    }>;
    readMarkdownFile?: (filePath: string) => Promise<{
        success: boolean;
        filePath?: string;
        content?: string;
        error?: string;
        notFound?: boolean;
    }>;
    confirmUnsavedChanges?: (action?: string) => Promise<'save' | 'discard' | 'cancel'>;
    saveProjectFile: (project: BookProject, filePath?: string, defaultDir?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        error?: string;
    }>;
    saveMarkdownFile?: (content: string, filePath?: string, title?: string, defaultDir?: string, projectFilePath?: string) => Promise<{
        canceled: boolean;
        filePath?: string;
        error?: string;
    }>;
    importCustomFont?: (arg?: string | {
        role?: 'body' | 'heading' | 'inset';
        projectFilePath?: string | null;
    }) => Promise<{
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
    resolveAsset?: (assetName: string, contextPath?: string) => Promise<{
        success: boolean;
        filePath?: string;
        dataUrl?: string;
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
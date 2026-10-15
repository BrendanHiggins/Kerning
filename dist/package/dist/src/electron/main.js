/**
 * FolioForge - Electron Main Process Entrypoint
 *
 * Manages the native desktop application window, system menus, file dialogs,
 * and IPC communications for book layout editing, live Paged.js preview,
 * EPUB 3 compilation, and native Chromium print-to-PDF export.
 */
import { app, BrowserWindow, Menu, ipcMain, dialog, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';
import { DesktopBridge } from './desktop-bridge.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Detect project root directory (handles dist/electron, dist/src/electron, dist/package, and src/electron execution)
const rootDir = fs.existsSync(path.join(__dirname, '../../../web-preview/index.html'))
    ? path.resolve(__dirname, '../../..')
    : fs.existsSync(path.join(__dirname, '../../web-preview/index.html'))
        ? path.resolve(__dirname, '../..')
        : fs.existsSync(path.join(__dirname, '../web-preview/index.html'))
            ? path.resolve(__dirname, '..')
            : process.cwd();
const desktopBridge = new DesktopBridge(rootDir);
let mainWindow = null;
function resolvePreloadScript() {
    const candidates = [
        path.join(__dirname, 'preload.js'),
        path.join(rootDir, 'dist/electron/preload.js'),
        path.join(rootDir, 'dist/src/electron/preload.js'),
        path.join(__dirname, '../electron/preload.js')
    ];
    return candidates.find(p => fs.existsSync(p)) || path.join(__dirname, 'preload.js');
}
function resolveStudioHtml() {
    const candidates = [
        path.join(rootDir, 'web-preview/index.html'),
        path.join(rootDir, 'dist/web-preview/index.html'),
        path.join(__dirname, '../../web-preview/index.html'),
        path.join(__dirname, '../web-preview/index.html')
    ];
    return candidates.find(p => fs.existsSync(p)) || path.join(rootDir, 'web-preview/index.html');
}
function resolveAppIcon() {
    const candidates = [
        path.join(rootDir, 'icons/pencil-ruler.png'),
        path.join(rootDir, 'web-preview/icons/pencil-ruler.png'),
        path.join(rootDir, 'dist/icons/pencil-ruler.png'),
        path.join(__dirname, '../../icons/pencil-ruler.png'),
        path.join(__dirname, '../icons/pencil-ruler.png'),
        path.join(__dirname, 'icons/pencil-ruler.png'),
        path.join(__dirname, '../web-preview/icons/pencil-ruler.png'),
        path.join(rootDir, 'icons/book-cover.png'),
        path.join(rootDir, 'web-preview/icons/book-cover.png'),
        path.join(rootDir, 'dist/icons/book-cover.png'),
        path.join(__dirname, '../../icons/book-cover.png'),
        path.join(__dirname, '../icons/book-cover.png'),
        path.join(__dirname, 'icons/book-cover.png'),
        path.join(__dirname, '../web-preview/icons/book-cover.png')
    ];
    return candidates.find(p => fs.existsSync(p));
}
function createMainWindow() {
    const appIcon = resolveAppIcon();
    const win = new BrowserWindow({
        width: 1400,
        height: 920,
        minWidth: 1024,
        minHeight: 680,
        backgroundColor: '#1e1f29',
        title: 'Kerning — The Easy Book Formatter',
        icon: appIcon,
        autoHideMenuBar: true,
        webPreferences: {
            preload: resolvePreloadScript(),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        }
    });
    win.setMenu(null);
    win.removeMenu();
    win.setMenuBarVisibility(false);
    win.autoHideMenuBar = true;
    Menu.setApplicationMenu(null);
    if (appIcon && process.platform === 'darwin' && app.dock) {
        try {
            app.dock.setIcon(appIcon);
        }
        catch {
            // Ignore if dock API unavailable in current environment
        }
    }
    const previewHtmlPath = resolveStudioHtml();
    if (fs.existsSync(previewHtmlPath)) {
        win.loadFile(previewHtmlPath);
    }
    else {
        console.error(`FolioForge Studio HTML not found at: ${previewHtmlPath}`);
    }
    win.webContents.on('did-finish-load', () => {
        win.webContents.setVisualZoomLevelLimits(1, 1);
    });
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('http:') || url.startsWith('https:')) {
            shell.openExternal(url);
        }
        return { action: 'deny' };
    });
    mainWindow = win;
    win.on('closed', () => {
        mainWindow = null;
    });
    setupLiveReload(win);
    return win;
}
function setupLiveReload(win) {
    const isDev = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';
    if (!isDev)
        return;
    const previewHtmlPath = resolveStudioHtml();
    let debounceTimer = null;
    try {
        const watcher = fs.watch(previewHtmlPath, () => {
            if (debounceTimer)
                clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                if (!win.isDestroyed()) {
                    console.log('[Dev Live-Reload] Studio HTML change detected. Reloading window...');
                    win.webContents.reload();
                }
            }, 150);
        });
        win.on('closed', () => {
            try {
                watcher.close();
            }
            catch { }
        });
    }
    catch (err) {
        // Non-fatal watch fallback
    }
}
// -------------------------------------------------------------------------
// IPC Handlers
// -------------------------------------------------------------------------
ipcMain.handle('folioforge:open-project-directory', async (_event, projectFilePath) => {
    try {
        let dirToOpen = path.join(rootDir, 'output');
        if (projectFilePath) {
            const candidate = fs.existsSync(projectFilePath) && fs.statSync(projectFilePath).isDirectory()
                ? projectFilePath
                : path.dirname(projectFilePath);
            if (fs.existsSync(candidate))
                dirToOpen = candidate;
        }
        if (!fs.existsSync(dirToOpen))
            fs.mkdirSync(dirToOpen, { recursive: true });
        await shell.openPath(dirToOpen);
        return { success: true, dirPath: dirToOpen };
    }
    catch (err) {
        return { success: false, error: err.message };
    }
});
ipcMain.handle('folioforge:get-environment-info', async () => {
    return {
        appVersion: app.getVersion(),
        electronVersion: process.versions.electron || 'unknown',
        nodeVersion: process.versions.node,
        bunVersion: process.env.BUN_VERSION || globalThis.Bun?.version,
        platform: process.platform
    };
});
ipcMain.handle('folioforge:load-sample-project', async () => {
    try {
        const project = desktopBridge.loadSampleProject();
        return { success: true, project };
    }
    catch (err) {
        return { success: false, error: err.message };
    }
});
ipcMain.handle('folioforge:open-project-dialog', async () => {
    try {
        const win = mainWindow || BrowserWindow.getFocusedWindow() || undefined;
        const dialogOptions = {
            title: 'Open Kerning Project or Manuscript',
            properties: ['openFile'],
            filters: [
                { name: 'All Supported Formats (*.kerning, *.md, *.json)', extensions: ['kerning', 'md', 'markdown', 'json'] },
                { name: 'Kerning Project (*.kerning)', extensions: ['kerning'] },
                { name: 'Markdown Manuscript (*.md)', extensions: ['md', 'markdown'] },
                { name: 'Project JSON (*.json)', extensions: ['json'] }
            ]
        };
        const result = win
            ? await dialog.showOpenDialog(win, dialogOptions)
            : await dialog.showOpenDialog(dialogOptions);
        if (result.canceled || result.filePaths.length === 0) {
            return { canceled: true };
        }
        const filePath = result.filePaths[0];
        const loadResult = desktopBridge.loadProjectFromFile(filePath);
        if (!loadResult.success) {
            return { canceled: false, filePath, error: loadResult.error };
        }
        return {
            canceled: false,
            filePath,
            project: loadResult.project,
            missingFonts: loadResult.missingFonts
        };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:import-custom-font', async (event, payload) => {
    try {
        const win = BrowserWindow.fromWebContents(event.sender) || mainWindow || BrowserWindow.getFocusedWindow() || undefined;
        const dialogOpts = {
            title: 'Import Custom Font File',
            properties: ['openFile'],
            filters: [
                { name: 'All Supported Fonts (*.ttf, *.otf, *.woff2, *.woff)', extensions: ['ttf', 'otf', 'woff2', 'woff'] },
                { name: 'TrueType Fonts (*.ttf)', extensions: ['ttf'] },
                { name: 'OpenType Fonts (*.otf)', extensions: ['otf'] },
                { name: 'Web Fonts (*.woff2, *.woff)', extensions: ['woff2', 'woff'] },
                { name: 'All Files (*.*)', extensions: ['*'] }
            ]
        };
        const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
        if (res.canceled || res.filePaths.length === 0) {
            return { canceled: true };
        }
        const fontSourcePath = res.filePaths[0];
        const importRes = desktopBridge.importCustomFont(fontSourcePath, payload?.projectFilePath);
        if (!importRes.success || !importRes.font) {
            return { canceled: false, error: importRes.error || 'Failed to import font' };
        }
        return {
            canceled: false,
            font: {
                ...importRes.font,
                role: payload.role
            }
        };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:save-project', async (event, payload) => {
    try {
        let targetPath = payload.filePath;
        if (!targetPath) {
            const win = BrowserWindow.fromWebContents(event.sender) || mainWindow || BrowserWindow.getFocusedWindow() || undefined;
            const outDir = path.join(rootDir, 'output');
            if (!fs.existsSync(outDir)) {
                fs.mkdirSync(outDir, { recursive: true });
            }
            const defaultName = `${desktopBridge.slugify(payload.project?.metadata?.title || 'book-project')}.kerning`;
            const dialogOpts = {
                title: 'Save Kerning Project',
                defaultPath: path.join(outDir, defaultName),
                filters: [
                    { name: 'Kerning Project (*.kerning)', extensions: ['kerning'] },
                    { name: 'Kerning Project JSON (*.json)', extensions: ['json'] }
                ]
            };
            const res = win
                ? await dialog.showSaveDialog(win, dialogOpts)
                : await dialog.showSaveDialog(dialogOpts);
            if (res.canceled || !res.filePath) {
                return { canceled: true };
            }
            targetPath = res.filePath;
        }
        if (!targetPath)
            return { canceled: true };
        const saveRes = desktopBridge.saveProject(payload.project, targetPath);
        return {
            canceled: false,
            filePath: saveRes.filePath,
            error: saveRes.error
        };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:save-markdown', async (event, payload) => {
    try {
        let targetPath = payload.filePath;
        if (!targetPath || !path.isAbsolute(targetPath)) {
            const win = BrowserWindow.fromWebContents(event.sender) || mainWindow || BrowserWindow.getFocusedWindow() || undefined;
            const outDir = path.join(rootDir, 'output');
            if (!fs.existsSync(outDir)) {
                fs.mkdirSync(outDir, { recursive: true });
            }
            const defaultName = (targetPath && (targetPath.endsWith('.md') || targetPath.endsWith('.markdown')))
                ? targetPath
                : `${desktopBridge.slugify(payload.title || 'manuscript')}.md`;
            const dialogOpts = {
                title: 'Save Markdown Manuscript',
                defaultPath: path.join(outDir, defaultName),
                filters: [{ name: 'Markdown File (*.md)', extensions: ['md', 'markdown'] }]
            };
            const res = win ? await dialog.showSaveDialog(win, dialogOpts) : await dialog.showSaveDialog(dialogOpts);
            if (res.canceled || !res.filePath)
                return { canceled: true };
            targetPath = res.filePath;
        }
        const dir = path.dirname(targetPath);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(targetPath, payload.content, 'utf8');
        return { canceled: false, filePath: targetPath };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:export-epub', async (_event, payload) => {
    try {
        let targetPath = payload.targetPath;
        if (!targetPath) {
            const win = mainWindow || BrowserWindow.getFocusedWindow() || undefined;
            const defaultName = `${desktopBridge.slugify(payload.project.metadata?.title || 'novel')}.epub`;
            const dialogOpts = {
                title: 'Export EPUB 3 Publication Package',
                defaultPath: path.join(rootDir, 'output', defaultName),
                filters: [{ name: 'EPUB 3 Publication (*.epub)', extensions: ['epub'] }]
            };
            const res = win
                ? await dialog.showSaveDialog(win, dialogOpts)
                : await dialog.showSaveDialog(dialogOpts);
            if (res.canceled || !res.filePath) {
                return { canceled: true };
            }
            targetPath = res.filePath;
        }
        const exportResult = desktopBridge.exportEpub(payload.project, targetPath);
        return {
            canceled: false,
            filePath: exportResult.filePath,
            sizeBytes: exportResult.sizeBytes,
            warnings: exportResult.warnings,
            error: exportResult.error
        };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:export-pdf', async (_event, payload) => {
    let targetPath = payload.targetPath;
    try {
        const win = mainWindow || BrowserWindow.getFocusedWindow() || undefined;
        if (!targetPath) {
            const defaultName = `${desktopBridge.slugify(payload.project.metadata?.title || 'novel')}-press-ready.pdf`;
            const dialogOpts = {
                title: 'Export Press-Ready PDF via CSS Paged Media',
                defaultPath: path.join(rootDir, 'output', defaultName),
                filters: [{ name: 'PDF Document (*.pdf)', extensions: ['pdf'] }]
            };
            const res = win
                ? await dialog.showSaveDialog(win, dialogOpts)
                : await dialog.showSaveDialog(dialogOpts);
            if (res.canceled || !res.filePath) {
                return { canceled: true };
            }
            targetPath = res.filePath;
        }
        if (!targetPath)
            return { canceled: true };
        if (!win)
            throw new Error('No active window to print');
        // Generate Chromium PDF respecting CSS @page dimensions & print media
        const pdfBuffer = await win.webContents.printToPDF({
            preferCSSPageSize: true,
            printBackground: true
        });
        const dir = path.dirname(targetPath);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(targetPath, pdfBuffer);
        const stat = fs.statSync(targetPath);
        return {
            canceled: false,
            filePath: targetPath,
            sizeBytes: stat.size
        };
    }
    catch (err) {
        return {
            canceled: false,
            filePath: targetPath,
            error: err.message
        };
    }
});
ipcMain.handle('folioforge:import-markdown', async (_event, payload) => {
    try {
        const project = desktopBridge.importMarkdown(payload.content);
        return { success: true, project };
    }
    catch (err) {
        return { success: false, error: err.message };
    }
});
ipcMain.handle('folioforge:reveal-item', async (_event, filePath) => {
    if (filePath && fs.existsSync(filePath)) {
        shell.showItemInFolder(filePath);
    }
});
ipcMain.handle('folioforge:open-external', async (_event, url) => {
    if (url) {
        shell.openExternal(url);
    }
});
// -------------------------------------------------------------------------
// Lifecycle
// -------------------------------------------------------------------------
app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    mainWindow = createMainWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            mainWindow = createMainWindow();
        }
    });
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
//# sourceMappingURL=main.js.map
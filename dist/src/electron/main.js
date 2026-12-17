/**
 * FolioForge - Electron Main Process Entrypoint
 *
 * Manages the native desktop application window, system menus, file dialogs,
 * and IPC communications for book layout editing, live Paged.js preview,
 * EPUB 3 compilation, and native Chromium print-to-PDF export.
 */
import { app, BrowserWindow, Menu, ipcMain, dialog, shell, protocol, net } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import { DesktopBridge } from './desktop-bridge.js';
// Register custom asset protocol scheme as privileged for local illustrations and book art
protocol.registerSchemesAsPrivileged([
    {
        scheme: 'asset',
        privileges: {
            standard: true,
            secure: true,
            supportFetchAPI: true,
            corsEnabled: true,
            bypassCSP: true
        }
    }
]);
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
let lastOpenedFilePath = null;
function sanitizePreloadToCjs(raw) {
    return raw
        .replace(/^\s*import\s+\{\s*createRequire\s*\}\s+from\s+["']node:module["'];?\s*$/gm, '')
        .replace(/^\s*(?:var|const|let)\s+__require\s*=.*createRequire.*$/gm, '')
        .replace(/__require\(["']electron["']\)/g, 'require("electron")')
        .replace(/^\s*import\s+\{\s*contextBridge\s*,\s*ipcRenderer\s*\}\s+from\s+["']electron["'];?\s*$/gm, 'const { contextBridge, ipcRenderer } = require("electron");')
        .replace(/^\s*export\s*\{\s*\};?\s*$/gm, '');
}
function resolvePreloadScript() {
    const cjsCandidates = [
        path.join(__dirname, 'preload.cjs'),
        path.join(rootDir, 'dist/electron/preload.cjs'),
        path.join(rootDir, 'dist/src/electron/preload.cjs'),
        path.join(__dirname, '../electron/preload.cjs')
    ];
    const jsCandidates = [
        path.join(__dirname, 'preload.js'),
        path.join(rootDir, 'dist/electron/preload.js'),
        path.join(rootDir, 'dist/src/electron/preload.js'),
        path.join(__dirname, '../electron/preload.js')
    ];
    // Ensure any newer/unsynced preload.js also updates a sibling .cjs copy (or userData fallback if read-only)
    for (let i = 0; i < jsCandidates.length; i++) {
        const jsPath = jsCandidates[i];
        const cjsPath = cjsCandidates[i];
        try {
            if (!fs.existsSync(jsPath))
                continue;
            const rawJs = fs.readFileSync(jsPath, 'utf8');
            const cjs = sanitizePreloadToCjs(rawJs);
            if (cjs !== rawJs) {
                try {
                    fs.writeFileSync(jsPath, cjs, 'utf8');
                }
                catch {
                    // Ignore if read-only
                }
            }
            const needsCjsUpdate = !fs.existsSync(cjsPath) ||
                fs.statSync(jsPath).mtimeMs > fs.statSync(cjsPath).mtimeMs;
            if (needsCjsUpdate) {
                try {
                    fs.writeFileSync(cjsPath, cjs, 'utf8');
                }
                catch {
                    const userDataCjs = path.join(app.getPath('userData'), 'preload.cjs');
                    fs.mkdirSync(path.dirname(userDataCjs), { recursive: true });
                    fs.writeFileSync(userDataCjs, cjs, 'utf8');
                    return userDataCjs;
                }
            }
        }
        catch {
            // Ignore if unreadable/read-only
        }
    }
    const foundCjs = cjsCandidates.find(p => fs.existsSync(p));
    if (foundCjs)
        return foundCjs;
    for (const jsPath of jsCandidates) {
        try {
            if (fs.existsSync(jsPath)) {
                const cjs = sanitizePreloadToCjs(fs.readFileSync(jsPath, 'utf8'));
                const userDataCjs = path.join(app.getPath('userData'), 'preload.cjs');
                fs.mkdirSync(path.dirname(userDataCjs), { recursive: true });
                fs.writeFileSync(userDataCjs, cjs, 'utf8');
                return userDataCjs;
            }
        }
        catch {
            // Ignore
        }
    }
    return path.join(__dirname, 'preload.cjs');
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
    win.webContents.on('did-finish-load', async () => {
        win.webContents.setVisualZoomLevelLimits(1, 1);
        const fileArg = process.argv.slice(1).find(arg => !arg.startsWith('--') && (arg.endsWith('.kerning') || arg.endsWith('.json')) && fs.existsSync(arg));
        if (fileArg) {
            try {
                const loaded = await loadProjectWithRelocation(win, path.resolve(fileArg));
                if (loaded && loaded.project) {
                    win.webContents.send('folioforge:project-loaded', loaded);
                }
            }
            catch (err) {
                console.warn('Could not open file from argv:', err);
            }
        }
    });
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('http:') || url.startsWith('https:')) {
            shell.openExternal(url);
        }
        return { action: 'deny' };
    });
    mainWindow = win;
    // Renderer sets beforeunload when the project has unsaved changes
    win.webContents.on('will-prevent-unload', (event) => {
        const choice = dialog.showMessageBoxSync(win, {
            type: 'warning',
            title: 'Unsaved Changes',
            message: 'You have unsaved changes to this project.',
            detail: 'If you close now, your changes will be lost.',
            buttons: ['Close Without Saving', 'Cancel'],
            defaultId: 1,
            cancelId: 1,
            noLink: true
        });
        if (choice === 0)
            event.preventDefault();
    });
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
function getDialogWindow(sender) {
    return (sender && BrowserWindow.fromWebContents(sender)) || mainWindow || BrowserWindow.getFocusedWindow() || undefined;
}
/**
 * Loads a .kerning project and interactively asks the user to relocate
 * any linked assets (manuscript .md, custom fonts) that can no longer be found.
 */
async function loadProjectWithRelocation(win, filePath) {
    const loadResult = desktopBridge.loadProjectFromFile(filePath);
    if (!loadResult.success || !loadResult.project) {
        return { canceled: false, filePath, error: loadResult.error };
    }
    const project = loadResult.project;
    let relinked = false;
    let manuscriptUnlinked = false;
    const projectDir = path.dirname(filePath);
    const showBox = (opts) => win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts);
    const showOpen = (opts) => win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts);
    // 1. Missing manuscript
    if (loadResult.missingManuscript) {
        const ms = loadResult.missingManuscript;
        const displayPath = ms.absolutePath || path.resolve(projectDir, ms.path);
        const choice = await showBox({
            type: 'warning',
            title: 'Manuscript Not Found',
            message: `The manuscript linked to this project could not be found.`,
            detail: `Expected location:\n${displayPath}\n\nIt may have been moved or renamed. Locate it now, or continue with the copy saved inside the project file.`,
            buttons: ['Locate Manuscript…', 'Use Saved Copy'],
            defaultId: 0,
            cancelId: 1,
            noLink: true
        });
        let fixed = false;
        if (choice.response === 0) {
            const pick = await showOpen({
                title: `Locate Manuscript (${path.basename(ms.path || displayPath)})`,
                defaultPath: projectDir,
                properties: ['openFile'],
                filters: [{ name: 'Markdown Manuscript (*.md)', extensions: ['md', 'markdown'] }]
            });
            if (!pick.canceled && pick.filePaths[0]) {
                fixed = desktopBridge.relinkManuscript(project, pick.filePaths[0], filePath).success;
                relinked = relinked || fixed;
            }
        }
        if (!fixed) {
            delete project.manuscript;
            manuscriptUnlinked = true;
        }
    }
    // 2. Missing fonts
    const stillMissing = [];
    for (const font of loadResult.missingFontDetails || []) {
        const choice = await showBox({
            type: 'warning',
            title: 'Font Not Found',
            message: `The custom font "${font.name}" could not be found.`,
            detail: `Expected location:\n${path.resolve(projectDir, font.path || '')}\n\nLocate the font file to copy it back into the project's fonts folder, or skip to use a fallback font.`,
            buttons: ['Locate Font…', 'Skip'],
            defaultId: 0,
            cancelId: 1,
            noLink: true
        });
        let fixed = false;
        if (choice.response === 0) {
            const pick = await showOpen({
                title: `Locate Font (${font.name})`,
                defaultPath: projectDir,
                properties: ['openFile'],
                filters: [{ name: 'Fonts (*.ttf, *.otf, *.woff2, *.woff)', extensions: ['ttf', 'otf', 'woff2', 'woff'] }]
            });
            if (!pick.canceled && pick.filePaths[0]) {
                fixed = desktopBridge.relinkFont(project, font.name, pick.filePaths[0], filePath).success;
                relinked = relinked || fixed;
            }
        }
        if (!fixed)
            stillMissing.push(font.name);
    }
    lastOpenedFilePath = filePath;
    return {
        canceled: false,
        filePath,
        project,
        missingFonts: stillMissing.length > 0 ? stillMissing : undefined,
        relinked,
        manuscriptUnlinked
    };
}
ipcMain.handle('folioforge:open-project-dialog', async (event) => {
    try {
        const win = getDialogWindow(event.sender);
        const dialogOptions = {
            title: 'Open Kerning Project',
            defaultPath: app.getPath('documents'),
            properties: ['openFile'],
            filters: [
                { name: 'Kerning Project (*.kerning)', extensions: ['kerning'] },
                { name: 'Legacy Project JSON (*.json)', extensions: ['json'] }
            ]
        };
        const result = win
            ? await dialog.showOpenDialog(win, dialogOptions)
            : await dialog.showOpenDialog(dialogOptions);
        if (result.canceled || result.filePaths.length === 0) {
            return { canceled: true };
        }
        return await loadProjectWithRelocation(win, result.filePaths[0]);
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:open-project-path', async (event, filePath) => {
    try {
        let resolvedPath = filePath;
        if (resolvedPath && !fs.existsSync(resolvedPath)) {
            const baseName = path.basename(resolvedPath);
            const searchRoots = [
                app.getPath('documents'),
                app.getPath('desktop'),
                app.getPath('downloads'),
                rootDir,
                path.join(rootDir, 'output')
            ];
            let foundCandidate;
            for (const dir of searchRoots) {
                if (!dir || !fs.existsSync(dir))
                    continue;
                const direct = path.join(dir, baseName);
                if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
                    foundCandidate = direct;
                    break;
                }
                try {
                    const entries = fs.readdirSync(dir, { withFileTypes: true });
                    for (const entry of entries) {
                        if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
                            const subCandidate = path.join(dir, entry.name, baseName);
                            if (fs.existsSync(subCandidate) && fs.statSync(subCandidate).isFile()) {
                                foundCandidate = subCandidate;
                                break;
                            }
                        }
                    }
                    if (foundCandidate)
                        break;
                }
                catch { }
            }
            if (foundCandidate) {
                resolvedPath = foundCandidate;
            }
            else if (!path.isAbsolute(filePath)) {
                // Legacy relative entry in recent projects: prompt user to locate once
                const win = getDialogWindow(event.sender);
                const dialogOpts = {
                    title: `Locate Project (${baseName})`,
                    defaultPath: app.getPath('documents'),
                    properties: ['openFile'],
                    filters: [
                        { name: 'Kerning Project (*.kerning)', extensions: ['kerning'] },
                        { name: 'Legacy Project JSON (*.json)', extensions: ['json'] }
                    ]
                };
                const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
                if (res.canceled || res.filePaths.length === 0) {
                    return { canceled: true };
                }
                resolvedPath = res.filePaths[0];
            }
        }
        if (!resolvedPath || !fs.existsSync(resolvedPath)) {
            return { canceled: false, filePath, error: 'File not found', notFound: true };
        }
        return await loadProjectWithRelocation(getDialogWindow(event.sender), resolvedPath);
    }
    catch (err) {
        return { canceled: false, filePath, error: err.message };
    }
});
ipcMain.handle('folioforge:create-project', async (event, payload) => {
    try {
        const win = getDialogWindow(event.sender);
        const defaultName = `${desktopBridge.slugify(payload.project?.metadata?.title || 'untitled-book') || 'untitled-book'}.kerning`;
        const dialogOpts = {
            title: 'Create New Kerning Project',
            defaultPath: path.join(app.getPath('documents'), defaultName),
            buttonLabel: 'Create Project',
            filters: [{ name: 'Kerning Project (*.kerning)', extensions: ['kerning'] }]
        };
        const res = win ? await dialog.showSaveDialog(win, dialogOpts) : await dialog.showSaveDialog(dialogOpts);
        if (res.canceled || !res.filePath)
            return { canceled: true };
        const targetDir = path.dirname(res.filePath);
        let mdFilename = (payload.manuscriptFilename || '').trim();
        if (!mdFilename) {
            mdFilename = `${desktopBridge.slugify(payload.project?.metadata?.title || 'manuscript') || 'manuscript'}.md`;
        }
        if (!mdFilename.endsWith('.md') && !mdFilename.endsWith('.markdown')) {
            mdFilename = `${mdFilename}.md`;
        }
        const cleanMdName = path.basename(mdFilename);
        const mdAbsPath = path.join(targetDir, cleanMdName);
        payload.project.manuscript = {
            path: cleanMdName,
            absolutePath: mdAbsPath
        };
        const saveRes = desktopBridge.saveProject(payload.project, res.filePath);
        if (!saveRes.success)
            return { canceled: false, error: saveRes.error };
        return { canceled: false, filePath: saveRes.filePath, manuscriptPath: mdAbsPath };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:relink-manuscript', async (event, payload) => {
    try {
        const win = getDialogWindow(event.sender);
        const startDir = payload?.defaultDir || (payload?.projectFilePath ? path.dirname(payload.projectFilePath) : app.getPath('documents'));
        const dialogOpts = {
            title: 'Select Markdown Manuscript to Link',
            defaultPath: startDir,
            properties: ['openFile'],
            filters: [{ name: 'Markdown Manuscript (*.md)', extensions: ['md', 'markdown'] }]
        };
        const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
        if (res.canceled || res.filePaths.length === 0)
            return { canceled: true };
        const selectedFile = res.filePaths[0];
        const readRes = desktopBridge.readMarkdownFile(selectedFile);
        if (!readRes.success)
            return { canceled: false, error: readRes.error };
        let relPath = path.basename(selectedFile);
        if (payload?.projectFilePath) {
            relPath = path.relative(path.dirname(payload.projectFilePath), selectedFile).split(path.sep).join('/');
        }
        return {
            canceled: false,
            filePath: selectedFile,
            relativePath: relPath,
            content: readRes.content
        };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:open-markdown-dialog', async (event, payload) => {
    try {
        const win = getDialogWindow(event.sender);
        const dialogOpts = {
            title: 'Open Markdown Manuscript',
            defaultPath: payload?.defaultDir && fs.existsSync(payload.defaultDir) ? payload.defaultDir : app.getPath('documents'),
            properties: ['openFile'],
            filters: [{ name: 'Markdown Manuscript (*.md)', extensions: ['md', 'markdown'] }]
        };
        const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
        if (res.canceled || res.filePaths.length === 0)
            return { canceled: true };
        const readRes = desktopBridge.readMarkdownFile(res.filePaths[0]);
        if (!readRes.success)
            return { canceled: false, error: readRes.error };
        return { canceled: false, filePath: readRes.filePath, content: readRes.content };
    }
    catch (err) {
        return { canceled: false, error: err.message };
    }
});
ipcMain.handle('folioforge:read-markdown-file', async (_event, filePath) => {
    try {
        if (!filePath || !fs.existsSync(filePath)) {
            return { success: false, filePath, error: 'File not found', notFound: true };
        }
        const readRes = desktopBridge.readMarkdownFile(filePath);
        return readRes;
    }
    catch (err) {
        return { success: false, filePath, error: err.message };
    }
});
ipcMain.handle('folioforge:confirm-unsaved', async (event, payload) => {
    const win = getDialogWindow(event.sender);
    const opts = {
        type: 'warning',
        title: 'Unsaved Changes',
        message: 'Save changes to this project?',
        detail: `Your project has unsaved changes. ${payload?.action ? `If you ${payload.action} without saving, they will be lost.` : 'They will be lost if you don\'t save them.'}`,
        buttons: ['Save', 'Don\'t Save', 'Cancel'],
        defaultId: 0,
        cancelId: 2,
        noLink: true
    };
    const res = win ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts);
    return res.response === 0 ? 'save' : res.response === 1 ? 'discard' : 'cancel';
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
ipcMain.handle('folioforge:select-cover-image', async (event, payload) => {
    try {
        const win = getDialogWindow(event.sender);
        const projectPath = payload?.projectFilePath || lastOpenedFilePath || undefined;
        const defaultDir = projectPath ? path.dirname(projectPath) : app.getPath('documents');
        const dialogOpts = {
            title: 'Select eBook Cover Image (EPUB 3)',
            defaultPath: defaultDir,
            properties: ['openFile'],
            filters: [
                { name: 'Cover Images (*.jpg, *.jpeg, *.png, *.webp)', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
                { name: 'All Files (*.*)', extensions: ['*'] }
            ]
        };
        const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
        if (res.canceled || res.filePaths.length === 0) {
            return { canceled: true };
        }
        const importRes = desktopBridge.importCoverImage(res.filePaths[0], projectPath);
        if (!importRes.success) {
            return { canceled: false, error: importRes.error || 'Failed to import cover image' };
        }
        return {
            canceled: false,
            path: importRes.path,
            dataUrl: importRes.dataUrl,
            fileName: importRes.fileName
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
            const win = getDialogWindow(event.sender);
            const outDir = payload.defaultDir && fs.existsSync(payload.defaultDir) ? payload.defaultDir : app.getPath('documents');
            const defaultName = `${desktopBridge.slugify(payload.project?.metadata?.title || 'book-project')}.kerning`;
            const dialogOpts = {
                title: 'Save Kerning Project',
                defaultPath: path.join(outDir, defaultName),
                filters: [
                    { name: 'Kerning Project (*.kerning)', extensions: ['kerning'] }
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
            manuscript: saveRes.manuscript,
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
        if (targetPath && !path.isAbsolute(targetPath)) {
            const baseDir = (payload.projectFilePath && fs.existsSync(path.dirname(payload.projectFilePath)))
                ? path.dirname(payload.projectFilePath)
                : (payload.defaultDir && fs.existsSync(payload.defaultDir))
                    ? payload.defaultDir
                    : undefined;
            if (baseDir) {
                targetPath = path.resolve(baseDir, targetPath);
            }
        }
        if (!targetPath || !path.isAbsolute(targetPath)) {
            const win = getDialogWindow(event.sender);
            const outDir = payload.defaultDir && fs.existsSync(payload.defaultDir) ? payload.defaultDir : app.getPath('documents');
            const defaultName = (targetPath && (targetPath.endsWith('.md') || targetPath.endsWith('.markdown')))
                ? path.basename(targetPath)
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
function formatExportDate(date = new Date()) {
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${mm}-${dd}-${yyyy}`;
}
ipcMain.handle('folioforge:export-epub', async (_event, payload) => {
    try {
        let targetPath = payload.targetPath;
        const activeProjectFilePath = payload.projectFilePath || lastOpenedFilePath || undefined;
        if (!targetPath) {
            const win = mainWindow || BrowserWindow.getFocusedWindow() || undefined;
            const defaultName = `${desktopBridge.slugify(payload.project.metadata?.title || 'novel')}-${formatExportDate()}.epub`;
            const defaultDir = activeProjectFilePath ? path.dirname(activeProjectFilePath) : path.join(rootDir, 'output');
            if (!activeProjectFilePath && !fs.existsSync(defaultDir)) {
                fs.mkdirSync(defaultDir, { recursive: true });
            }
            const dialogOpts = {
                title: 'Export EPUB 3 Publication Package',
                defaultPath: path.join(defaultDir, defaultName),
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
        const exportResult = desktopBridge.exportEpub(payload.project, targetPath, activeProjectFilePath);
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
        const activeProjectFilePath = payload.projectFilePath || lastOpenedFilePath || undefined;
        if (!targetPath) {
            const defaultName = `${desktopBridge.slugify(payload.project.metadata?.title || 'novel')}-${formatExportDate()}.pdf`;
            const defaultDir = activeProjectFilePath ? path.dirname(activeProjectFilePath) : path.join(rootDir, 'output');
            if (!activeProjectFilePath && !fs.existsSync(defaultDir)) {
                fs.mkdirSync(defaultDir, { recursive: true });
            }
            const dialogOpts = {
                title: 'Export Press-Ready PDF via CSS Paged Media',
                defaultPath: path.join(defaultDir, defaultName),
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
        // Generate Chromium PDF respecting CSS @page trim dimensions with zero extra margin
        const parseInches = (val, fallback = 6) => {
            if (!val)
                return fallback;
            const num = parseFloat(val);
            if (!Number.isFinite(num) || num <= 0)
                return fallback;
            return val.toLowerCase().includes('mm') ? num / 25.4 : num;
        };
        const trim = payload.project?.theme?.trim;
        const isBleedActive = Boolean(trim?.bleedEnabled);
        const bleedIn = isBleedActive ? parseInches(trim?.bleed || '0.125in', 0.125) : 0;
        const pageWidthIn = parseInches(trim?.width, 6) + (bleedIn > 0 ? bleedIn : 0);
        const pageHeightIn = parseInches(trim?.height, 9) + (bleedIn > 0 ? bleedIn * 2 : 0);
        const pdfBuffer = await win.webContents.printToPDF({
            preferCSSPageSize: true,
            printBackground: true,
            scale: 1,
            pageSize: { width: pageWidthIn, height: pageHeightIn },
            margins: { top: 0, bottom: 0, left: 0, right: 0 }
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
ipcMain.handle('folioforge:resolve-asset', async (_event, payload) => {
    const ctx = payload.contextPath || lastOpenedFilePath || undefined;
    return desktopBridge.resolveAsset(payload.assetName, ctx);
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
    // Protocol handler for asset:// custom scheme
    protocol.handle('asset', async (request) => {
        try {
            const raw = request.url.replace(/^asset:\/\/+/i, '');
            const assetKey = decodeURIComponent(raw);
            const res = desktopBridge.resolveAsset(assetKey, lastOpenedFilePath || undefined);
            if (res && res.filePath && fs.existsSync(res.filePath)) {
                return net.fetch(pathToFileURL(res.filePath).toString());
            }
            if (res && res.dataUrl) {
                return net.fetch(res.dataUrl);
            }
        }
        catch (e) {
            console.warn('Could not handle asset protocol request:', e);
        }
        return new Response(null, { status: 404, statusText: 'Not Found' });
    });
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
/**
 * Kerning - Resilient Electron Desktop Runner & Launcher (TypeScript / Bun)
 *
 * Provides unified, cross-platform Electron executable discovery, dependency
 * diagnostics, and automatic runtime launching under both Bun and Node.js.
 *
 * Resolves:
 * 1. Missing node_modules / electron binary issues (with automatic detection & guidance)
 * 2. Cross-platform path differences (.cmd/.exe on Windows vs binaries on macOS/Linux)
 * 3. Pre-flight build validation (ensuring dist/electron/main.js exists)
 * 4. Robust flag and argument forwarding (--dev, --inspect, custom app target paths)
 * 5. Lifecycle script / postinstall execution under Bun
 */
import * as fs from 'fs';
import * as path from 'path';
import * as child_process from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const rootDir = path.resolve(__dirname, '..');
/**
 * Robustly parses and formats arguments for spawning Electron.
 * Prevents flags (like '--dev' or '--inspect') from being mistaken for the application folder,
 * ensuring the target application directory is preserved.
 */
export function prepareLaunchArgs(customArgs = [], options = {}) {
    let appTarget = options.appTarget;
    let forwardedArgs = [];
    if (appTarget) {
        forwardedArgs = [...customArgs];
    }
    else if (customArgs.length > 0 && !customArgs[0].startsWith('-')) {
        appTarget = customArgs[0];
        forwardedArgs = customArgs.slice(1);
    }
    else {
        appTarget = '.';
        forwardedArgs = [...customArgs];
    }
    if (options.extraArgs && options.extraArgs.length > 0) {
        forwardedArgs.push(...options.extraArgs);
    }
    return {
        appTarget,
        spawnArgs: [appTarget, ...forwardedArgs]
    };
}
/**
 * Searches for a usable Electron executable across multiple standard locations:
 * - Direct platform binaries in node_modules/electron/dist/
 * - node_modules/electron/path.txt resolution (relative or absolute)
 * - node_modules/.bin wrappers (.cmd, .exe, shell scripts)
 * - require('electron') module export scoped to searchBase
 * - System PATH directories
 */
export function findElectronExecutable(searchBase = rootDir) {
    const isWindows = process.platform === 'win32';
    const isMac = process.platform === 'darwin';
    // 1. Check node_modules/electron/path.txt (official electron npm packaging standard)
    try {
        const pathTxt = path.join(searchBase, 'node_modules/electron/path.txt');
        if (fs.existsSync(pathTxt)) {
            const relExe = fs.readFileSync(pathTxt, 'utf8').trim();
            if (relExe) {
                if (path.isAbsolute(relExe) && fs.existsSync(relExe)) {
                    return relExe;
                }
                const candidateDist = path.join(searchBase, 'node_modules/electron/dist', relExe);
                if (fs.existsSync(candidateDist)) {
                    return candidateDist;
                }
                const candidateDirect = path.join(searchBase, 'node_modules/electron', relExe);
                if (fs.existsSync(candidateDirect)) {
                    return candidateDirect;
                }
            }
        }
    }
    catch {
        // Ignore read errors
    }
    // 2. Direct platform executable inside node_modules/electron/dist
    if (isWindows) {
        const winExe = path.join(searchBase, 'node_modules/electron/dist/electron.exe');
        if (fs.existsSync(winExe))
            return winExe;
    }
    else if (isMac) {
        const macApp = path.join(searchBase, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron');
        if (fs.existsSync(macApp))
            return macApp;
    }
    else {
        const linuxBin = path.join(searchBase, 'node_modules/electron/dist/electron');
        if (fs.existsSync(linuxBin))
            return linuxBin;
    }
    // 3. Check node_modules/.bin wrappers
    const binDir = path.join(searchBase, 'node_modules/.bin');
    const binCandidates = isWindows
        ? [
            path.join(binDir, 'electron.cmd'),
            path.join(binDir, 'electron.exe'),
            path.join(binDir, 'electron.bat'),
            path.join(binDir, 'electron')
        ]
        : [path.join(binDir, 'electron')];
    for (const candidate of binCandidates) {
        if (fs.existsSync(candidate)) {
            return candidate;
        }
    }
    // 4. Try require('electron') resolution via Node module loader scoped to searchBase
    try {
        const searchRefFile = path.join(searchBase, 'package.json');
        const req = createRequire(fs.existsSync(searchRefFile) ? searchRefFile : path.join(searchBase, 'dummy.js'));
        const electronModule = req('electron');
        if (typeof electronModule === 'string' && fs.existsSync(electronModule)) {
            return electronModule;
        }
    }
    catch {
        // Module not installed or not resolvable from searchBase
    }
    // 5. Check System PATH directories
    const envPath = process.env.PATH || process.env.Path || '';
    const pathDirs = envPath.split(path.delimiter).filter(Boolean);
    const pathNames = isWindows
        ? ['electron.exe', 'electron.cmd', 'electron.bat', 'electron']
        : ['electron'];
    for (const dir of pathDirs) {
        for (const name of pathNames) {
            const fullPath = path.join(dir, name);
            try {
                if (fs.existsSync(fullPath) && !fs.statSync(fullPath).isDirectory()) {
                    return fullPath;
                }
            }
            catch {
                // Ignore permission or file system errors
            }
        }
    }
    // 6. Check parent directory node_modules (monorepo or higher-level install)
    const parentDir = path.dirname(searchBase);
    if (parentDir && parentDir !== searchBase && fs.existsSync(parentDir)) {
        const parentBin = path.join(parentDir, 'node_modules/.bin', isWindows ? 'electron.cmd' : 'electron');
        if (fs.existsSync(parentBin))
            return parentBin;
    }
    return null;
}
/**
 * Resolves Electron binary. If missing, optionally attempts to auto-install dependencies
 * or execute Electron's postinstall script to download binaries.
 */
export function resolveOrInstallElectron(baseDir = rootDir, allowAutoInstall = false) {
    let bin = findElectronExecutable(baseDir);
    if (bin)
        return bin;
    const isBun = typeof globalThis.Bun !== 'undefined';
    const pm = isBun ? 'bun' : 'npm';
    const electronPkgDir = path.join(baseDir, 'node_modules/electron');
    const electronPkgExists = fs.existsSync(electronPkgDir);
    const electronInstallJs = path.join(electronPkgDir, 'install.js');
    if (allowAutoInstall) {
        // Case 1: electron package is in node_modules, but postinstall binary download didn't run
        if (electronPkgExists && fs.existsSync(electronInstallJs)) {
            console.log(`\n[Kerning Launcher] 'electron' package exists in node_modules, but executable is missing.`);
            console.log(`[Kerning Launcher] Running Electron download script (node_modules/electron/install.js)...`);
            try {
                const installRes = child_process.spawnSync(process.execPath, [electronInstallJs], {
                    cwd: electronPkgDir,
                    stdio: 'inherit',
                    shell: false
                });
                if (installRes.status === 0) {
                    bin = findElectronExecutable(baseDir);
                    if (bin) {
                        console.log(`[Kerning Launcher] Successfully configured Electron binary: ${bin}\n`);
                        return bin;
                    }
                }
            }
            catch (err) {
                console.warn(`[Kerning Launcher] Electron install.js run failed: ${err.message}`);
            }
        }
        // Case 2: node_modules or electron missing entirely, or still not resolved
        console.log(`\n[Kerning Launcher] Local Electron binary not found.`);
        console.log(`[Kerning Launcher] Attempting '${pm} install' to set up required dependencies...`);
        try {
            const res = child_process.spawnSync(pm, ['install'], {
                cwd: baseDir,
                stdio: 'inherit',
                shell: true
            });
            if (res.status === 0) {
                bin = findElectronExecutable(baseDir);
                if (bin) {
                    console.log(`[Kerning Launcher] Successfully installed and resolved Electron: ${bin}\n`);
                    return bin;
                }
                // If Bun blocked the postinstall script, run install.js explicitly
                if (fs.existsSync(electronInstallJs)) {
                    console.log(`[Kerning Launcher] Running Electron postinstall download script...`);
                    const postRes = child_process.spawnSync(process.execPath, [electronInstallJs], {
                        cwd: electronPkgDir,
                        stdio: 'inherit',
                        shell: false
                    });
                    if (postRes.status === 0) {
                        bin = findElectronExecutable(baseDir);
                        if (bin) {
                            console.log(`[Kerning Launcher] Successfully configured Electron binary: ${bin}\n`);
                            return bin;
                        }
                    }
                }
            }
        }
        catch (err) {
            console.warn(`[Kerning Launcher] Auto-install attempt failed: ${err.message}`);
        }
    }
    return null;
}
/**
 * Formats and prints a clear, helpful diagnostic message when Electron is not found.
 */
export function printMissingElectronGuidance(baseDir = rootDir) {
    const isBun = typeof globalThis.Bun !== 'undefined';
    const pm = isBun ? 'bun' : 'npm';
    const launchCmd = isBun ? 'bun run bun:desktop' : 'npm start';
    const electronPkgExists = fs.existsSync(path.join(baseDir, 'node_modules/electron'));
    console.error(`
======================================================================
  Kerning Desktop Studio — Electron Executable Not Found
======================================================================

  Could not locate the Electron binary in:
    - node_modules/.bin/electron (.cmd / .exe)
    - node_modules/electron/dist/
    - node_modules/electron/path.txt
    - System PATH

  Diagnosed Cause:
${electronPkgExists
        ? `    The 'electron' package is present in node_modules, but its binary
    download script was blocked or not run (common when using Bun without
    trustedDependencies configured).`
        : `    Project dependencies (including 'electron') have not been installed
    in 'node_modules', and no global Electron binary is in your PATH.`}

  Quick Fix:
${electronPkgExists
        ? `    1. Run the Electron binary download script:
       node node_modules/electron/install.js

    2. Or ensure Electron is trusted in Bun and re-install:
       bun pm trust electron
       bun install`
        : `    1. Install dependencies:
       ${pm} install`}

  Launch Kerning Studio:
    ${launchCmd}
    (or: ${isBun ? 'bun run bun:start' : 'npm run electron'})

======================================================================
`);
}
/**
 * Launches the Electron application with resilient executable discovery and argument handling.
 */
export async function launchElectron(customArgs = [], options = {}) {
    const targetCwd = options.cwd || rootDir;
    const allowInstall = options.autoInstall ?? true;
    // 1. Ensure build output exists (dist/electron/main.js)
    const distMain = path.join(targetCwd, 'dist/electron/main.js');
    if (!fs.existsSync(distMain)) {
        console.log('[Kerning Launcher] dist/electron/main.js not found. Triggering build pipeline first...');
        try {
            const buildMod = await import('./build-bun.js');
            if (typeof buildMod.runBunBuild === 'function') {
                await buildMod.runBunBuild();
            }
        }
        catch {
            console.warn('[Kerning Launcher] Pre-flight build skipped or failed.');
        }
    }
    // 2. Resolve Electron binary
    const electronBin = resolveOrInstallElectron(targetCwd, allowInstall);
    if (!electronBin) {
        printMissingElectronGuidance(targetCwd);
        return 1;
    }
    console.log(`[Kerning Launcher] Launching Electron executable: ${electronBin}`);
    // 3. Prepare launch arguments
    const { spawnArgs } = prepareLaunchArgs(customArgs, options);
    const isCmdOrBat = electronBin.toLowerCase().endsWith('.cmd') || electronBin.toLowerCase().endsWith('.bat');
    return new Promise((resolve) => {
        const child = child_process.spawn(electronBin, spawnArgs, {
            cwd: targetCwd,
            stdio: 'inherit',
            shell: isCmdOrBat,
            windowsHide: false
        });
        child.on('error', (err) => {
            console.error(`[Kerning Launcher] Failed to spawn Electron process:`, err);
            resolve(1);
        });
        child.on('close', (code) => {
            resolve(code ?? 0);
        });
        const onSignal = (sig) => {
            try {
                if (!child.killed)
                    child.kill(sig);
            }
            catch {
                // Process may already have exited
            }
        };
        process.on('SIGINT', () => onSignal('SIGINT'));
        process.on('SIGTERM', () => onSignal('SIGTERM'));
    });
}
// Direct execution check
if (process.argv[1] && (process.argv[1].endsWith('run-electron.ts') || process.argv[1].endsWith('run-electron.js'))) {
    const cliArgs = process.argv.slice(2);
    launchElectron(cliArgs).then((code) => {
        if (code !== 0) {
            process.exit(code);
        }
    }).catch((err) => {
        console.error('[Kerning Launcher] Launch error:', err);
        process.exit(1);
    });
}
//# sourceMappingURL=run-electron.js.map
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
export declare const rootDir: string;
export interface LaunchOptions {
    cwd?: string;
    autoInstall?: boolean;
    appTarget?: string;
    extraArgs?: string[];
}
export interface PreparedLaunchArgs {
    appTarget: string;
    spawnArgs: string[];
}
/**
 * Robustly parses and formats arguments for spawning Electron.
 * Prevents flags (like '--dev' or '--inspect') from being mistaken for the application folder,
 * ensuring the target application directory is preserved.
 */
export declare function prepareLaunchArgs(customArgs?: string[], options?: LaunchOptions): PreparedLaunchArgs;
/**
 * Searches for a usable Electron executable across multiple standard locations:
 * - Direct platform binaries in node_modules/electron/dist/
 * - node_modules/electron/path.txt resolution (relative or absolute)
 * - node_modules/.bin wrappers (.cmd, .exe, shell scripts)
 * - require('electron') module export scoped to searchBase
 * - System PATH directories
 */
export declare function findElectronExecutable(searchBase?: string): string | null;
/**
 * Resolves Electron binary. If missing, optionally attempts to auto-install dependencies
 * or execute Electron's postinstall script to download binaries.
 */
export declare function resolveOrInstallElectron(baseDir?: string, allowAutoInstall?: boolean): string | null;
/**
 * Formats and prints a clear, helpful diagnostic message when Electron is not found.
 */
export declare function printMissingElectronGuidance(baseDir?: string): void;
/**
 * Launches the Electron application with resilient executable discovery and argument handling.
 */
export declare function launchElectron(customArgs?: string[], options?: LaunchOptions): Promise<number>;
//# sourceMappingURL=run-electron.d.ts.map
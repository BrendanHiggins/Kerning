/**
 * Kerning - Fast Development Watcher & Live-Reload Runner (Bun / TypeScript)
 * 
 * Automatically watches:
 * 1. src/** / cli/** - High-speed bundling via Bun.build
 * 2. web-preview/index.html & src/sample/ - Instant asset sync and Electron window auto-reload
 * 
 * Usage:
 *   bun run dev         (or: bun dev)
 *   bun run dev --web   (browser preview on http://localhost:3000)
 */

import * as fs from 'fs';
import * as path from 'path';
import * as child_process from 'child_process';
import { fileURLToPath } from 'url';
import { runBunBuild } from './build-bun.js';
import { resolveOrInstallElectron, prepareLaunchArgs } from './run-electron.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function main() {
  const args = process.argv.slice(2);
  const isWebMode = args.includes('--web') || args.includes('-w');

  console.log(`\n======================================================`);
  console.log(` Kerning - Development Live-Reload Engine (Bun) `);
  console.log(`======================================================\n`);

  // 1. Initial build
  console.log('[Dev] Running pre-flight build pipeline...');
  await runBunBuild();

  // 2. Browser Dev Server mode (--web)
  if (isWebMode) {
    const port = Number(process.env.PORT) || 3000;
    const isBun = typeof (globalThis as any).Bun !== 'undefined';

    if (isBun) {
      const Bun = (globalThis as any).Bun;
      console.log(`[Dev] Starting browser dev server at: http://localhost:${port}`);
      console.log(`[Dev] Watching web-preview/ and src/ for changes...\n`);

      Bun.serve({
        port,
        fetch(req: Request) {
          const url = new URL(req.url);
          let pathname = url.pathname;
          if (pathname === '/' || pathname === '/index.html') {
            return new Response(Bun.file(path.join(rootDir, 'web-preview/index.html')), {
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            });
          }
          const filePath = path.join(rootDir, pathname);
          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            return new Response(Bun.file(filePath));
          }
          return new Response('Not found', { status: 404 });
        }
      });
    }

    watchSourceFiles(() => {
      console.log('[Dev] Assets updated for browser preview.');
    });
    return;
  }

  // 3. Desktop Studio Live-Reload Mode (Default)
  const electronBin = resolveOrInstallElectron(rootDir, true);
  if (!electronBin) {
    console.error('[Dev] Could not locate or install Electron binary.');
    process.exit(1);
  }

  let electronProcess: child_process.ChildProcess | null = null;
  let isRestarting = false;

  function spawnDesktopApp() {
    if (isRestarting) return;
    const { spawnArgs } = prepareLaunchArgs(['--dev'], { cwd: rootDir });
    const isCmdOrBat = electronBin.toLowerCase().endsWith('.cmd') || electronBin.toLowerCase().endsWith('.bat');

    console.log(`[Dev] Launching Kerning Studio with live-reload enabled...`);
    electronProcess = child_process.spawn(electronBin, spawnArgs, {
      cwd: rootDir,
      stdio: 'inherit',
      shell: isCmdOrBat,
      windowsHide: false
    });

    electronProcess.on('close', (code) => {
      if (!isRestarting) {
        console.log(`[Dev] Kerning Studio closed (exit code ${code ?? 0}). Shutting down dev watcher.`);
        process.exit(0);
      }
    });
  }

  async function restartDesktopApp() {
    isRestarting = true;
    console.log('\n[Dev] Main process change detected. Restarting Kerning Studio...');
    if (electronProcess) {
      if (process.platform === 'win32' && electronProcess.pid) {
        try {
          child_process.execSync(`taskkill /pid ${electronProcess.pid} /T /F`, { stdio: 'ignore' });
        } catch {}
      } else {
        try { electronProcess.kill(); } catch {}
      }
    }
    await new Promise(r => setTimeout(r, 600));
    try {
      await runBunBuild();
    } catch (err: any) {
      console.error('[Dev] Rebuild after stop error:', err?.message || err);
    }
    isRestarting = false;
    spawnDesktopApp();
  }

  // Initial launch
  spawnDesktopApp();

  // Watch files
  watchSourceFiles(async (changedFile) => {
    if (changedFile.includes('main.ts') || changedFile.includes('electron/')) {
      await restartDesktopApp();
    }
  });

  // Handle termination
  const cleanExit = () => {
    if (electronProcess && !electronProcess.killed) {
      electronProcess.kill();
    }
    process.exit(0);
  };
  process.on('SIGINT', cleanExit);
  process.on('SIGTERM', cleanExit);
}

function watchSourceFiles(onMainProcessChange?: (file: string) => void) {
  const watchPaths = [
    path.join(rootDir, 'src'),
    path.join(rootDir, 'web-preview')
  ];

  let debounceTimer: NodeJS.Timeout | null = null;

  for (const watchDir of watchPaths) {
    if (!fs.existsSync(watchDir)) continue;

    fs.watch(watchDir, { recursive: true }, (eventType, filename) => {
      if (!filename) return;
      const normalized = filename.replace(/\\/g, '/');

      // Ignore dist, hidden files, or temporary files
      if (normalized.startsWith('.') || normalized.endsWith('~') || normalized.endsWith('.tmp')) {
        return;
      }

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        console.log(`\n[Dev Watcher] Change detected: ${normalized}`);
        try {
          await runBunBuild();
          console.log('[Dev Watcher] Incremental build completed.');
          if (onMainProcessChange) {
            onMainProcessChange(normalized);
          }
        } catch (err: any) {
          console.error('[Dev Watcher] Build error during hot reload:', err?.message || err);
        }
      }, 150);
    });
  }

  console.log('[Dev Watcher] Active: watching src/ and web-preview/ for changes.');
}

if (process.argv[1] && (process.argv[1].endsWith('dev.ts') || process.argv[1].endsWith('dev.js'))) {
  main().catch(err => {
    console.error('[Dev] Fatal error:', err);
    process.exit(1);
  });
}

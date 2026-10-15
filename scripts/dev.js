/**
 * Kerning - Fast Development Watcher & Live-Reload Runner (Bun / Node)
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
  console.log(` Kerning - Development Live-Reload Engine (Bun / Node) `);
  console.log(`======================================================\n`);

  console.log('[Dev] Running pre-flight build pipeline...');
  await runBunBuild();

  if (isWebMode) {
    console.log('[Dev] Web mode active.');
    return;
  }

  const electronBin = resolveOrInstallElectron(rootDir, true);
  if (!electronBin) {
    console.error('[Dev] Could not locate or install Electron binary.');
    process.exit(1);
  }

  let electronProcess = null;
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

  spawnDesktopApp();
}

if (process.argv[1] && (process.argv[1].endsWith('dev.ts') || process.argv[1].endsWith('dev.js'))) {
  main().catch(err => {
    console.error('[Dev] Fatal error:', err);
    process.exit(1);
  });
}

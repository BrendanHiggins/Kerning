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
export {};
//# sourceMappingURL=preload.d.ts.map
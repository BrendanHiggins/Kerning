/**
 * Kerning - Fast Bun Build & Packaging Pipeline
 *
 * Leverages Bun's native bundler (Bun.build) to compile:
 * 1. Kerning Core Engine (ESM library bundle)
 * 2. Kerning CLI standalone script
 * 3. Electron Main Process & Preload scripts
 * 4. Staging web preview assets
 *
 * Can be executed via:
 *   bun run scripts/build-bun.ts
 * or fallback under Node:
 *   node scripts/build-bun.js
 */
export interface BuildSummary {
    success: boolean;
    timestamp: string;
    runtime: 'bun' | 'node';
    artifacts: Array<{
        name: string;
        path: string;
        sizeBytes: number;
    }>;
}
export declare function runBunBuild(): Promise<BuildSummary>;
//# sourceMappingURL=build-bun.d.ts.map
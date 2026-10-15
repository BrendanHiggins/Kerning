#!/usr/bin/env node
/**
 * Kerning CLI - Command Line Publishing Interface
 *
 * Usage:
 *   node dist/cli/kerning-cli.js build <input-file.json|input-file.md> [--out <output-dir>]
 *   node dist/cli/kerning-cli.js <input-file.json|input-file.md> [--out <output-dir>]
 */
import { BookProject } from '../src/types/book.js';
export interface CliBuildOptions {
    inputPath: string;
    outputDir: string;
}
export declare function runCliBuild(options: CliBuildOptions): {
    epubPath: string;
    htmlPreviewPath: string;
    project: BookProject;
};
//# sourceMappingURL=kerning-cli.d.ts.map
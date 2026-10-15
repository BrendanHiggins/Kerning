/**
 * FolioForge - Pure TypeScript ZIP Packager for EPUB
 *
 * Strict EPUB 3 compliance requires:
 * 1. The first file in the ZIP MUST be named 'mimetype'.
 * 2. 'mimetype' MUST be stored uncompressed (method 0).
 * 3. 'mimetype' MUST NOT contain extra field data in its local header.
 * 4. The archive must have valid 32-bit CRC, local headers, and central directory.
 */
export interface ZipEntry {
    path: string;
    data: Uint8Array | string;
    uncompressed?: boolean;
}
export declare function calculateCrc32(data: Uint8Array): number;
export declare class ZipPackager {
    private entries;
    /**
     * Adds a file entry to the ZIP queue.
     */
    addFile(path: string, content: Uint8Array | string, options?: {
        uncompressed?: boolean;
    }): void;
    /**
     * Builds the complete binary ZIP buffer.
     */
    build(): Uint8Array;
}
//# sourceMappingURL=zip-packager.d.ts.map
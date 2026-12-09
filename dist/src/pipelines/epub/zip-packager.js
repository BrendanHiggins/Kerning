/**
 * FolioForge - Pure TypeScript ZIP Packager for EPUB
 *
 * Strict EPUB 3 compliance requires:
 * 1. The first file in the ZIP MUST be named 'mimetype'.
 * 2. 'mimetype' MUST be stored uncompressed (method 0).
 * 3. 'mimetype' MUST NOT contain extra field data in its local header.
 * 4. The archive must have valid 32-bit CRC, local headers, and central directory.
 */
import * as zlib from 'zlib';
// Precomputed CRC-32 lookup table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[i] = c >>> 0;
}
export function calculateCrc32(data) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++) {
        crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ data[i]) & 0xFF];
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}
function stringToUtf8(str) {
    if (typeof TextEncoder !== 'undefined') {
        return new TextEncoder().encode(str);
    }
    const utf8 = [];
    for (let i = 0; i < str.length; i++) {
        let charcode = str.charCodeAt(i);
        if (charcode < 0x80)
            utf8.push(charcode);
        else if (charcode < 0x800) {
            utf8.push(0xc0 | (charcode >> 6), 0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
            utf8.push(0xe0 | (charcode >> 12), 0x80 | ((charcode >> 6) & 0x3f), 0x80 | (charcode & 0x3f));
        }
        else {
            i++;
            charcode = 0x10000 + (((charcode & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
            utf8.push(0xf0 | (charcode >> 18), 0x80 | ((charcode >> 12) & 0x3f), 0x80 | ((charcode >> 6) & 0x3f), 0x80 | (charcode & 0x3f));
        }
    }
    return new Uint8Array(utf8);
}
export class ZipPackager {
    entries = [];
    /**
     * Adds a file entry to the ZIP queue.
     */
    addFile(path, content, options = {}) {
        this.entries.push({
            path,
            data: content,
            uncompressed: options.uncompressed ?? false
        });
    }
    /**
     * Builds the complete binary ZIP buffer.
     */
    build() {
        // 1. Ensure 'mimetype' is first if present
        const mimetypeIdx = this.entries.findIndex(e => e.path === 'mimetype');
        if (mimetypeIdx > 0) {
            const [mimetypeEntry] = this.entries.splice(mimetypeIdx, 1);
            this.entries.unshift(mimetypeEntry);
        }
        const processed = [];
        const localChunks = [];
        let currentOffset = 0;
        // Process all entries and assemble local file records
        for (const entry of this.entries) {
            const pathBytes = stringToUtf8(entry.path);
            const dataBytes = typeof entry.data === 'string' ? stringToUtf8(entry.data) : entry.data;
            const crc = calculateCrc32(dataBytes);
            // Method 0 = Stored (required for 'mimetype'), Method 8 = DEFLATE
            let compressionMethod = 0;
            let payloadBytes = dataBytes;
            const shouldCompress = entry.path !== 'mimetype' && !entry.uncompressed && dataBytes.length > 0;
            if (shouldCompress) {
                try {
                    const deflated = new Uint8Array(zlib.deflateRawSync(dataBytes, { level: 6 }));
                    if (deflated.length < dataBytes.length) {
                        compressionMethod = 8;
                        payloadBytes = deflated;
                    }
                }
                catch {
                    // Fallback to stored if deflate is unavailable
                }
            }
            const compressedSize = payloadBytes.length;
            const uncompressedSize = dataBytes.length;
            const recordOffset = currentOffset;
            // Local file header: 30 bytes + filename length
            const header = new Uint8Array(30 + pathBytes.length);
            const view = new DataView(header.buffer);
            view.setUint32(0, 0x04034b50, true); // Local file header signature
            view.setUint16(4, 20, true); // Version needed to extract (2.0)
            view.setUint16(6, 0x0800, true); // General purpose bit flag (UTF-8 enabled)
            view.setUint16(8, compressionMethod, true); // Compression method
            view.setUint16(10, 0, true); // Last mod file time: 00:00:00
            view.setUint16(12, 0x0021, true); // Last mod file date: 1980-01-01 (valid standard MS-DOS date)
            view.setUint32(14, crc, true); // CRC-32
            view.setUint32(18, compressedSize, true); // Compressed size
            view.setUint32(22, uncompressedSize, true); // Uncompressed size
            view.setUint16(26, pathBytes.length, true); // File name length
            view.setUint16(28, 0, true); // Extra field length
            header.set(pathBytes, 30);
            localChunks.push(header);
            localChunks.push(payloadBytes);
            currentOffset += header.length + payloadBytes.length;
            processed.push({
                pathBytes,
                dataBytes,
                crc,
                offset: recordOffset,
                compressedSize,
                uncompressedSize,
                compressionMethod
            });
        }
        // Process Central Directory records
        const centralChunks = [];
        let centralDirSize = 0;
        for (const item of processed) {
            // Central directory header: 46 bytes + filename length
            const cdRecord = new Uint8Array(46 + item.pathBytes.length);
            const view = new DataView(cdRecord.buffer);
            view.setUint32(0, 0x02014b50, true); // Central directory header signature
            view.setUint16(4, 20, true); // Version made by
            view.setUint16(6, 20, true); // Version needed to extract
            view.setUint16(8, 0x0800, true); // Flags (UTF-8)
            view.setUint16(10, item.compressionMethod, true);
            view.setUint16(12, 0, true); // Time
            view.setUint16(14, 0x0021, true); // Date: 1980-01-01
            view.setUint32(16, item.crc, true);
            view.setUint32(20, item.compressedSize, true);
            view.setUint32(24, item.uncompressedSize, true);
            view.setUint16(28, item.pathBytes.length, true);
            view.setUint16(30, 0, true); // Extra field length
            view.setUint16(32, 0, true); // File comment length
            view.setUint16(34, 0, true); // Disk number start
            view.setUint16(36, 0, true); // Internal file attributes
            view.setUint32(38, 0, true); // External file attributes
            view.setUint32(42, item.offset, true); // Relative offset of local header
            cdRecord.set(item.pathBytes, 46);
            centralChunks.push(cdRecord);
            centralDirSize += cdRecord.length;
        }
        // End of Central Directory Record (22 bytes)
        const eocd = new Uint8Array(22);
        const eocdView = new DataView(eocd.buffer);
        eocdView.setUint32(0, 0x06054b50, true); // EOCD signature
        eocdView.setUint16(4, 0, true); // Number of this disk
        eocdView.setUint16(6, 0, true); // Disk where central directory starts
        eocdView.setUint16(8, processed.length, true); // Number of central directory records on disk
        eocdView.setUint16(10, processed.length, true); // Total number of central directory records
        eocdView.setUint32(12, centralDirSize, true); // Size of central directory
        eocdView.setUint32(16, currentOffset, true); // Offset of start of central directory
        eocdView.setUint16(20, 0, true); // ZIP comment length
        // Combine all chunks into one final buffer
        const totalLength = currentOffset + centralDirSize + eocd.length;
        const finalZip = new Uint8Array(totalLength);
        let writePos = 0;
        for (const chunk of localChunks) {
            finalZip.set(chunk, writePos);
            writePos += chunk.length;
        }
        for (const chunk of centralChunks) {
            finalZip.set(chunk, writePos);
            writePos += chunk.length;
        }
        finalZip.set(eocd, writePos);
        return finalZip;
    }
}
//# sourceMappingURL=zip-packager.js.map
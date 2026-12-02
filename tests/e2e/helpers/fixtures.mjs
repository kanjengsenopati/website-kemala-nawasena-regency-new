import zlib from 'node:zlib';

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcInput = Buffer.concat([typeBuf, data]);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(crcInput), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function createValidPngBuffer(width = 4, height = 4) {
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const rowBytes = 1 + width * 4;
    const raw = Buffer.alloc(rowBytes * height);
    for (let y = 0; y < height; y++) {
        const offset = y * rowBytes;
        raw[offset] = 0; // filter none
        for (let x = 0; x < width; x++) {
            const px = offset + 1 + x * 4;
            raw[px] = 47;     // R (#2F4F3E sage/emerald tone)
            raw[px + 1] = 79; // G
            raw[px + 2] = 62; // B
            raw[px + 3] = 255;
        }
    }

    const idat = zlib.deflateSync(raw);
    return Buffer.concat([
        signature,
        pngChunk('IHDR', ihdr),
        pngChunk('IDAT', idat),
        pngChunk('IEND', Buffer.alloc(0)),
    ]);
}

export function createSizedPngBuffer(targetBytes) {
    const base = createValidPngBuffer(4, 4);
    if (targetBytes <= base.length + 24) {
        return base;
    }
    // Insert valid ancillary tEXt chunk before the final 12-byte IEND chunk
    const iendSize = 12;
    const prefix = base.subarray(0, base.length - iendSize);
    const iend = base.subarray(base.length - iendSize);

    const keyPrefix = Buffer.from('Comment\0', 'ascii');
    const overhead = 12 + keyPrefix.length; // 4 len + 4 type + key + 4 crc
    const padLen = Math.max(0, targetBytes - base.length - overhead);
    const textData = Buffer.concat([keyPrefix, Buffer.alloc(padLen, 0x41)]);

    return Buffer.concat([prefix, pngChunk('tEXt', textData), iend]);
}

export function createValidSvgBuffer(label = 'Kemala E2E') {
    const safeLabel = String(label).replace(/[<>&"]/g, '');
    return Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">` +
            `<rect width="320" height="200" fill="#EFEAE0"/>` +
            `<rect x="24" y="24" width="272" height="152" fill="#2F4F3E"/>` +
            `<text x="160" y="106" text-anchor="middle" fill="#F7F4EE" font-family="sans-serif" font-size="16">${safeLabel}</text>` +
        `</svg>`,
        'utf8'
    );
}

export function createInvalidTxtBuffer() {
    return Buffer.from('Kemala Nawasena E2E disallowed plain text payload\n', 'utf8');
}

export function createInvalidPhpBuffer() {
    return Buffer.from('<?php echo "disallowed"; ?>\n', 'utf8');
}

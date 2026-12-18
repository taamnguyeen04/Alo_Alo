import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ICONS_DIR = path.resolve(process.cwd(), 'desktop', 'src-tauri', 'icons');

// Standard CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function roundedRectContains(nx, ny, halfW, halfH, radius) {
  const dx = Math.max(Math.abs(nx) - (halfW - radius), 0);
  const dy = Math.max(Math.abs(ny) - (halfH - radius), 0);
  return dx * dx + dy * dy <= radius * radius;
}

/** Renders the Alo Alo monochrome microphone badge matching src/app/icon.svg. */
function renderAloIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Normalized coords in [-1, 1]
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ny = ((y + 0.5) / size) * 2 - 1;
      const idx = (y * size + x) * 4;

      // Outer rounded square background (#111113)
      if (!roundedRectContains(nx, ny, 0.94, 0.94, 0.42)) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
        continue;
      }

      // Subtle border ring
      const inInnerBg = roundedRectContains(nx, ny, 0.88, 0.88, 0.37);
      let r = inInnerBg ? 17 : 48;
      let g = inInnerBg ? 17 : 48;
      let b = inInnerBg ? 20 : 54;

      // Microphone capsule (center-top)
      const inCapsule = roundedRectContains(nx, ny + 0.14, 0.21, 0.36, 0.21);

      // U-shaped cradle arc around lower half of capsule
      const arcDist = Math.hypot(nx, ny + 0.02);
      const inCradleArc = ny >= -0.02 && arcDist >= 0.32 && arcDist <= 0.41;

      // Vertical stand + horizontal base
      const inStem = Math.abs(nx) <= 0.045 && ny >= 0.35 && ny <= 0.61;
      const inBase = Math.abs(nx) <= 0.24 && ny >= 0.57 && ny <= 0.65;

      if (inCapsule || inCradleArc || inStem || inBase) {
        r = 250;
        g = 250;
        b = 252;
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }
  return encodeRgbaPng(size, size, rgba);
}

function buildIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(entries.length, 4);

  const dirSize = entries.length * 16;
  let offset = 6 + dirSize;
  const dirBuffers = [];

  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    dirBuffers.push(entry);
  }

  return Buffer.concat([header, ...dirBuffers, ...entries.map((e) => e.png)]);
}

fs.mkdirSync(ICONS_DIR, { recursive: true });
const png32 = renderAloIcon(32);
const png128 = renderAloIcon(128);
const png256 = renderAloIcon(256);

fs.writeFileSync(path.join(ICONS_DIR, '32x32.png'), png32);
fs.writeFileSync(path.join(ICONS_DIR, '128x128.png'), png128);
fs.writeFileSync(path.join(ICONS_DIR, 'icon.png'), png256);
fs.writeFileSync(
  path.join(ICONS_DIR, 'icon.ico'),
  buildIcoFromPngs([
    { size: 32, png: png32 },
    { size: 128, png: png128 },
    { size: 256, png: png256 }
  ])
);

console.log('[generate-desktop-icons] Wrote 32x32.png, 128x128.png, icon.png, icon.ico to', ICONS_DIR);

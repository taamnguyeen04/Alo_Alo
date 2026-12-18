import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const targetDir = path.join(root, 'public', 'vad');

fs.mkdirSync(targetDir, { recursive: true });

function copyIfExists(srcDir, matcher) {
  if (!fs.existsSync(srcDir)) {
    console.warn(`[copy-vad-assets] Missing directory: ${srcDir}`);
    return 0;
  }
  let count = 0;
  for (const name of fs.readdirSync(srcDir)) {
    if (!matcher(name)) continue;
    const src = path.join(srcDir, name);
    const dest = path.join(targetDir, name);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dest);
      count++;
    }
  }
  return count;
}

const vadDist = path.join(root, 'node_modules', '@ricky0123', 'vad-web', 'dist');
const ortDist = path.join(root, 'node_modules', 'onnxruntime-web', 'dist');

const vadCount = copyIfExists(
  vadDist,
  (name) =>
    name === 'vad.worklet.bundle.min.js' ||
    name === 'vad.worklet.bundle.dev.js' ||
    name.endsWith('.onnx')
);

const ortCount = copyIfExists(
  ortDist,
  (name) => name.startsWith('ort-wasm') && (name.endsWith('.wasm') || name.endsWith('.mjs'))
);

console.log(
  `[copy-vad-assets] Copied ${vadCount} VAD files and ${ortCount} ONNX Runtime files to public/vad/`
);

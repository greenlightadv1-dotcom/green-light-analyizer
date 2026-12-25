// Copies ONNX Runtime Web's WebAssembly runtime into public/ort/ so the
// analyzer's screenshot reader loads it from this site (CSP connect-src
// 'self'), never from a CDN. Runs before `next dev` and `next build`; the
// copy is ignored by git because it is a build product of node_modules.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const from = path.join(root, "node_modules", "onnxruntime-web", "dist");
const to = path.join(root, "public", "ort");
const files = ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"];

mkdirSync(to, { recursive: true });
for (const file of files) {
  const source = path.join(from, file);
  if (!existsSync(source)) {
    console.error(`copy-ort-wasm: missing ${source}; run npm install`);
    process.exit(1);
  }
  copyFileSync(source, path.join(to, file));
}
console.log(`copy-ort-wasm: ${files.length} files into public/ort`);

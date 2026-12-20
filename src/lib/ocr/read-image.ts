/**
 * Reads the text of an offer screenshot inside the person's own browser.
 *
 * Why on the device: the owner asked for no monthly cost (2026-12-18), and the
 * AI path (`lib/ai/chat.ts`) is text-only by design. So the picture never
 * leaves the browser and is never uploaded or stored; only the text it holds
 * goes into the analyzer's "The offer" box, where the person can check and fix
 * it before anything is sent — exactly as if they had typed it.
 *
 * Engine: PaddleOCR's PP-OCRv5 Arabic model (Apache-2.0), run by ONNX Runtime
 * Web (MIT) through `ppu-paddle-ocr` (MIT). That model reads Arabic and Latin
 * script, digits and currency signs, which covers Egyptian and Gulf offers and
 * English ones. The newer PP-OCRv6 "multilingual" models were tried first and
 * read Arabic as Latin garbage: their dictionaries hold no Arabic letters.
 *
 * Every file is served from this site (`public/ocr/`, `public/ort/`), so the
 * CSP's `connect-src 'self'` holds and nothing is fetched from a third party.
 * The one CSP change is `'wasm-unsafe-eval'` in `script-src`, which lets the
 * browser compile WebAssembly and nothing else (next.config.ts).
 *
 * Nothing here runs until the person picks a picture: the first read downloads
 * about 25 MB (the runtime and the two models), which the browser then caches.
 */

import { toLogicalText } from "./arabic-order";

const MODEL_BASE = "/ocr/";
const MODEL_FILES = {
  detection: "PP-OCRv5_mobile_det_infer.onnx",
  recognition: "arabic_PP-OCRv5_mobile_rec_infer.onnx",
  dictionary: "ppocrv5_arabic_dict.txt",
} as const;

/** A screenshot bigger than this is refused before it is decoded. */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** The longest side a picture is drawn at; longer ones are scaled down first. */
const MAX_SIDE = 2400;

type Service = {
  recognize: (image: HTMLCanvasElement) => Promise<{ text: string }>;
};

let servicePromise: Promise<Service> | null = null;

async function fetchBuffer(path: string): Promise<ArrayBuffer> {
  const response = await fetch(path, { cache: "force-cache" });
  if (!response.ok) throw new Error(`ocr_asset_${response.status}`);
  return response.arrayBuffer();
}

async function loadService(): Promise<Service> {
  // The same module instance ppu-paddle-ocr imports, so these settings reach
  // it. next.config.ts points `onnxruntime-web` at the plain WebAssembly build
  // (12 MB) rather than the default WebGPU one (23 MB).
  const ort = await import("onnxruntime-web");
  ort.env.wasm.wasmPaths = "/ort/";
  // No cross-origin isolation on this site, so threads are unavailable anyway;
  // saying so stops the runtime trying to start them.
  ort.env.wasm.numThreads = 1;

  const [{ PaddleOcrService }, detection, recognition, dictionary] = await Promise.all([
    import("ppu-paddle-ocr/web"),
    fetchBuffer(MODEL_BASE + MODEL_FILES.detection),
    fetchBuffer(MODEL_BASE + MODEL_FILES.recognition),
    fetchBuffer(MODEL_BASE + MODEL_FILES.dictionary),
  ]);

  const service = new PaddleOcrService({
    model: { detection, recognition, charactersDictionary: dictionary },
    session: { executionProviders: ["wasm"] },
    processing: { engine: "canvas-native" },
  });
  await service.initialize();
  return service as unknown as Service;
}

/** Starts loading the reader (once); later calls share the same load. */
function getService(): Promise<Service> {
  if (!servicePromise) {
    servicePromise = loadService().catch((error: unknown) => {
      servicePromise = null; // let the next pick try again
      throw error;
    });
  }
  return servicePromise;
}

async function drawToCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("ocr_no_canvas");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export type ReadStage = "loading" | "reading";

/**
 * The text of one picture, in typing order, or "" when none was found.
 * Throws when the picture can't be decoded or the reader can't load.
 */
export async function readImageText(
  file: Blob,
  onStage?: (stage: ReadStage) => void,
): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error("ocr_too_big");
  onStage?.("loading");
  const [service, canvas] = await Promise.all([getService(), drawToCanvas(file)]);
  onStage?.("reading");
  const result = await service.recognize(canvas);
  return toLogicalText(result.text ?? "");
}

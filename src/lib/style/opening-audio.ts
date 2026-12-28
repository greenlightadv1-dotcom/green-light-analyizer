"use client";

import { WAV_RATE, encodeWav, isSilent } from "./wav";

/**
 * Reads the first `seconds` of sound from a video or audio file the creator
 * picked, entirely in their browser, and returns it as a small WAV (§52).
 * The file itself never leaves the device.
 */

export const MAX_FILE_BYTES = 400 * 1024 * 1024;

export type OpeningAudio = { ok: true; wav: Blob; seconds: number } | { ok: false; reason: "too_big" | "unreadable" | "silent" };

export async function openingAudio(file: File, seconds = 90): Promise<OpeningAudio> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: "too_big" };
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx || typeof OfflineAudioContext === "undefined") return { ok: false, reason: "unreadable" };
  let decoded: AudioBuffer;
  const ctx = new Ctx();
  try {
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    return { ok: false, reason: "unreadable" };
  } finally {
    void ctx.close();
  }
  const length = Math.min(decoded.duration, seconds);
  if (length < 5) return { ok: false, reason: "silent" };
  const offline = new OfflineAudioContext(1, Math.ceil(length * WAV_RATE), WAV_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0, 0, length);
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0);
  if (isSilent(samples)) return { ok: false, reason: "silent" };
  const wav = encodeWav(samples);
  return { ok: true, wav: new Blob([wav.buffer as ArrayBuffer], { type: "audio/wav" }), seconds: length };
}

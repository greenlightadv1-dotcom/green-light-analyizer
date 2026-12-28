/**
 * 16-bit mono PCM WAV encoding for a video's opening seconds (CLAUDE.md §49).
 * The browser decodes the creator's own file, keeps the first 90 seconds at
 * 16 kHz mono (what Whisper works at) and sends only this, about 2.9 MB,
 * never the video. Pure — tested in voice.test.ts.
 */

export const WAV_RATE = 16_000;

export function encodeWav(samples: Float32Array, rate = WAV_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return bytes;
}

/** True when the opening is mostly silence (nothing worth transcribing). */
export function isSilent(samples: Float32Array, threshold = 0.01): boolean {
  if (!samples.length) return true;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 16) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.ceil(samples.length / 16)) < threshold;
}

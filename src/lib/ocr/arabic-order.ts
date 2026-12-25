/**
 * Turns text read off a screenshot into the order a person would type it.
 *
 * The on-device reader (`lib/ocr/read-image.ts`, PaddleOCR's Arabic model)
 * reads every line left to right, the way the pixels sit on the screen. For an
 * English line that is already the right order. For a line with Arabic in it,
 * it is backwards: each Arabic word comes out letter-reversed and the words
 * come out last-to-first ("ًالهأ" for "أهلاً"). Numbers and English words
 * inside that line are the exception: they were drawn left to right, so they
 * came out the right way round.
 *
 * The fix, per line that holds any Arabic letter: reverse the whole line, then
 * reverse back every left-to-right run (Latin letters, digits, and the
 * punctuation and spaces between them) so "0021" becomes "1200" again and
 * "ygrenE avoN" becomes "Nova Energy". Lines with no Arabic are left alone.
 *
 * Pure, no DOM, so it is unit-tested (`arabic-order.test.ts`).
 */

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** A character that is drawn left to right: Latin letters, digits, and their symbols. */
const LTR_STRONG = /[A-Za-z0-9\u00C0-\u024F\u0660-\u0669\u06F0-\u06F9$€£%@#&]/;

/** Characters with no direction of their own; they join whichever run surrounds them. */
const NEUTRAL = /[\s.,:;+\-–—/_'"()[\]{}*!?]/;

/**
 * The Arabic model's dictionary has the Persian forms of yeh and kaf, and
 * picks them for a word-final or isolated letter. Egyptian and Gulf offers use
 * the Arabic forms, and the price model and the risk rules match on those.
 */
function normalizeLetters(text: string): string {
  return text.replace(/\u06CC/g, "\u064A").replace(/\u06A9/g, "\u0643");
}

function reverse(text: string): string {
  return Array.from(text).reverse().join("");
}

/** One line, visual order in, typing order out. */
export function toLogicalLine(line: string): string {
  if (!ARABIC.test(line)) return line;

  const chars = Array.from(reverse(line));
  const out: string[] = [];
  let i = 0;
  while (i < chars.length) {
    if (!LTR_STRONG.test(chars[i])) {
      out.push(chars[i]);
      i += 1;
      continue;
    }
    // A left-to-right run: from this strong character, take neutrals only
    // while another strong left-to-right character follows them, so trailing
    // spaces and punctuation stay with the Arabic around the run.
    let end = i + 1;
    let lastStrong = i;
    while (end < chars.length && (LTR_STRONG.test(chars[end]) || NEUTRAL.test(chars[end]))) {
      if (LTR_STRONG.test(chars[end])) lastStrong = end;
      end += 1;
    }
    out.push(...chars.slice(i, lastStrong + 1).reverse());
    i = lastStrong + 1;
  }
  return normalizeLetters(out.join(""));
}

/** Every line of the reader's output, blank lines dropped, ends trimmed. */
export function toLogicalText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => toLogicalLine(line.trim()))
    .filter((line) => line.length > 0)
    .join("\n");
}

/** The first email address in the text, if any, for the "who sent it" field. */
export function firstEmail(text: string): string | null {
  const match = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  return match ? match[0] : null;
}

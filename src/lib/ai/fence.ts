/**
 * Untrusted text goes inside a delimited block of a prompt. A line that equals
 * the closing delimiter would end the block early, so such lines (and the
 * `<<<` / `>>>` markers) are neutralised before the text is embedded.
 */
export function fenceSafe(text: string, closer: string): string {
  return text
    .replace(/[<>]{3,}/g, "")
    .split(/\r?\n/)
    .map((line) => (line.trim() === closer ? `${line} ` + "·" : line))
    .join("\n");
}

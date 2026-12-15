/**
 * How long a line of text stays on screen: as long as a first-grader needs to read it out.
 * Pure logic, unit tested.
 */
export type TextPace = 'tap' | 'slow' | 'normal';

const PACE: Record<TextPace, { start: number; perWord: number; min: number; max: number }> = {
  // 'tap': bubbles wait for a tap; this is only how long before an unread one may give way to newer
  // news, and how long hints that can't be tapped stay up.
  tap: { start: 6, perWord: 3, min: 25, max: 60 },
  // About two seconds a word, plus a moment to notice the bubble.
  slow: { start: 3, perWord: 2, min: 14, max: 35 },
  normal: { start: 2, perWord: 1, min: 8, max: 20 },
};

/** Bubbles stay until tapped. */
export function waitsForTap(pace: TextPace): boolean {
  return pace === 'tap';
}

/** Words that need reading (emoji and numbers count as half a word). */
export function wordCount(text: string): number {
  let n = 0;
  for (const w of text.replace(/<[^>]*>/g, ' ').split(/\s+/)) {
    if (!w) continue;
    n += /\p{L}/u.test(w) ? 1 : 0.5;
  }
  return n;
}

/** Seconds to show `text` for. */
export function readSeconds(text: string, pace: TextPace = 'tap'): number {
  const p = PACE[pace];
  return Math.min(p.max, Math.max(p.min, p.start + wordCount(text) * p.perWord));
}

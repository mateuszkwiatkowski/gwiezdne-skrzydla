/**
 * Text as it should sound when read aloud in Polish: no emoji, math signs as words ("7 plus 5
 * równa się ile?"), whole words in capitals read as words (KOT → kot), not spelled out. Pure.
 */
export function speakable(text: string): string {
  let s = text
    // Pictures and the invisible joiners/selectors between them.
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200d\uFE0E\uFE0F\u20E3]/gu, ' ')
    .replace(/[„”“"«»]/g, '')
    .replace(/…/g, ', ')
    .replace(/→/g, ', ')
    .replace(/□/g, ' ile ')
    .replace(/\s=\s*\?/g, ' równa się ile?')
    .replace(/\s*\+\s*/g, ' plus ')
    .replace(/\s*−\s*/g, ' minus ')
    .replace(/(\d)\s*-\s*(?=\d)/g, '$1 minus ')
    .replace(/\s=\s/g, ' równa się ')
    .replace(/\s<\s/g, ' jest mniejsze od ')
    .replace(/\s>\s/g, ' jest większe od ')
    .replace(/\s+-\s+/g, ', ');
  // Whole words in capitals (KOT, RYBA) are words, not letters to spell.
  s = s.replace(/(?<!\p{L})\p{Lu}{2,}(?!\p{L})/gu, (w) => w.toLowerCase());
  return s.replace(/\s+([,.!?])/g, '$1').replace(/\s+/g, ' ').trim();
}

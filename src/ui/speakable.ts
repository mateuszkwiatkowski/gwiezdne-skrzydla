import { T } from './strings';

/**
 * Text as it should sound when read aloud: no emoji, maths signs as words ("7 plus 5 równa się
 * ile?" / "7 plus 5 equals what?"), whole words in capitals read as words (KOT → kot), not spelled
 * out. Pure; the words come from the language pack.
 */
export function speakable(text: string, W: { plus: string; minus: string; equals: string; what: string; less: string; greater: string } = T.speech): string {
  let s = text
    // Pictures and the invisible joiners/selectors between them.
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200d\uFE0E\uFE0F\u20E3]/gu, ' ')
    .replace(/[„”“"«»]/g, '')
    .replace(/…/g, ', ')
    .replace(/→/g, ', ')
    .replace(/□/g, ` ${W.what} `)
    .replace(/\s=\s*\?/g, ` ${W.equals} ${W.what}?`)
    .replace(/\s*\+\s*/g, ` ${W.plus} `)
    .replace(/\s*−\s*/g, ` ${W.minus} `)
    .replace(/(\d)\s*-\s*(?=\d)/g, `$1 ${W.minus} `)
    .replace(/\s=\s/g, ` ${W.equals} `)
    .replace(/\s<\s/g, ` ${W.less} `)
    .replace(/\s>\s/g, ` ${W.greater} `)
    .replace(/\s+-\s+/g, ', ');
  // Whole words in capitals (KOT, RYBA) are words, not letters to spell.
  s = s.replace(/(?<!\p{L})\p{Lu}{2,}(?!\p{L})/gu, (w) => w.toLowerCase());
  return s.replace(/\s+([,.!?])/g, '$1').replace(/\s+/g, ' ').trim();
}

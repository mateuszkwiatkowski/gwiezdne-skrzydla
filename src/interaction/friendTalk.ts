/**
 * What the girl's friend says now and then: a short, friendly hint that fits where they are and what
 * is still to do, in the right grammatical gender. Pure logic, unit tested.
 */
import { g } from '../ui/polish';
import type { Friend, IslandSnapshot } from './IslandQuest';

export type FriendPlace = 'village' | 'jungle' | 'mountains' | 'main' | 'sea' | 'cave';

export interface FriendTalkState {
  place: FriendPlace;
  flying: boolean;
  night: boolean;
  /** Something nearby worth pointing at. */
  near: 'cow' | 'marmot' | 'pig' | 'chicken' | null;
  islands: IslandSnapshot;
  /** Names to use (they can be changed in the settings). */
  amber: string;
  dragon: string;
  /** Newer things (optional, so older callers and tests keep working). */
  winter?: boolean;
  rainbow?: boolean;
  baby?: string | null;
  weather?: 'rain' | 'snow' | 'fog' | 'rainbow' | null;
  dawn?: boolean;
}

/** Every line that fits right now (most useful first). */
export function friendLines(f: Friend, s: FriendTalkState): string[] {
  const q = s.islands;
  const out: string[] = [];
  // What's still to do comes first.
  if (q.lightCrystal && !q.festival) {
    out.push(q.villageFound ? 'Lećmy do latarni w wiosce! Dziadek będzie taki szczęśliwy!' : 'Moja wioska jest na wyspie z dżunglą, w zatoce za skałami. Pokażę ci!');
  }
  if (!q.villageFound) out.push('Moja wioska chowa się w zatoce na wyspie z dżunglą. Wypatruj jej z góry!');
  if (q.villageFound && q.fish === 0 && !q.feast) out.push('Dziadek Bartek ma zagadki. Za każdą dostaniesz rybkę dla smoków!');
  if (q.fish > 0 && !q.feast) out.push(`${s.amber} chętnie zje rybkę. Inne smoki też!`);
  if (q.feast && !q.festival) out.push('Wszystkie smoki najedzone! Ale była uczta!');
  // The weather and the time of day.
  if (s.weather === 'rainbow') out.push('Patrz, tęcza! Po deszczu zawsze jest najładniejsza.');
  if (s.weather === 'rain') out.push(`Pada deszczyk! ${s.dragon} lubi, jak mu kapie na nos.`);
  if (s.weather === 'snow') out.push('Ale sypie! Płatki śniegu łaskoczą w nos.');
  if (s.weather === 'fog') out.push('Ale mgła! Trzymajmy się blisko smoków.');
  if (s.dawn) out.push(g(f.girl, 'Dzień dobry! Słońce dopiero wstaje. Ale wcześnie wstałam!', 'Dzień dobry! Słońce dopiero wstaje. Ale wcześnie wstałem!'));
  // Newer adventures.
  if (s.winter) out.push('Ale śnieg! Ulepimy bałwana? Smoki na pewno pomogą!');
  if (s.rainbow === false && q.festival) out.push('Widzisz te wyspy w chmurach za plażą? Polećmy tam poszukać tęczowych piór!');
  if (s.baby) out.push(`${s.baby} rośnie jak na drożdżach! Dasz mu rybkę?`);
  // Where we are.
  if (s.place === 'village') {
    out.push('Tu mieszkam! Chodź, pokażę ci świnki w zagrodzie.');
    out.push('Kogut budzi całą wioskę. Czasem nawet w południe!');
  }
  if (s.place === 'cave') out.push('Tu było tak ciemno… A teraz kryształy świecą jak tęcza!');
  if (s.place === 'jungle') out.push('Słyszysz papugi? Są takie kolorowe!');
  if (s.place === 'mountains') out.push('Brr, w górach jest chłodniej! Ale jaki widok!');
  if (s.place === 'main') out.push(`Tu poznałaś ${s.dragon}? Ale ładna plaża!`);
  if (s.place === 'sea' && s.flying) out.push(g(f.girl, 'Ale szybko lecimy! Jestem taka szczęśliwa!', 'Ale szybko lecimy! Jestem taki szczęśliwy!'));
  if (s.flying && s.place !== 'sea') out.push(`${s.amber} lubi latać nisko nad drzewami. Wiuuu!`);
  if (s.night) out.push('Popatrz na gwiazdy! Gwiazdki na skrzydłach smoków świecą jak one.');
  if (s.near === 'cow') out.push('Krowy mają dzwonki, żeby się nie zgubić we mgle.');
  if (s.near === 'marmot') out.push('Świstak! Jak gwiżdże, to znaczy, że uważa.');
  if (s.near === 'pig') out.push('Świnki lubią błotko. Chrum, chrum!');
  if (s.near === 'chicken') out.push('Kury! Tylko nie mów Pestce, bo zacznie je gonić.');
  if (q.festival) out.push('Dziękuję, że mnie znalazłaś. Jesteś najlepszą przyjaciółką!');
  out.push(g(f.girl, 'Dobrze, że mnie znalazłaś. Sama bym stamtąd nie wyszła!', 'Dobrze, że mnie znalazłaś. Sam bym stamtąd nie wyszedł!'));
  out.push('Fajnie, że jesteśmy razem!');
  return out;
}

/** Pick one line: mostly the most useful one, sometimes something else, never the same twice in a row. */
export function pickFriendLine(f: Friend, s: FriendTalkState, last: string | null, r: () => number = Math.random): string {
  const lines = friendLines(f, s).filter((l) => l !== last);
  if (!lines.length) return last ?? '';
  return r() < 0.5 ? lines[0] : lines[Math.floor(r() * lines.length)];
}

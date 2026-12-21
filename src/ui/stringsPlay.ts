/**
 * Polish words the game logic builds sentences from: default names, the friend's chatter, the
 * fisherman's riddles and stories, the letter riddles' word list, and how numbers are read aloud.
 * Merged into `T` in strings.ts (the English version is in `en/play.ts`).
 */
import type { DragonId } from '../interaction/IslandQuest';
import type { Word } from '../interaction/puzzleLetters';
import { g, plural } from './polish';

/** "jest 1 ryba", "są 2 ryby", "jest 5 ryb" */
const jest = (n: number) => plural(n, 'jest', 'są', 'jest');
const ryb = (n: number, acc = false) => plural(n, acc ? 'rybę' : 'ryba', 'ryby', 'ryb');

export interface StoryText {
  op: '+' | '-';
  text: (a: number, b: number) => string;
  hint: string;
}

export const PLAY_TEXT = {
  /** Default names (a parent can rename the three big dragons; known defaults follow the language). */
  names: {
    wegielek: 'Węgielek',
    perelka: 'Perełka',
    bursztyn: 'Bursztyn',
    kropka: 'Kropka',
    pestka: 'Pestka',
    kropelka: 'Kropelka',
    wicherek: 'Wicherek',
    spioszek: 'Śpioszek',
    girls: ['Zosia', 'Hania', 'Ola', 'Lena', 'Maja', 'Julka'],
    boys: ['Staś', 'Antek', 'Kuba', 'Franek', 'Jaś', 'Tymek'],
    baby: ['Iskierka', 'Gwiazdek', 'Puszek', 'Malinka', 'Groszek', 'Tęczuś'],
    babyColours: ['Niebo', 'Malina', 'Mięta', 'Słoneczko', 'Fiołek', 'Iskra'],
    starIdeas: ['Wielki Smok', 'Mała Rybka', 'Latawiec', 'Kot na płocie', 'Gwiezdny Domek', 'Skrzydło', 'Korona', 'Łódka'],
    /** "Czerwone pióro!" (rainbow feathers, red to violet). */
    feathers: ['Czerwone', 'Pomarańczowe', 'Żółte', 'Zielone', 'Niebieskie', 'Granatowe', 'Fioletowe'],
  },
  /** What each dragon finds in its parcel (after "dostaje"). */
  presents: {
    wegielek: 'piłkę w gwiazdki',
    kropka: 'srebrny dzwoneczek',
    pestka: 'pluszową rybkę',
    kropelka: 'gumową kaczuszkę',
    wicherek: 'kolorowy latawiec',
    spioszek: 'puchatą poduszkę',
    perelka: 'naszyjnik z muszelek',
    bursztyn: 'mały bębenek',
  } as Record<DragonId, string>,
  /** Hide-and-seek: hot to very cold. */
  warmth: ['🔥 Gorąco! Tuż, tuż!', '☀️ Cieplej, cieplej…', '🌤️ Ciepło…', '❄️ Zimno…', '🧊 Bardzo zimno! Szukaj gdzie indziej.'],
  /** The friend's chatter (in the friend's own gender). */
  friend: {
    toLighthouse: 'Lećmy do latarni w wiosce! Dziadek będzie taki szczęśliwy!',
    showHome: 'Moja wioska jest na wyspie z dżunglą, w zatoce za skałami. Pokażę ci!',
    villageHidden: 'Moja wioska chowa się w zatoce na wyspie z dżunglą. Wypatruj jej z góry!',
    riddles: 'Dziadek Bartek ma zagadki. Za każdą dostaniesz rybkę dla smoków!',
    fishFor: (amber: string) => `${amber} chętnie zje rybkę. Inne smoki też!`,
    feast: 'Wszystkie smoki najedzone! Ale była uczta!',
    rainbow: 'Patrz, tęcza! Po deszczu zawsze jest najładniejsza.',
    rain: (dragon: string) => `Pada deszczyk! ${dragon} lubi, jak mu kapie na nos.`,
    snow: 'Ale sypie! Płatki śniegu łaskoczą w nos.',
    fog: 'Ale mgła! Trzymajmy się blisko smoków.',
    dawn: (girl: boolean) => `Dzień dobry! Słońce dopiero wstaje. Ale wcześnie ${g(girl, 'wstałam', 'wstałem')}!`,
    winter: 'Ale śnieg! Ulepimy bałwana? Smoki na pewno pomogą!',
    skyIslands: 'Widzisz te wyspy w chmurach za plażą? Polećmy tam poszukać tęczowych piór!',
    baby: (name: string) => `${name} rośnie jak na drożdżach! Dasz mu rybkę?`,
    village: ['Tu mieszkam! Chodź, pokażę ci świnki w zagrodzie.', 'Kogut budzi całą wioskę. Czasem nawet w południe!'],
    cave: 'Tu było tak ciemno… A teraz kryształy świecą jak tęcza!',
    jungle: 'Słyszysz papugi? Są takie kolorowe!',
    mountains: 'Brr, w górach jest chłodniej! Ale jaki widok!',
    main: (dragon: string) => `Tu poznałaś ${dragon}? Ale ładna plaża!`,
    seaFast: (girl: boolean) => `Ale szybko lecimy! Jestem ${g(girl, 'taka szczęśliwa', 'taki szczęśliwy')}!`,
    flyLow: (amber: string) => `${amber} lubi latać nisko nad drzewami. Wiuuu!`,
    night: 'Popatrz na gwiazdy! Gwiazdki na skrzydłach smoków świecą jak one.',
    cow: 'Krowy mają dzwonki, żeby się nie zgubić we mgle.',
    marmot: 'Świstak! Jak gwiżdże, to znaczy, że uważa.',
    pig: 'Świnki lubią błotko. Chrum, chrum!',
    chicken: 'Kury! Tylko nie mów Pestce, bo zacznie je gonić.',
    bestFriend: 'Dziękuję, że mnie znalazłaś. Jesteś najlepszą przyjaciółką!',
    found: (girl: boolean) => `Dobrze, że mnie znalazłaś. ${g(girl, 'Sama bym stamtąd nie wyszła', 'Sam bym stamtąd nie wyszedł')}!`,
    together: 'Fajnie, że jesteśmy razem!',
  },
  /** The fisherman's number riddles. */
  puzzle: {
    addHint: (a: number, b: number) => `Policz rybki: najpierw ${a}, potem jeszcze ${b}.`,
    subHint: (a: number, b: number) => `Masz ${a} rybek. Zakryj ${b} i policz, ile zostało.`,
    missingFirst: (b: number, c: number) => `Ile trzeba dodać do ${b}, żeby było ${c}? Licz od ${b} na palcach.`,
    missingSecond: (a: number, c: number) => `Licz od ${a} do ${c} na palcach.`,
    missingMinus: (c: number, a: number) => `Ile rybek trzeba zabrać z ${c}, żeby zostało ${a}?`,
    compareBeak: 'Dzióbek „<” zawsze otwiera się do większej liczby.',
    compareSum: (a: number, b: number, c: number) => `Najpierw policz ${a} + ${b}, potem porównaj z ${c}.`,
    seqUp: (x0: number, x1: number) => `Co ile rosną liczby? Sprawdź: ${x0} → ${x1}.`,
    seqDown: (x0: number, x1: number) => `Co ile maleją liczby? Sprawdź: ${x0} → ${x1}.`,
    coin: (c: number) => `${c} zł`,
    coinUnit: 'zł',
    coinsStory: 'Ile złotych jest w sakiewce?',
    coinsHint: (c: number) => `Zacznij od największej monety: ${c}, i dodawaj resztę.`,
    groupsStory: (boats: number, each: number) =>
      `${boats} ${plural(boats, 'łódka', 'łódki', 'łódek')}, w każdej po ${each} ${plural(each, 'rybie', 'ryby', 'ryb')}. Ile ryb razem?`,
    groupsHint: (each: number, counts: number[]) => `Licz po ${each}: ${counts.join(', ')}…`,
    tensOnes: 'Dziesiątki zostają, licz tylko jedności.',
    tensBaskets: (a: number, op: string, b: number) => `Każdy koszyk to 10 ryb. Policz koszyki: ${a} ${op} ${b}.`,
    stories: [
      {
        op: '-',
        text: (a, b) => `Rybak złowił ${a} ${ryb(a, true)}. ${b} ${ryb(b, true)} dał mewom. Ile ryb mu zostało?`,
        hint: 'Narysuj palcem ryby i skreśl te dla mew.',
      },
      {
        op: '+',
        text: (a, b) => `W łódce ${jest(a)} ${a} ${ryb(a)}. Rybak złowił jeszcze ${b}. Ile ryb jest teraz w łódce?`,
        hint: 'Policz ryby w łódce, a potem dolicz nowe.',
      },
      {
        op: '+',
        text: (a, b) =>
          `Na podwórku ${jest(a)} ${a} ${plural(a, 'kura', 'kury', 'kur')}. ${plural(b, 'Przybiegła', 'Przybiegły', 'Przybiegło')} jeszcze ${b}. Ile kur jest razem?`,
        hint: 'Ile kur było na początku? Dolicz te, które przybiegły.',
      },
      {
        op: '-',
        text: (a, b) =>
          `Na pomoście ${plural(a, 'siedzi', 'siedzą', 'siedzi')} ${a} ${plural(a, 'mewa', 'mewy', 'mew')}. ${b} ${plural(b, 'odleciała', 'odleciały', 'odleciało')}. Ile mew zostało?`,
        hint: 'Ile mew było? Zabierz te, które odleciały.',
      },
      {
        op: '+',
        text: (a, b) =>
          `W zagrodzie ${plural(a, 'śpi', 'śpią', 'śpi')} ${a} ${plural(a, 'świnka', 'świnki', 'świnek')}, a w błotku ${plural(b, 'tapla się', 'taplają się', 'tapla się')} ${b}. Ile jest świnek?`,
        hint: 'Dodaj świnki śpiące i te w błotku.',
      },
      {
        op: '-',
        text: (a, b) => `W koszu ${jest(a)} ${a} ${plural(a, 'jajko', 'jajka', 'jajek')}. Babcia wzięła ${b} na naleśniki. Ile jajek zostało?`,
        hint: 'Ile jajek było? Zabierz te na naleśniki.',
      },
      {
        op: '+',
        text: (a, b) => `Węgielek zjadł rano ${a} ${ryb(a, true)}, a wieczorem ${b}. Ile ryb zjadł przez cały dzień?`,
        hint: 'Dodaj ryby z rana i z wieczora.',
      },
    ] as StoryText[],
  },
  /** The letter riddles: words without two-letter sounds at the start (CH, CZ, SZ, RZ, DZ). */
  letters: {
    words: [
      { word: 'RYBA', icon: '🐟', syllables: ['RY', 'BA'] },
      { word: 'KOT', icon: '🐱', syllables: ['KOT'] },
      { word: 'PIES', icon: '🐶', syllables: ['PIES'] },
      { word: 'DOM', icon: '🏠', syllables: ['DOM'] },
      { word: 'SMOK', icon: '🐉', syllables: ['SMOK'] },
      { word: 'LAS', icon: '🌲', syllables: ['LAS'] },
      { word: 'SOWA', icon: '🦉', syllables: ['SO', 'WA'] },
      { word: 'KURA', icon: '🐔', syllables: ['KU', 'RA'] },
      { word: 'KROWA', icon: '🐄', syllables: ['KRO', 'WA'] },
      { word: 'ŻABA', icon: '🐸', syllables: ['ŻA', 'BA'] },
      { word: 'LODY', icon: '🍦', syllables: ['LO', 'DY'] },
      { word: 'ŁÓDKA', icon: '⛵', syllables: ['ŁÓD', 'KA'] },
      { word: 'MOTYL', icon: '🦋', syllables: ['MO', 'TYL'] },
      { word: 'LISEK', icon: '🦊', syllables: ['LI', 'SEK'] },
      { word: 'BANAN', icon: '🍌', syllables: ['BA', 'NAN'] },
      { word: 'JABŁKO', icon: '🍎', syllables: ['JABŁ', 'KO'] },
      { word: 'GWIAZDA', icon: '⭐', syllables: ['GWIAZ', 'DA'] },
      { word: 'KACZKA', icon: '🦆', syllables: ['KACZ', 'KA'] },
      { word: 'MUSZLA', icon: '🐚', syllables: ['MUSZ', 'LA'] },
      { word: 'TĘCZA', icon: '🌈', syllables: ['TĘ', 'CZA'] },
    ] as Word[],
    alphabet: 'ABCDEFGHIJKLŁMNOPRSTUWYZŻ'.split(''),
    syllables: ['BA', 'KO', 'MA', 'LA', 'RA', 'TA', 'WA', 'DY', 'KA', 'NA', 'PO', 'MI', 'LO', 'RY', 'SO'],
    /** Letters a child might mix up with this one go into the choices first. */
    lookalike: { B: ['P', 'D'], P: ['B', 'R'], D: ['B', 'T'], M: ['N', 'W'], N: ['M', 'U'], K: ['G', 'T'], G: ['K'], L: ['Ł', 'T'], Ł: ['L'], Ż: ['Z'], Z: ['Ż', 'S'], S: ['Z'] } as Record<string, string[]>,
    first: (what: string) => `Na jaką literę zaczyna się słowo ${what}?`,
    firstHint: (word: string) => `Powiedz głośno: ${word}. Jaki dźwięk słyszysz na początku?`,
    last: (what: string) => `Na jaką literę kończy się słowo ${what}?`,
    lastHint: (word: string) => `Powiedz powoli: ${word}. Co słychać na samym końcu?`,
    syllable: (what: string) => `Jakiej sylaby brakuje w słowie ${what}?`,
    syllableHint: (parts: string) => `Klaśnij przy każdej sylabie: ${parts}.`,
    count: (word: string, icon: string) => `Ile liter ma słowo ${word}? ${icon}`,
    countHint: 'Pokaż palcem każdą literę i policz.',
  },
  /** Reading aloud: the voice's language and maths signs as words. */
  speech: {
    lang: 'pl-PL',
    plus: 'plus',
    minus: 'minus',
    equals: 'równa się',
    what: 'ile',
    less: 'jest mniejsze od',
    greater: 'jest większe od',
  },
  language: {
    title: 'Język',
    names: { pl: '🇵🇱 Polski', en: '🇬🇧 English' },
  },
  modelFallback: 'Model smoka nie wczytał się, gram z zastępczym.',
};

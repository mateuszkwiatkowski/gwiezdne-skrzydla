/** Player-facing text for the islands over the sea (Polish). Merged into `T` in strings.ts. */
import type { Friend } from '../interaction/IslandQuest';
import { accusative, callName, g, playerName, vocative } from './polish';

export const ISLAND_TEXT = {
  talk: { next: 'Dalej', again: 'Przeczytaj jeszcze raz' },
  riddle: {
    ask: 'Zagadka! Pomyśl spokojnie 🙂',
    right: (a: string) => `Brawo! To ${a}. Proszę, rybka dla smoków! 🐟`,
    almost: 'Prawie! Spróbujmy jeszcze raz, policzmy razem.',
    more: 'Jeszcze jedna!',
    bye: 'Dziękuję, pa pa!',
  },
  fisher: {
    name: 'Rybak Bartek',
    icon: '🎣',
    first: [
      'Dzień dobry! A skąd się tu wzięłaś? Mało kto znajduje naszą wioskę!',
      'Jestem Bartek, łowię ryby. Lubisz zagadki? Za każdą dobrą odpowiedź dam ci rybkę dla smoków 🐟',
    ],
    get greet() {
      return [`Witaj${callName()}! Masz ochotę na zagadkę?`];
    },
    friendLost: (f: Friend, amber: string) => [
      `${g(f.girl, 'Moja wnuczka', 'Mój wnuk')} ${f.name} ${g(f.girl, 'poleciała', 'poleciał')} na smoku ${amber} do Kryształowych Jaskiń w Wysokich Górach.`,
      `Kryształy przy wejściu zgasły i zrobiło się tam ciemno. ${f.name} pewnie czeka, aż ktoś przyniesie światło.`,
      'Gwiazdki na skrzydłach twojego smoka świecą jak lampion! Wejście jest u stóp najwyższej góry, przy łące z krowami.',
    ],
    thanks: (f: Friend) => [`Dziękuję, że ${g(f.girl, 'przyprowadziłaś', 'przyprowadziłaś')} ${accusative(f.name, f.girl)} do domu! Zagadka?`],
    riddle: 'Zagadka!',
    bye: 'Pa pa!',
    story: 'Opowiedz jeszcze raz',
  },
  cave: {
    enter: 'Do jaskini',
    exit: 'Wyjdź na zewnątrz',
    wake: 'Obudź kryształ',
    take: 'Weź Kryształ Światła',
    hello: 'Cześć!',
    highFive: 'Przybij piątkę',
    inside: (d: string) => `Gwiazdki smoka ${d} świecą jak lampion ✨ Znajdź śpiące kryształy.`,
    sleeping: 'Ten kryształ śpi… Dotknij go ✋',
    woke: (n: number) => `Kryształ się obudził! ${n} / 4 ✨`,
    allAwake: 'Wszystkie kryształy świecą! Ktoś woła z głębi jaskini…',
    calling: (f: Friend) => `Słychać ${f.girl ? 'dziewczynkę' : 'chłopca'}: „Halo! Jest tu ktoś?”`,
    friendLines: (f: Friend, amber: string) => [
      `${f.name}: ${playerName() || 'To ty'}?! Jak dobrze, że przyleciałaś! Zrobiło się tak ciemno…`,
      `${amber} i ja szukaliśmy Kryształu Światła dla dziadka. Jest w wielkiej sali za nami!`,
      'Weźmy go razem i wylećmy stąd przez dziurę w sklepieniu. Lecimy obok ciebie!',
    ],
    freed: (f: Friend) => `${f.name} ${g(f.girl, 'jest', 'jest')} z tobą! 🙌`,
    toLight: 'Kryształ Światła czeka w wielkiej sali ✨',
    tookLight: 'Masz Kryształ Światła! Wylatujemy! 🐉',
    toVillage: 'Zanieś Kryształ Światła do latarni w ukrytej wiosce 🏘️',
    findVillage: 'Kryształ Światła pasuje do latarni. Poszukaj ukrytej wioski na wyspie z dżunglą 🌴',
    hintMountain: 'U stóp najwyższej góry jest wejście do Kryształowych Jaskiń 💎',
    flyIn: 'Leć nisko, prosto w wejście do jaskini u stóp najwyższej góry 💎',
    needDragon: (d: string) => `W jaskini jest ciemno. Zawołaj smoka ${d}, on poświeci 📣`,
  },
  festival: {
    lit: 'Latarnia znowu świeci! 🏮',
    lines: (f: Friend) => [
      `Latarnia świeci! A ${f.name} ${g(f.girl, 'wróciła', 'wrócił')} do domu! ${playerName() ? `${vocative(playerName())}, jesteś` : 'Jesteś'} bardzo dzielna.`,
      `${f.name}: Dziękuję! Teraz możemy razem latać, kiedy tylko zechcesz!`,
      'Od dziś cała wioska to twoi przyjaciele. Zostańcie na święto, zatańczmy przy ognisku!',
    ],
    hurray: 'Hurra!',
    done: 'Święto latarni! Wioska świętuje nocą 🎉',
  },
  village: {
    found: 'Odkryłaś ukrytą wioskę!',
    hint: 'Gdzieś na tej wyspie ukrywa się wioska. Wypatruj jej z góry 👀',
    fisherHint: 'Rybak przy pomoście ma dla ciebie zagadki 🎣',
    fish: (n: number) => `🐟 × ${n}`,
    feast: 'Smocza uczta! Wszystkie smoki najedzone 💛',
    fedFirst: (name: string) => `${name}: mniam! 🐟`,
    /** What each dragon does with its first fish (shown once). */
    fedLine: {
      wegielek: (n: string) => `${n} podrzuca rybkę i łapie ją w locie!`,
      kropka: () => 'Kropka mruczy z zamkniętymi oczami.',
      pestka: () => 'Pestka chce jeszcze!',
      kropelka: () => 'Kropelka chlapie z radości!',
      wicherek: () => 'Wicherek trzepocze skrzydełkami!',
      spioszek: () => 'Śpioszek ziewa… pełny brzuszek!',
      perelka: (n: string) => `${n} dziękuje i się kłania.`,
      bursztyn: (n: string) => `${n} połyka rybkę jednym kłapnięciem!`,
    } as Record<string, (name: string) => string>,
  },
};

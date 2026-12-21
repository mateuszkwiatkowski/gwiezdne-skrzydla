# AGENTS.md — Gwiezdne Skrzydła

Instrukcje dla agentów i programistów rozwijających ten projekt. Wymagania są streszczone na końcu
pliku, w sekcji „Wymagania”.

## Czym jest projekt

Spokojna gra przygodowa 3D dla dzieci (ok. 7 lat): eksploracja wyspy, zaprzyjaźnianie się ze smokiem
i wspólne latanie. Działa w przeglądarce jako PWA (iPad i Mac to priorytet), offline, bez backendu,
kont, reklam ani telemetrii. Kod: MIT; model smoka i ikony: CC0 (`LICENSE`).

## Decyzje projektowe

- **Wszystkie postacie są oryginalne.** Projektujemy własny wygląd, imiona i melodie; postacie z filmów,
  gier i piosenek są tylko ogólną inspiracją klimatu (przyjaźń, oswajanie, lot nad morzem).
  **Węgielek** to „gwiezdny smok”: grafitowo-granatowy, z bursztynowymi oczami, krótkimi zakręconymi
  rogami, grzebieniem miękkich płetewek, świecącymi „gwiazdkami” na skrzydłach i płetwą ogonową
  w kształcie półksiężyca. **Perełka** korzysta z tego samego modelu (skala 0,94), z własną paletą:
  perłowa biel, liliowe skrzydła, złote rogi, fiołkowe oczy. Imiona smoków zmienia się w ustawieniach.
- **Bohaterka to dziewczynka bez imienia.** W kodzie: `hero`, `HeroModel`, w komentarzach „the girl”.
  Imię pojawia się w tekstach tylko z ustawienia „Imię gracza” (`settings.playerName`, domyślnie puste):
  `playerName()`, `callName()` i `vocative()` z `ui/polish.ts`. Teksty piszemy tak, żeby brzmiały dobrze
  z imieniem i bez niego.
- **Cel gry po oswojeniu: „Rodzina Węgielka”.** Pięć smoczków (Kropka, Pestka, Kropelka, Wicherek,
  Śpioszek), po jednym w każdej krainie, każdy z prostą czynnością (pogłaskać, nakarmić, przelecieć obok,
  dodać odwagi i polecieć razem, obudzić). Znalezione dołączają do stada. Perełka krąży nad wyspą;
  gdy cała gromadka jest razem, przylatuje w nocnej scenie powrotu. Do tego 30 gwiezdnych okruchów
  w powietrzu (nagroda: gwiazdozbiór smoka) i album zamiast punktów. Zero limitów, kolejność dowolna.
- **„Wyspy za morzem”.** Archipelag: główna wyspa, **Szmaragdowa Dżungla** z ukrytą
  wioską rybacką i **Wysokie Góry** z **Kryształowymi Jaskiniami**. Rybak Bartek daje zagadki
  z matematyki pierwszej klasy (adaptacyjne, `PuzzleCoach`) w zamian za ryby; rybami karmi się
  każdego smoka (komplet = „Smocza uczta”). Darmowe kosze z rybami zostały tylko dwa, na czas, gdy są
  potrzebne w historii. W jaskiniach 4 kryształy, **przyjaciel** (losowa płeć i imię przy każdej nowej
  przygodzie, oryginalna postać) i jego smok **Bursztyn** (oryginalny, paleta `amber`); potem
  Kryształ Światła i **Święto latarni** w wiosce. Krowy i inne zwierzęta są tylko sąsiadami smoków:
  smoki jedzą wyłącznie ryby.
- Wszystkie smoki to jeden GLB klonowany przez `SkeletonUtils.clone`, kolory są w `PALETTES`
  (`src/dragon/DragonMaterials.ts`) i trafiają do shaderów jako uniformy.
- HTTPS dla iPada: Tailscale Serve (opisane w README.md).
- Model smoka powstaje skryptem Blendera (`tools/blender/`), uruchamianym headless.
  Wynik (`public/models/dragon.glb`) jest commitowany, żeby gra działała bez Blendera.
- Dźwięk i muzyka są w całości syntezowane w Web Audio (zero plików audio i problemów licencyjnych).

## Stos

Three.js (WebGLRenderer, WebGL 2), TypeScript (strict), Vite, vite-plugin-pwa, Vitest, Playwright.
Bez frameworków UI. Bez CDN w runtime: wszystko musi być w buildzie.

## Polecenia

```sh
npm install          # zależności
npm run dev          # serwer deweloperski (http://localhost:5173, także w sieci LAN)
npm run typecheck    # tsc --noEmit
npm test             # testy jednostkowe (Vitest)
npm run build        # build produkcyjny do dist/
npm run preview      # podgląd buildu (http://localhost:4173)
npm run e2e          # testy Playwright (uruchamia preview sam)
npm run model        # przebudowa modelu smoka w Blenderze
```

Przed commitem: `npm run typecheck && npm test && npm run build`.

## Struktura `src/`

| Katalog        | Odpowiedzialność |
|----------------|------------------|
| `core/`        | pętla gry, zegar, wykrywanie urządzenia, profile jakości, adaptacyjna rozdzielczość, eventy |
| `render/`      | renderer, światło (cienie rosną z wysokością lotu), niebo, mgła, doba (`dayCycle`: klatki kluczowe atmosfery, wpływ pogody), `PostFX` (poświata, korekta kolorów; profil `postfx`), obsługa utraty kontekstu, wspólne materiały (`materials.ts`) i kawałki GLSL (`glsl.ts`) |
| `world/`       | wyspy jako czyste funkcje (`island.ts`, `jungle.ts`, `alpine.ts`, `caves.ts`, `archipelago.ts`), `Heightmap`/`Ground` (wspólny grunt, poziom wody, sklepienie jaskiń), teren z paletą wyspy, woda całego archipelagu, roślinność (`treeShapes`, `treePlacement`, instancing), `Cave`, `Weather` (opady, tęcza, zorza, liście), `Environment` (zegar, pogoda, pora roku), `weatherPlan` (czysta logika pogody), cząsteczki |
| `village/`     | ukryta wioska: układ (`villageLayout`), budynki, mieszkańcy, zwierzęta (`Critters`) |
| `assets/`      | ładowanie GLB, błędy ładowania |
| `input/`       | klawiatura+mysz, dotyk; wszystko sprowadzone do wspólnego `InputState` |
| `camera/`      | kamera spacerowa i lotna, przejścia, kolizje kamery |
| `player/`      | bohaterka: model (wspólny dla ludzi, wygląd z `looks.ts`), ruch, kroki |
| `dragon/`      | `DragonRig` (kontrakt modelu), animator, palety, `Family` (smoczki i Perełka), `Flock` (stado), model zastępczy |
| `flight/`      | arcade'owy model lotu, tryb uproszczony, asysta lądowania |
| `interaction/` | `Adventure` (wspólny stan i spacer), `ActionButtons` (co robi ✋), `scenes.ts` (początek i koniec scenki), `Later` (opóźnienia w czasie gry), `TamingScenes`, `FlightScenes`, `Cutscenes`, `Taming` i `Quest` (czysta logika), `QuestDirector`; wyspy: `IslandQuest` i `puzzles` (czysta logika), `IslandDirector`, `CaveScenes`, `FriendCompanion`, `Festival`, `islandGuide` |
| `ui/`          | menu, ustawienia (`SettingsPanel`), album i strzałka celu (`Album`), rozmowy i zagadki (`TalkPanel`), HUD, pauza (HTML/CSS), kolejka nowin (`Toasts`), czas czytania (`readTime`); teksty w `strings.ts`, `stringsIslands.ts` (dołączane wprost do `T`) i `stringsFun.ts` (`T.fun`), odmiana w `polish.ts` |
| `audio/`       | silnik Web Audio, muzyka generatywna, efekty, `IslandSounds` (zwierzęta, deszcz, jaskinie, kryształy) |
| `save/`        | zapis w localStorage z wersjonowaniem i migracjami |

## Języki

- Gra jest po polsku i po angielsku. Wszystkie teksty dla gracza są w paczkach językowych: polska w `ui/strings.ts`,
  `stringsIslands.ts`, `stringsFun.ts`, `stringsPlay.ts` (imiona, zagadki, historyjki, słowa do liter, wypowiedzi
  przyjaciela, słowa do czytania na głos), angielska w `ui/en/` (ten sam kształt; typ `Texts` pilnuje kompletu, a
  `tests/unit/english.test.ts` brakujących kluczy i polskich liter). Nowy tekst dopisuj do **obu** paczek.
- `T` to paczka języka wybranego przy starcie (`ui/lang.ts`: `?lang=`, zapamiętany wybór, język przeglądarki;
  w testach jednostkowych zawsze polski). Zmiana języka przeładowuje stronę (`setLang`), więc stałe zbudowane z `T`
  przy wczytaniu modułu (np. `HATCHLINGS`, `FEATHERS`, `PRESENTS`) są w porządku.
- Odmiana: polska w `ui/polish.ts` (rodzaj, przypadki, liczba mnoga), angielska w `ui/en/grammar.ts`. Funkcje w
  paczkach dostają imiona w mianowniku i same je odmieniają (np. `T.fun.hideSeek.found(imię)`).
- Domyślne imiona trzech dużych smoków idą za językiem (`SaveSystem`: domyślne imię z dowolnej paczki zamienia się na
  bieżące); własne imię rodzica zostaje. Logika gry nie zawiera tekstu: liczby i dane w kodzie, zdania w paczce.
- Testy e2e i narzędzia działają po polsku (`locale: 'pl-PL'` w `playwright.config.ts`, `withDebug` dopisuje `lang=pl`,
  `GAME_LANG=en` dla zrzutów po angielsku: `tools/english.mjs`); `tests/e2e/english.spec.ts` przechodzi grę po angielsku.
  Manifest PWA zostaje polski (jeden manifest dla obu języków).

## Konwencje

- Cały tekst widoczny dla gracza z paczek językowych (polska i angielska), krótki, duże przyciski (min. 64 px na dotyku).
- Dziecko czyta powoli: napisy duże (podpowiedź 35 px, nowiny 32 px), a czas na ekranie zawsze
  z `ui.readTime(tekst)` (ustawienie „Tempo napisów”, `settings.textWait`), nigdy stała liczba sekund.
  Domyślne „Aż stuknę” (`'tap'`): nowiny (`ui.toast`, kolejka) i dymek przyjaciela (`ui.say`) czekają na stuknięcie.
  Czasy 2–20 s okazały się dla niej za krótkie.
- Zero przemocy, kar, limitów czasu, punktów, śmierci. Nic nie może „pójść źle”;
  błędy gracza kończą się łagodną reakcją i podpowiedzią.
- Logika gry (oswajanie, lot, zapis) ma być czystym TypeScriptem bez zależności od DOM/WebGL
  tam, gdzie to możliwe, żeby dało się ją testować w Vitest.
- Jednostki: metry i sekundy. Oś Y w górę. Smok i bohaterka patrzą wzdłuż +Z w przestrzeni modelu.
- Nie dodawaj zależności bez wyraźnej potrzeby. Żadnych usług zewnętrznych, analityki, linków na zewnątrz.
- Profile jakości są w `src/core/quality.ts`; nowe kosztowne efekty muszą mieć przełącznik w profilu.
  Obróbka obrazu (`postfx`) i zasięg cieni (`shadowReach`) też są w profilu; na „Niska” obróbka jest wyłączona.
- Zmiana rozmiaru płótna czyści obraz: rozmiar i rozdzielczość zmienia tylko `Renderer` tuż przed rysowaniem klatki
  (i tylko gdy naprawdę się zmieniły). Nigdy nie wołaj `gl.setSize`/`setPixelRatio` poza nim, bo obraz mrugnie.
  Adaptacyjna rozdzielczość (`AdaptiveResolution`) zmienia się rzadko i nie krąży w kółko; sprawdza to
  `tools/blink.mjs` (`SLOW=1.85 CLIFF=1` udaje kartę graficzną na granicy płynności) i `tests/unit/adaptiveResolution.test.ts`.
- Zrzuty „przed / po” zmian w grafice: `OUT=before|after node tools/shot.mjs URL x.png 7000 ./tools/look.mjs`.
- Kolory w shaderach przed `pow()` zawsze `clamp(…, 0.0, 1.0)`: przy MSAA (obróbka obrazu) wartości poza trójkątem
  bywają ujemne, `pow` daje NaN, a poświata robi z tego migające iskierki (było tak z trawą w Firefoksie).
  Diagnostyka: `tools/hdrscan.mjs` (NaN i przepalone piksele obiekt po obiekcie, `SAMPLES=4`, `BROWSER=firefox`),
  `tools/flicker.mjs` (migotanie trawy z obróbką i bez).
- Pliki < ~400 linii; dziel moduły, zanim urosną.

## Wzorce w kodzie

- **Przycisk ✋ to `Action`** (`interaction/Extras.ts`): `{ kind, icon, label, run, pulse?, feeds?, story? }`.
  Akcję tworzy moduł, który ma logikę (`ActionButtons.computeContext`, `QuestDirector.contextNear`,
  `IslandDirector`, `CaveScenes.contextNear`, `Extra.context`); nie ma osobnej listy ikon ani `switch` po rodzajach.
  `story` = krok historii oswajania (obsługuje go `TamingScenes`), `feeds` = przycisk przyjmuje niesioną rybę.
- **Opóźnienia w rozgrywce przez `a.later(sekundy, fn)`** (`interaction/Later.ts`), nie `setTimeout`: biegną w czasie gry
  (stoją w pauzie) i znikają przy nowej przygodzie. `setTimeout` tylko w UI niezwiązanym z grą.
- **Scenki**: `beginScene` / `endScene` / `sceneTime` (`interaction/scenes.ts`) włączają pasy kinowe, nastrój i kamerę
  oraz przewijają zegar doby; nie powtarzaj tego ręcznie.
- **Pomocnicy zabaw**: `countDone` (licznik w zapisie + odkrycie w albumie), `nearestGuide` (strzałka do najbliższego
  celu), `Flock.ready(actor)` (smoczek jest w stadzie, wolny i nie leci), `fishInMouth` (ryba w pysku na czas jedzenia).
- **Materiały**: świecące elementy z `tintedGlowMaterial`, miękkie kropki z `softDot` (`render/materials.ts`, współdzielone).
  Hash i szum w shaderach z `hashGlsl` / `noiseGlsl` (`render/glsl.ts`); stałe w nich zmieniają wygląd świata.
  Uniformy pór roku dołączaj przez `SEASON_UNIFORMS` i `SEASON_GLSL` (`world/season.ts`).
  `tests/unit/shaderPatches.test.ts` sprawdza, że każdy łatany `#include <…>` istnieje w aktualnym three.js
  (po aktualizacji three.js ten test pierwszy pokaże zepsutą łatkę).
- **Zapis**: autozapis sam wykrywa zmiany (porównuje tekst zapisu co 4 s); `markDirty()` tylko przyspiesza zapis.
  Ustawienia sprawdza `SaveSystem` względem `DEFAULT_SETTINGS` (jedyne źródło wartości domyślnych): nowe ustawienie
  dopisz tam i do listy dozwolonych wartości. Nowa wersja zapisu: podbij `SAVE_VERSION`, dodaj migrację
  i zaktualizuj `tests/fixtures/done.json` (pilnuje tego test).

## Podmiana modelu smoka

Kontrakt jest w `src/dragon/DragonRig.ts`:
- GLB w `public/models/dragon.glb` (glTF 2.0, Y w górę, przód +Z, skala w metrach, ok. 4 m długości).
- Nazwy klipów animacji i kości mapowane przez `DRAGON_RIG_CONFIG` (np. jeśli nowy model ma klip
  `Fly_Flap` zamiast `fly_flap`, zmienia się tylko mapowanie).
- Brakujące klipy są zastępowane animacją proceduralną; brakujący plik GLB → model zastępczy.
- Rozgrywka nie zależy od geometrii modelu, tylko od kontraktu.

## Wyspy i jaskinie: zasady

- Każda wyspa to `IslandDef` w `world/archipelago.ts` (środek, rozmiar siatki, promień lotu, miejsca lądowania,
  jeziora, klimat). Gameplay pyta zawsze `world.hm` (`Ground`), nigdy pojedynczej wyspy.
- Woda: `waterAt(x, z)` (morze 0 albo jezioro). Do sprawdzania „czy sucho” używaj `floorAt`/`waterAt`, nie `> 0`.
- Do jaskini wlatuje się smokiem (`world/caveApproach.ts`: blisko, nisko, przodem do łuku; `CaveScenes.flyIn`)
  albo wchodzi pieszo w otwór. W środku tylko chodzenie.
- Jaskinie leżą daleko od wysp (x ≈ 5400, y ≈ 300) i są widoczne tylko pod ziemią (`world.setUnderground`).
  Zapis nigdy nie trzyma pozycji z jaskini (zapisuje wyjście z jaskini).
- Nowe narzędzia do zrzutów: `tools/islands.mjs`, `tools/fly-islands.mjs`, `tools/village.mjs`,
  `tools/cave.mjs`, `tools/cave-flow.mjs`, `tools/cave-end.mjs`, `tools/cave-look.mjs`, `tools/festival.mjs`,
  `tools/weather.mjs`, `tools/fps.mjs`, `tools/animals.mjs`, `tools/peek.mjs`, `tools/bell.mjs`, `tools/texts.mjs` (podpowiedź, nowiny i dymek przyjaciela naraz).
- Scenki smoków ze zwierzętami: `interaction/AnimalPlay.ts` (pożycza smoczka ze stada przez `Flock.borrow`
  i zawsze go oddaje). Reakcje na rybę: `dragon/feedReactions.ts`, akcje smoka: `dragon/actions.ts`.
- Przyjaciel mówi przez `interaction/friendTalk.ts` (czysta logika, zawsze w płci przyjaciela).
- Dźwięk miejsc (muzyka wg wyspy, dzwon, wodospad): `interaction/islandAmbience.ts`.
- Drobne efekty (kichnięcie, plusk, serduszka, iskry): `world/Puffs.ts`.

## Nowe przygody (`Extras`)

- Wszystko dodane po wyspach to moduły `Extra` (`interaction/Extras.ts`): `start`, `update`, przycisk ✋ (`context` zwraca `Action`),
  strzałka (`guide`, `farGuide`), podpowiedź (`hint`). Rejestracja i kolejność w `interaction/fun.ts`
  (kolejność = pierwszeństwo przycisku; trwająca gra, `playing`, ma pierwszeństwo podpowiedzi i strzałki).
- Zapis v5: `save.data.fun` (`save/fun.ts`, `migrateFun`), ustawienia `season` i `puzzleTopics`.
- Zapis v6: `save.data.sky` (zegar i dni gry), ustawienia `timeOfDay` (`'auto'` = doba mija sama) i `weather`.
  Przy migracji ze starszych wersji `timeOfDay` zawsze przechodzi na `'auto'`.
- Pora dnia, pogoda, pora roku: `world.env` (`Environment`). Pytaj `world.timeOfDay` (`dawn|day|sunset|night`) i
  `world.env.look` (`rain`, `fog`, `wind`, `cover`), nie zakładaj stałej pory. Scenki przewijają zegar przez
  `world.setTimeOfDay(faza, sekundy)`; zegar i pogoda biegną tylko w swobodnej grze (`WeatherFun` ustawia `running`/`calm`).
  Wspólne uniformy pór roku i wiatru: `SNOW`, `BLOOM`, `AUTUMN`, `WIND` (`world/season.ts`, razem `SEASON_UNIFORMS`).
- Przycisk ✋: „Przybij piątkę” z przyjacielem jest zawsze ostatni (przyjaciel stoi obok, nie może niczego zasłaniać).
- Lot na innym smoku: `interaction/Mounts.ts` + `Family.wear/restore` zamieniają wygląd, rozmiar i miejsce
  lidera z tym smokiem (cały kod lotu działa dalej na jednym aktorze). Styl lotu: `FLIGHT_STYLES`.
- Zima: wspólny uniform `SNOW` (`world/season.ts`) czytają teren, drzewa, trawa i podniebne wyspy; `world/Winter.ts`
  (choinki, lód, śnieg), `interaction/WinterFun.ts` (prezenty, bałwany, szaliki), logika prezentów w `gifts.ts`.
  Choinki i dekoracje stawiaj z dala od miejsc z historii oswajania (`POI.spawn`, `dragonRest`, `basketBeach`).
- Jajo i własny smoczek: `interaction/EggStory.ts`, logika (ogrzewanie, wzrost po dniach) w `egg.ts`, palety `BABY_PALETTES`.
- Podniebne wyspy: `world/SkyIslands.ts` (dodane do gruntu przez `Ground.addPlatform` po zbudowaniu wody),
  pióra i tęcza `interaction/SkyQuest.ts`, `feathers.ts`.
- Zabawy: `HideSeek.ts`, `RingFlight.ts`, `PhotoCamera.ts`, czysta logika w `games.ts`. Zdjęcia to miniatury JPEG ~10 KB
  (`render/snapshot.ts`), najwyżej `MAX_PHOTOS`.
- Smoka można „pożyczyć” ze stada: `Flock.borrow(actor, inFlight)` — z `inFlight` zostaje pożyczony także w locie. Zawsze oddawaj (`giveBack`).
- Mikołaj: `interaction/SantaFlyby.ts` (przelot, dzwoneczki `IslandSounds.sleighBells`, prezent i czapka bohaterki),
  czysta logika toru i harmonogramu w `santa.ts`, model `world/santaSleigh.ts` (własny projekt; renifery bez
  czerwonego nosa ze znanej piosenki). Zapis: `fun.santaSeen`, `fun.santaGift`. Cel w ruchu: `GuideTarget.noBeacon`.
- Zagadki z literami: `interaction/puzzleLetters.ts` (słowa bez dwuznaków na początku).
- Czytanie na głos: `ui/Voice.ts` (`voice.say(tekst, kanał)`, kolejka; `talk` przerywa, nowa `hint` zastępuje starą),
  zamiana tekstu na mowę w `ui/speakable.ts` (czysta: emoji precz, znaki matematyczne słowami, WIELKIE słowa jako słowa).
  Zagadki z obrazkiem zamiast słowa mają `Puzzle.say`. W przeglądarce sterowanej testem (`navigator.webdriver`) głos milczy,
  chyba że test ustawi `window.__voiceTest` i podsłuchuje `speechSynthesis.speak` (`tests/e2e/voice.spec.ts`).
- Morze: `world/SeaLife.ts` (delfiny, wieloryb, świecące ławice), `interaction/SeaFun.ts` (kiedy, łowienie), czysta logika
  w `sea.ts`. Sztuczki: `dragon/tricks.ts` (poza czysta), `DragonActor.startTrick` (przesunięcie od toru lotu w `trickOffset`),
  `interaction/TrickFun.ts`; w locie ✋ = ✨ (`ActionButtons`, `FlightScenes.updateFly`).
- Kąpiel: `interaction/CareFun.ts`. Legowisko, skarby i szafa: `world/Den.ts`, `interaction/DenFun.ts`, dane i logika
  w `treasures.ts`, ubranka `dragon/accessories.ts` (na `DragonActor.crown` albo `neck`), panel `ui/WardrobePanel.ts`.
  Ubranie trzyma się smoka po id (`fun.worn`), nie aktora: przy lotach na innym smoku `syncWorn` przenosi je za wyglądem.
- Gwiazdozbiory: `interaction/StarFun.ts` (tryb `stars`), `starDrawing.ts` (czysta), panel `ui/StarPanel.ts`,
  rysowane przez `render/Constellation.ts` (ten sam co gwiazdozbiór smoka).
- Zapis `fun` doszły: `sea`, `tricks`, `baths`, `treasures`, `den`, `worn`, `stars` (walidacja w `save/fun.ts`; bez zmiany
  `SAVE_VERSION`, bo brakujące pola mają wartości domyślne).
- Narzędzia do zrzutów: `tools/sea.mjs`, `tricks.mjs`, `bath.mjs`, `den.mjs`, `stars.mjs`, `wings.mjs` (OUT=before|after),
  `webkit-ipad.mjs` (silnik Safari z ekranem i dotykiem iPada), `tools/ride.mjs`, `winter.mjs`, `winter-play.mjs`, `egg.mjs`, `sky.mjs`, `games.mjs`, `album.mjs`, `letters.mjs`, `santa.mjs`, `santa-view.mjs`, `santa-track.mjs`, `santa-gift.mjs`, `sky-cycle.mjs` (pory dnia, pogoda, pory roku z tych samych ujęć).

## Przyciski i mysz

- `input/clickGuard.ts`: blokada przeciągania, zdejmowanie fokusu z przycisków po kliknięciu (Spacja to lot/skok),
  samonaprawa kliknięć w ukryty element, dziennik dla `__game.debugClicks()`.
- Przyciski akcji przejmują wskaźnik (`setPointerCapture`) tylko przy dotyku. Chowany przycisk zawsze zwalnia wciśnięcie.
- Panele otwierane z pauzy chowają panel pauzy i przywracają go przy zamknięciu.
- `tests/e2e/buttons.spec.ts` sprawdza, że nic nie zasłania przycisków; biegnie też w Firefoksie (projekt `firefox`).

## Testy

- `tests/unit/` — Vitest: oswajanie, zadanie rodziny, zapis i migracje (v6), doba, pogoda i pory roku, matematyka lotu, archipelag
  i loty między wyspami, zagadki (każda ma poprawną odpowiedź), `IslandQuest`, przejścia w jaskiniach
  (testowane na tej samej siatce co w grze), reakcje smoków na rybę, wypowiedzi przyjaciela, muzyka wg miejsca, łatki shaderów three.js.
- `tests/e2e/` — Playwright: start bez błędów w konsoli, przejście oswajania, lot i lądowanie, całe zadanie rodziny z finałem,
  wyspy (`islands.spec.ts`: lot na dżunglę, wioska i zagadki, jaskinie, święto),
  `companions.spec.ts` (krowa, kury, karmienie, przyjaciel, muzyka i wodospad),
  `winter.spec.ts` (lot na Perełce, zima i prezenty, jajo, podniebne wyspy, zabawy i zdjęcia),
  `sky.spec.ts` (doba, deszcz i tęcza, „Zawsze ładna”, zachód przewija zegar, pory roku),
  `voice.spec.ts` (czytanie na głos), `play.spec.ts` (sztuczka, rybka z morza, skarb, legowisko, szafa, gwiazdozbiór, kąpiel),
  zrzuty w rozdzielczościach iPada. Gra udostępnia `window.__game` (tylko do testów i debugowania).
- Nie twierdź, że coś przetestowano na fizycznym iPadzie, jeśli tak nie było.

## Publikacja i debugowanie

- `window.__game` istnieje tylko w trybie dev albo z `?debug` w adresie (`main.ts`). Testy e2e otwierają `/?debug`,
  skrypty w `tools/` dopisują go przez `withDebug` z `tools/lib.mjs`.
- Wspólny zapis „wszystko ukończone” dla testów i narzędzi: `tests/fixtures/done.json`
  (`startDone`/`startSave` w `tests/e2e/helpers.ts`, `startDone` w `tools/lib.mjs`).
- Imiona z ustawień i importu zapisu przechodzą przez `cleanName` (`core/text.ts`); tekst wstawiany
  do `innerHTML` z danych gracza zawsze przez `esc`.
- Klucz zapisu: `gwiezdne-skrzydla/save`. Zapisy spod starych kluczy `skrzydla-…/save` są wczytywane raz
  (najnowszy) i zostają jako kopia.
- CI (`.github/workflows/ci.yml`): typecheck, testy jednostkowe, build. Playwright wymaga GPU i biegnie lokalnie.
- Wdrożenie: `.github/workflows/pages.yml` publikuje każdy push do `main` (po typecheck, testach i buildzie) na
  <https://mateuszkwiatkowski.github.io/gwiezdne-skrzydla/>. Strona leży pod podścieżką: wszystkie ścieżki w buildzie
  muszą być względne (`base: './'`, `models/…`, `./sw.js`), nigdy od `/`. Zmiana na `main` trafia do dzieci od razu.

---

## Wymagania

Streszczenie pierwotnego zamówienia (od rodzica, dla dziecka):

- **Priorytety, po kolei:** piękny, ekspresyjny model smoka; przyjemne, intuicyjne latanie; malowniczy,
  spójny świat; responsywne sterowanie na iPadzie; prosta, wzruszająca interakcja ze smokiem; płynność;
  dodatkowa eksploracja. Jakość ponad liczbę funkcji. Najważniejsza chwila: smok patrzy dziecku w oczy,
  przechyla głowę, pozwala się pogłaskać, a potem zabiera je na pierwszy lot nad morzem.
- **Dla dziecka:** cały interfejs po polsku, mało tekstu, duże przyciski, zero przemocy, straszenia, śmierci,
  kar, limitów czasu i punktów życia. Żadnych reklam, płatności, kont, rankingów, czatu, multiplayera,
  telemetrii ani linków na zewnątrz. Po instalacji działa offline.
- **Technologia:** Three.js (WebGLRenderer), TypeScript, Vite, Blender → glTF/GLB, HTML/CSS, Web Audio,
  Service Worker + manifest (PWA), lokalny zapis. Bez CDN w runtime. Platformy: iPad Pro M1 (Safari, dotyk,
  poziomo), Mac M1 Pro (Safari, Chrome), Linux/Windows z WebGL 2. Osobne profile jakości dla tabletów i komputerów.
- **Smok:** gładka, organiczna sylwetka, duża głowa, wielkie ekspresyjne oczy, cztery łapy, długi ogon,
  duże błoniaste skrzydła, materiały naturalnie reagujące na światło. Animacje: oddech, mruganie, ruchy głowy,
  rozglądanie, przechylanie głowy, radość, siadanie, odpoczynek, reakcja na głaskanie, jedzenie ryby,
  składanie skrzydeł, start, szybowanie, machanie, przechyły w skrętach, lądowanie. Rozgrywka nie zależy
  od modelu (podmiana GLB bez zmian w kodzie gry). Model zastępczy nie udaje jakości filmowej.
- **Świat:** jedna nieduża, ręcznie zaprojektowana wyspa: Plaża Przyjaźni (start), Zielona Dolina, Smocze Klify
  (start do lotu), Błękitna Laguna (wodospad, jaskinia, łuk), Ukryta Polana (świecące rośliny). Słońce, miękkie
  cienie, mgła, niebo i chmury, roślinność i woda w ruchu, cząsteczki. Instancing, LOD, mało draw calls.
- **Oswajanie:** krótka, ciepła historia we własnym tempie: podejście („Podejdź powoli”), wyciągnięcie ręki
  i głaskanie, karmienie rybą (bez limitu), „Lećmy razem!” i start z kamerą przechodzącą w widok lotu.
  Po oswojeniu smok zostaje przyjacielem na stałe.
- **Lot:** arcade, przewidywalny i wybaczający: płynne przyspieszanie, łagodne skręty z przechyłem, machanie
  przy wznoszeniu, szybowanie, poczucie pędu, zawracanie, automatyczne unikanie ziemi, bezpieczne lądowanie.
  Kamera za smokiem z bezwładnością, szerszym FOV przy przyspieszaniu, kolizjami i bez gwałtownych obrotów.
  Uproszczony tryb lotu dla dziecka (utrzymanie wysokości, pomoc przy lądowaniu).
- **Sterowanie:** iPad: lewy joystick, prawa strona obraca kamerę, duże przyciski góra/dół, interakcja,
  start/lądowanie, opcjonalnie szybciej; multitouch, safe areas, poziomo. Komputer: WASD, mysz, Spacja,
  Shift, E, Esc. Instrukcja sterowania w grze.
- **Po oswojeniu:** spacer, przywoływanie smoka, głaskanie, karmienie, lot bez limitu, lądowanie, odkrywanie
  miejsc; nieobowiązkowe aktywności (wodospad, łuk skalny, zachód słońca z klifu). Start od razu w swobodnym locie.
- **UI:** menu „Nowa przygoda”, „Kontynuuj”, „Swobodne latanie” (po oswojeniu), „Ustawienia” (głośność muzyki
  i efektów, jakość grafiki, czułość, uproszczony lot, wskazówki). Pauza, kontrast, brak pośpiechu przy czytaniu.
- **Dźwięk:** własny, ciepły, spokojny; nastroje eksploracji, spotkania i lotu; wiatr, fale, ptaki, kroki,
  skrzydła, pomruki, jedzenie, głaskanie. Pełne wyciszenie. Audio startuje po pierwszym dotyku (Safari).
- **Wydajność:** iPad Pro M1 ≥ 30 FPS (lepiej 60), Mac 60 FPS; automatyczna rozdzielczość, ograniczony
  postprocessing na mobilnych, obsługa zmiany rozmiaru, usypiania karty i utraty kontekstu WebGL.
- **Zapis:** automatyczny, lokalny: oswojenie, latanie, odkrycia, ostatnia bezpieczna pozycja, ustawienia.
  Czytelne komunikaty przy braku plików, WebGL 2 lub miejsca.
- **Dokumentacja:** README po polsku dla osoby nietechnicznej (instalacja, uruchomienie, iPad w sieci, build,
  HTTPS i ekran początkowy, offline, kopia zapisu, podmiana modelu smoka).
- **Uczciwość:** nie ukrywać niespełnionych kryteriów; nie twierdzić, że coś przetestowano na fizycznym
  iPadzie, jeśli tak nie było.

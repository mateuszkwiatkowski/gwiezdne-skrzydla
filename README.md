# Gwiezdne Skrzydła 🐉

*English: [README.en.md](README.en.md) · [play in English](https://mateuszkwiatkowski.github.io/gwiezdne-skrzydla/?lang=en)*

Spokojna gra 3D dla dzieci (powstała z myślą o siedmiolatce). Na wyspie mieszka nieśmiały, gwiezdny
smok **Węgielek**. Dziewczynka podchodzi do niego powoli, wyciąga rękę, głaszcze go, karmi rybką,
a potem razem lecą nad morzem.

**Zagraj w przeglądarce: <https://mateuszkwiatkowski.github.io/gwiezdne-skrzydla/>**
(Safari, Chrome, Firefox; na iPadzie można ją dodać do ekranu początkowego i grać bez internetu, punkt 5).

Gra działa w przeglądarce i jako aplikacja na iPadzie, także bez internetu.
Kod jest na licencji MIT, model smoka i ikony na CC0 (szczegóły w pliku [LICENSE](LICENSE)).

W grze nie ma reklam, zakupów, kont, internetu, punktów, przegrywania ani niczego strasznego.
Postęp zapisuje się sam, na urządzeniu.

> **Wszystkie postacie są oryginalne.** Węgielek jest czarno-granatowy, ma duże bursztynowe oczy,
> zakręcone różki, świecące gwiazdki na skrzydłach i płetwę ogonową w kształcie księżyca.
> Biała smoczyca **Perełka** jest perłowo-biała, z liliowymi skrzydłami, złotymi różkami i fiołkowymi oczami.
> Imiona smoków można zmienić w **Ustawieniach**. Można tam też wpisać **imię gracza**:
> wtedy postacie w grze czasem zwracają się do dziecka po imieniu (domyślnie gra nie używa imienia).

---

## Spis treści

1. [Co zainstalować na MacBooku](#1-co-zainstalować-na-macbooku)
2. [Uruchomienie gry na Macu](#2-uruchomienie-gry-na-macu)
3. [Gra na iPadzie w tej samej sieci Wi-Fi (szybki podgląd)](#3-gra-na-ipadzie-w-tej-samej-sieci-wi-fi-szybki-podgląd)
4. [Wersja produkcyjna](#4-wersja-produkcyjna)
5. [Instalacja na iPadzie jako aplikacja](#5-instalacja-na-ipadzie-jako-aplikacja)
6. [Sprawdzenie, czy gra działa bez internetu](#6-sprawdzenie-czy-gra-działa-bez-internetu)
7. [Zapis gry: kopia i przywracanie](#7-zapis-gry-kopia-i-przywracanie)
8. [Wymiana modelu smoka na lepszy](#8-wymiana-modelu-smoka-na-lepszy)
9. [Sterowanie](#9-sterowanie)
10. [Co jest w grze](#10-co-jest-w-grze)
11. [Testy](#11-testy)
12. [Gdy coś nie działa](#12-gdy-coś-nie-działa)

---

## 1. Co zainstalować na MacBooku

Potrzebny jest tylko **Node.js** (program, który buduje i uruchamia grę).

1. Otwórz **Terminal** (Cmd + Spacja, wpisz „Terminal”, Enter).
2. Sprawdź, czy Node.js już jest:

   ```sh
   node -v
   ```

   Jeśli zobaczysz numer wersji (np. `v22.…` lub wyższy), przejdź do punktu 2.

3. Jeśli nie ma, zainstaluj go jednym z dwóch sposobów:
   - ze strony <https://nodejs.org> (przycisk „LTS”, zwykły instalator .pkg), **albo**
   - jeśli masz Homebrew:

     ```sh
     brew install node
     ```

Blender **nie jest potrzebny** do grania. Przyda się tylko, jeśli zechcesz przebudować model
smoka (patrz punkt 8).

## 2. Uruchomienie gry na Macu

Pobierz grę z GitHuba (zielony przycisk **Code → Download ZIP**, potem rozpakuj) albo, jeśli masz Git:

```sh
git clone https://github.com/mateuszkwiatkowski/gwiezdne-skrzydla.git
```

W Terminalu przejdź do folderu z grą: wpisz `cd ` (ze spacją), przeciągnij folder z Findera
do okna Terminala i naciśnij Enter.

Za pierwszym razem pobierz potrzebne pliki (zajmuje to około minuty):

```sh
npm install
```

Uruchom grę:

```sh
npm run dev
```

Otwórz w Safari lub Chrome: <http://localhost:5173>

Aby zatrzymać grę, w Terminalu naciśnij **Ctrl + C**.

## 3. Gra na iPadzie w tej samej sieci Wi-Fi (szybki podgląd)

To najszybszy sposób, żeby zobaczyć grę na iPadzie. Wymaga włączonego Maca.

1. Na Macu uruchom `npm run dev` (jak w punkcie 2).
2. W Terminalu pojawi się kilka adresów, np.:

   ```
   ➜  Network: http://192.168.0.123:5173/
   ```

3. Na iPadzie (w tej samej sieci Wi-Fi) otwórz Safari i wpisz ten adres.

W tym trybie gra działa, ale **nie zainstaluje się jako aplikacja i nie zadziała bez internetu**,
bo Safari pozwala na to tylko na stronach z HTTPS. Do tego służy punkt 5.

Jeśli macOS zapyta, czy pozwolić programowi „node” na połączenia przychodzące, kliknij **Zezwól**.

## 4. Wersja produkcyjna

Wersja produkcyjna jest mniejsza i szybsza, i to ona działa offline.

```sh
npm run build
```

Gotowa gra trafia do folderu `dist/`. Podgląd na Macu:

```sh
npm run preview
```

i otwórz <http://localhost:4173>.

## 5. Instalacja na iPadzie jako aplikacja

### Najprościej: z internetu

Gra jest opublikowana na GitHub Pages, z HTTPS. Nie trzeba Maca ani niczego instalować.

1. Na iPadzie otwórz **Safari** i wejdź na <https://mateuszkwiatkowski.github.io/gwiezdne-skrzydla/>.
2. Poczekaj, aż gra się wczyta i pokaże menu. Wtedy wszystkie pliki są już zapisane na iPadzie.
3. Stuknij przycisk **Udostępnij** (kwadrat ze strzałką) → **Do ekranu początkowego** → **Dodaj**.
4. Uruchom grę z nowej ikony **jeden raz, póki jest internet**. Od tej chwili działa także bez internetu.

**Aktualizacje:** każda zmiana wypchnięta do gałęzi `main`, która przejdzie testy, sama trafia na stronę
(GitHub Actions, plik `.github/workflows/pages.yml`). Na iPadzie nowa wersja pobierze się przy najbliższym
uruchomieniu z internetem; zamknij grę i otwórz ją jeszcze raz. **Zapis gry zostaje.**

**Zapis jest osobny dla każdego adresu.** Postępy z wersji lokalnej (`localhost`, Tailscale) nie przejdą
same na wersję z internetu. Przenieś je kopią: w starej wersji **Ustawienia → Dla rodzica → Zapisz kopię
postępów**, w nowej **Wczytaj kopię postępów** (punkt 7).

Strona nie zbiera żadnych danych: gra nie ma statystyk, ciasteczek ani połączeń z innymi serwerami.

### Własna wersja przez Tailscale (np. do sprawdzenia zmian przed publikacją)

Masz już Tailscale na Macu. Tailscale tworzy prywatną sieć między Twoimi urządzeniami i daje
prawdziwy certyfikat HTTPS. Gra nie trafia do publicznego internetu, widzą ją tylko Twoje
urządzenia.

#### Jednorazowe przygotowanie

1. **Na iPadzie** zainstaluj aplikację **Tailscale** z App Store i zaloguj się na **to samo konto**
   co na Macu.
2. **W panelu Tailscale** (w przeglądarce na Macu: <https://login.tailscale.com/admin/dns>) włącz:
   - **MagicDNS**,
   - **HTTPS Certificates** (przycisk „Enable HTTPS”).

#### Udostępnienie gry

1. Na Macu, w Terminalu, w folderze gry:

   ```sh
   npm run ipad
   ```

   To zbuduje grę i uruchomi ją na porcie 4173. Zostaw to okno otwarte.

2. Otwórz **drugie** okno Terminala (Cmd + N) i wpisz (ścieżka dla macOS; na Linuksie wystarczy `tailscale serve --bg 4173`):

   ```sh
   /Applications/Tailscale.app/Contents/MacOS/Tailscale serve --bg 4173
   ```

   Pojawi się adres w rodzaju `https://twoj-mac.nazwa-sieci.ts.net/`. Ten adres jest Twój,
   widoczny tylko w Twojej sieci Tailscale.

#### Instalacja na iPadzie

1. Na iPadzie upewnij się, że Tailscale jest **połączony** (przełącznik w aplikacji Tailscale).
2. Otwórz **Safari** i wpisz adres `https://….ts.net/` z poprzedniego kroku.
3. Poczekaj, aż gra się wczyta i pokaże menu. Wtedy wszystkie pliki są już zapisane na iPadzie.
4. Stuknij przycisk **Udostępnij** (kwadrat ze strzałką) → **Do ekranu początkowego** → **Dodaj**.
5. Na ekranie iPada pojawi się ikona **Gwiezdne Skrzydła** (granatowe niebo i dwoje bursztynowych oczu).
6. Uruchom grę z tej ikony **jeden raz, póki jest połączenie**. Od tej chwili działa bez internetu
   i bez Maca.

#### Wyłączenie udostępniania

Gdy gra jest już na iPadzie, możesz zamknąć oba okna Terminala i wyłączyć udostępnianie:

```sh
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve reset
```

#### Aktualizacja gry w przyszłości

Powtórz „Udostępnienie gry”, a potem na iPadzie otwórz grę z ikony (z włączonym Tailscale),
zamknij ją i otwórz jeszcze raz. Nowa wersja pobierze się sama, **zapis gry zostaje**.

## 6. Sprawdzenie, czy gra działa bez internetu

1. Na iPadzie włącz **tryb samolotowy** (Centrum sterowania).
2. Uruchom grę z ikony na ekranie początkowym.
3. Gra powinna się wczytać normalnie. Jeśli tak, wszystko jest gotowe.

## 7. Zapis gry: kopia i przywracanie

Gra zapisuje się **sama** co kilka sekund: oswojenie smoka, odblokowane latanie, odkryte miejsca,
ostatnie miejsce na wyspie i ustawienia. Nic nie trzeba klikać.

Uwagi o iPadzie:

- Gra z ikony na ekranie początkowym ma **własny** zapis, osobny od Safari.
- Usunięcie ikony z ekranu początkowego usuwa też zapis.

**Kopia zapasowa:** w grze otwórz **Ustawienia → Dla rodzica → Zapisz kopię postępów**.
Pobierze się mały plik `.json` (na iPadzie trafi do aplikacji **Pliki**, folder „Pobrane”).

**Przywracanie:** **Ustawienia → Dla rodzica → Wczytaj kopię postępów** i wybierz ten plik.
Kopię można też przenieść z Maca na iPada (np. przez AirDrop do Plików).

## 8. Wymiana modelu smoka na lepszy

Gra jest zbudowana tak, żeby można było podmienić smoka bez zmieniania rozgrywki.

Obecny model powstaje automatycznie ze skryptu `tools/blender/build_dragon.py`
(Blender, tryb bez okna). Aby go przebudować (np. po zmianach w skrypcie):

```sh
npm run model
```

Aby użyć **innego** modelu (np. wyrzeźbionego przez grafika):

1. Model musi być w formacie **glTF 2.0 binarny (`.glb`)**, z kośćmi (szkieletem),
   ustawiony przodem w kierunku osi +Z (w Blenderze: przodem do −Y), w metrach, około 4,5 m długości.
2. Zapisz go jako `public/models/dragon.glb` (zastępując obecny plik).
3. Otwórz `src/dragon/DragonRig.ts` i wpisz nazwy kości nowego modelu w sekcji `bones`
   (np. jeśli głowa nazywa się `Head`, wpisz `head: 'Head'`). Wymagane są tylko:
   `root`, `hips`, `chest`, `neck1`, `head`. Brakujące kości (np. powieki, uszy) są po prostu pomijane.
4. Nazwy materiałów (`Body`, `Membrane`, `Eye` itd.) w tym samym pliku decydują, które części
   dostaną specjalne efekty (świecące gwiazdki na skrzydłach, oczy z tęczówką).
5. Zbuduj grę od nowa (`npm run build`) i sprawdź.

Jeśli plik `.glb` się nie wczyta, gra pokaże prosty model zastępczy i wyświetli komunikat,
więc nadal da się grać.

Korzystaj tylko z modeli, do których masz prawa (własnych albo z odpowiednią licencją).

## 9. Sterowanie

| Co | Na iPadzie | Na komputerze |
|----|-----------|---------------|
| Chodzenie i sterowanie lotem | lewy kciuk (joystick pojawia się pod palcem) | W A S D lub strzałki |
| Rozglądanie się | przesuwanie palcem po prawej stronie | przeciąganie myszką |
| Pogłaszcz / weź rybkę / daj rybkę | duży przycisk ✋ | E |
| Lećmy! / Wyląduj | przycisk 🐉 / 🛬 | F |
| W górę / w dół (w locie) | ⬆️ ⬇️ | Spacja / C |
| Szybciej (w locie) | 💨 | Shift |
| Sztuczka w powietrzu | ✨ (duży przycisk w locie) | E |
| Zawołaj smoka | 📣 | Q |
| Pauza | ⏸ w lewym górnym rogu | Esc |

Domyślnie włączone jest **Łatwe latanie**: smok sam pilnuje wysokości, nie da się uderzyć w ziemię,
a po naciśnięciu 🛬 sam znajduje miejsce i ląduje. Gdy odlecisz za daleko w morze,
smok łagodnie zawraca na wyspę.

## 10. Co jest w grze

- **Pierwsze spotkanie:** smok odpoczywa na plaży. Gdy dziewczynka podchodzi, smok ją obserwuje,
  przechyla głowę, a gdy biegnie, lekko się płoszy (bez żadnej kary, gra wtedy sama ją zwalnia). Potem: wyciągnięcie ręki (scena z bliska), głaskanie (mruczenie, zamknięte oczy),
  szukanie rybki w koszyku (wskazują ją złote iskierki), karmienie, radość smoka, pierwszy lot.
- **Wyspa:** Plaża Przyjaźni, Zielona Dolina ze strumieniem, Smocze Klify, Błękitna Laguna
  z wodospadem, jaskinią z kryształami i skalnym łukiem, Ukryta Polana ze świecącymi grzybkami
  i świetlikami. W oddali inne wyspy.
- **Cel po oswojeniu: „Rodzina Węgielka”.** Węgielek tęskni za rodziną. Na wyspie ukrywa się
  5 smoczków, każdy w innej krainie i każdy potrzebuje czegoś prostego:
  - **Kropka** chowa się pod łódką na plaży → pogłaskać;
  - **Pestka** w Zielonej Dolinie jest głodna → przynieść rybkę z koszyka obok;
  - **Kropelka** siedzi za wodospadem w Lagunie → wystarczy podejść albo przelecieć obok;
  - **Wicherek** na Smoczych Klifach boi się latać → dodać mu odwagi i polecieć razem na Węgielku;
  - **Śpioszek** śpi na Ukrytej Polanie → obudzić (✋ albo 📣).

  Znalezione smoczki chodzą i latają za Węgielkiem. **Perełka**, biała smoczyca, krąży wysoko nad
  wyspą; można ją spotkać w locie. Gdy cała piątka jest razem, zapada noc i Perełka przylatuje
  do domu. Kolejność jest dowolna, nic nie jest na czas.
- **Dokąd teraz?** Złoty słup światła i strzałka w prawym górnym rogu pokazują następnego smoczka
  (stuknięcie w strzałkę przypomina podpowiedź).
- **Gwiezdne okruchy:** 30 złotych gwiazdek w powietrzu, wzdłuż najładniejszych tras (plaża,
  strumień, łuk skalny, wodospad, klify, wysoko nad wyspą). Lot przez gwiazdkę ją zbiera.
  Wszystkie razem rozpalają na niebie gwiazdozbiór smoka (najlepiej widać go nocą).
- **Album 📖** (przycisk obok pauzy): portrety smoczków (nieznalezione mają znak zapytania),
  licznik okruchów i odkryte miejsca. Bez punktów i rankingów.
- **Odkrycia (nieobowiązkowe):** 9 miejsc i chwil, m.in. przelot przez skalny łuk i zachód słońca
  oglądany z klifu (podejdź do kopczyka z kamieni na klifie i stuknij 🌅). Lista w albumie 📖.
- **Pora dnia:** doba mija sama (patrz niżej); w nocy świecą gwiazdki na skrzydłach smoka i polana.
- **Muzyka i dźwięki:** wszystkie tworzone na bieżąco przez grę (własne, bez nagrań z filmów).
  Osobne nastroje: menu, spotkanie, spacer, lot, wioska, jaskinie, dżungla (marimba i bębenki),
  góry (flet). Muzyka sama zmienia się na każdej wyspie.

### Wyspy za morzem

Od pierwszego lotu można polecieć na dwie nowe wyspy (z głównej wyspy to ok. 20–40 sekund lotu).
Smok zawraca łagodnie do najbliższej wyspy, gdy odlecisz za daleko w morze.

- **Szmaragdowa Dżungla** (na południowym wschodzie): las deszczowy z olbrzymimi drzewami, palmami
  i paprociami, papugami, rzeką i szczytem. Co jakiś czas pada ciepły deszczyk, po nim pojawia się tęcza.
  Po drugiej stronie wyspy, w zatoce otoczonej skałami, jest **ukryta wioska**: domki na palach,
  pomost, łódki, sieci, latarnia morska, świnki w zagrodzie, kury z kogutem, kaczki i mieszkańcy.
  Z daleka jej nie widać; trzeba ją wypatrzyć z góry albo dojść do niej.
- **Rybak Bartek** przy pomoście daje **zagadki** w zamian za ryby dla smoków. Zagadki są na poziomie
  pierwszej klasy z miejscem na pogłówkowanie: dodawanie i odejmowanie do 20, brakująca liczba,
  porównywanie (&lt; &gt; =), ciągi liczb, monety, „po tyle samo” (wstęp do mnożenia), pełne dziesiątki do 100
  i krótkie zadania z treścią. **Trudność dopasowuje się sama** (dwie dobre odpowiedzi z rzędu: trochę
  trudniej, pomyłka: trochę łatwiej). Pomyłka niczego nie zabiera: przycisk szarzeje, rybak podpowiada
  i pokazuje rybki do policzenia. Punkt startu można zmienić w **Ustawienia → Zagadki rybaka**.
- **Ryby z koszyka** (licznik 🐟 u góry) można dać każdemu smokowi (✋ „Daj rybkę” obok smoka).
  Gdy każdy z 8 smoków dostanie rybkę, w albumie pojawia się **Smocza uczta**. Darmowe kosze z ryby
  zostały tylko dwa i tylko na czas, gdy są potrzebne w historii (oswajanie Węgielka i głodna Pestka).
- **Wysokie Góry** (na północnym zachodzie): ośnieżone szczyty, przełęcz do przelotu, alpejska łąka
  z krowami z dzwonkami (smoki ich nie jedzą, tylko się przyglądają; krowę można pogłaskać),
  świstaki chowające się do norek, orły, lodowe jezioro z wodospadem z topniejącego śniegu
  i nocą zorza polarna.
- **Smoki i zwierzęta:** Węgielek czasem podchodzi do krowy, obwąchuje ją, a potem albo kicha
  (śmieszne „psik!” z obłoczkiem), albo dostaje liźnięcie po nosie. Smoczki bawią się ze świstakami
  w chowanego, a Pestka goni kury w kółko (nigdy żadnej nie łapie). Kogut w wiosce pieje, a dzwon
  na pomoście bije co jakiś czas (i przy odkryciu wioski oraz na święcie).
- **Każdy smok inaczej je rybkę:** Węgielek podrzuca ją i łapie w locie, Kropka mruczy, Pestka chce
  jeszcze, Kropelka chlapie, Wicherek trzepocze skrzydełkami, Śpioszek ziewa, Perełka się kłania,
  a Bursztyn połyka ją jednym kłapnięciem.
- **Kryształowe Jaskinie:** wejście (duży skalny łuk nad lodowym jeziorem) jest u stóp najwyższej góry.
  Można do niego **wlecieć smokiem**: wystarczy lecieć nisko mniej więcej w stronę łuku (smok sam
  wleci do środka), albo stuknąć 💎 „Do jaskini” w pobliżu. Pieszo wystarczy wejść w ciemny otwór.
  W środku chodzi się pieszo. Gwiazdki smoka świecą w ciemności
  jak lampion. Trzeba obudzić 4 śpiące kryształy (każdy gra nutę i otwiera dalszą drogę), przejść
  kamiennym mostem nad podziemnym jeziorem ze świecącymi rybkami i znaleźć **przyjaciela**
  (wnuczkę albo wnuka rybaka) z jego smokiem **Bursztynem**. Płeć i imię przyjaciela losują się
  przy każdej nowej przygodzie (imię można zmienić w ustawieniach). Potem wszyscy razem wylatują
  przez otwór w sklepieniu z **Kryształem Światła**. Wyjść z jaskini można w każdej chwili (☀️ przy wejściu).
- Przyjaciel chodzi obok (🙌 „Przybij piątkę”), lata obok na Bursztynie i co jakiś czas mówi
  coś w dymku: podpowiedź, co dalej, albo coś o miejscu i zwierzętach (gdy podpowiedzi są wyłączone
  w ustawieniach, milczy).
- **Święto latarni:** gdy dziewczynka przyniesie Kryształ Światła do wioski, zapada noc, latarnia znowu
  świeci, mieszkańcy tańczą przy ognisku pod sznurami kolorowych lampionów, z ogniska lecą iskry,
  a rybak cieszy się z powrotu wnuczki lub wnuka. Na koniec nad zatokę wzlatują papierowe lampiony.
  Kolejność jest dowolna: do jaskiń można pójść, zanim znajdzie się wioskę.
- Strzałka „dokąd teraz?” po zebraniu rodziny smoczków prowadzi do kolejnych zadań na nowych wyspach,
  a album ma stronę **Wyspy za morzem**.
- Deszcz, tęcza, śnieg w górach i zorza wyłączają się w ustawieniu grafiki **Niska**.

### Nowe przygody (grudzień 2026)

- **Lot na innych smokach:** przy Perełce przycisk lotu ma 🤍, przy Bursztynie 🧡. Perełka szybuje
  wolniej i łagodniej, Bursztyn jest szybszy i zwinniejszy. Po wylądowaniu wszystko wraca do Węgielka.
- **Zima i Mikołajki:** w Ustawieniach jest **Pora roku** (patrz niżej). „Auto” włącza zimę
  od grudnia do lutego: śnieg na ziemi i drzewach, padający śnieg, zamarznięte jezioro w górach,
  choinki z lampkami na plaży i w wiosce, a smoki noszą szaliki. Po wyspach leży **8 prezentów
  „Od Mikołaja”**, po jednym dla każdego smoka (strzałka prowadzi). Dziewczynka bierze prezent ✋ i daje go
  właściwemu smokowi, który rozpakowuje go po swojemu. Mikołaja w grze nie ma, są tylko jego prezenty.
  Na plaży i na górskiej łące można ✋ **ulepić bałwana**; smoki pomagają i tańczą dookoła.
- **Smocze jajo:** gdy cała rodzina smoka jest razem, na górskiej łące pojawia się gniazdo z jajem.
  Trzeba je zanieść do ogniska w wiosce i zostać przy nim (można je przytulać), a jajo się wykluje.
  Potem wybiera się kolory (6 zestawów) i imię. **Smoczek rośnie z każdym nowym dniem gry**, od drugiego
  dnia lata ze stadem i można go karmić rybkami od rybaka.
- **Podniebne Wyspy:** wysoko nad morzem za plażą unosi się 5 wysp (można na nich lądować),
  z wodospadami spadającymi w chmury i chmurowymi smokami. Trzeba znaleźć **7 tęczowych piór**
  (przelecieć przez nie albo podejść); na koniec nad archipelagiem zapala się tęcza.
- **Zabawy:** ✋ **Chowany!** przy tabliczce 🙈 w Zielonej Dolinie (smoczki chowają się w nowych miejscach, napis
  „cieplej / zimniej” pomaga), ✋ **Lot przez obręcze** obok Wicherka (bez stopera) i aparat **📷**
  (prawy górny róg): zdjęcia zwierząt, smoków i przyjaciół trafiają do albumu.
- **Mikołaj na niebie (niespodzianka):** zimą, o zachodzie słońca i w nocy, mniej więcej raz na
  kilka minut słychać dzwoneczki i nad wyspą przelatują sanie Mikołaja z czterema reniferami,
  zostawiając ogon gwiezdnego pyłu. Strzałka pokazuje 🎅, smoczki podskakują z radości, a sanie można
  sfotografować 📷. Od Wigilii do Trzech Króli Mikołaj lata częściej, a po pierwszym przelocie zostawia
  pod choinką na plaży **prezent dla dziewczynki**: ciepłą czapkę z pomponem, którą potem nosi. Żeby zobaczyć
  przelot wcześniej: Ustawienia → Pora dnia → Noc (przy Pora roku: Auto albo Zima). Przy porze dnia
  „Sama” Mikołaj przylatuje o zachodzie i w nocy.
- **Zagadki rybaka o literach:** pierwsza i ostatnia litera słowa, brakująca sylaba, liczenie liter.
  W Ustawieniach **Zagadki o…**: liczbach, literach albo jednym i drugim (domyślnie).
- Album ma stronę **Nowe przygody** (smoczek, prezenty, bałwany, pióra, zabawy, zdjęcia).
- Zapis przeszedł na wersję 6; stare postępy zostają (gra sama je przenosi, także zapis sprzed zmiany
  tytułu gry).

### Pory dnia, pogoda i pory roku

- **Doba mija sama** (ok. 20 minut gry): świt z różowym niebem i poranną mgiełką, długi dzień
  ze słońcem wędrującym po niebie, zachód i krótka noc (ok. 4 minuty) z księżycem i gwiazdami.
  Kogut pieje o świcie. Zegar stoi w trakcie scenek; zachód na klifie, finał i święto latarni
  przewijają go na właściwą porę. „Kontynuuj” wraca do tej samej pory dnia.
- **Zmienna pogoda:** pogodnie, trochę chmur, pochmurno, deszcz (zimą śnieg) i poranna mgła, zmieniają
  się co kilka minut. W dżungli i jesienią pada częściej, nad morzem i latem rzadziej. Bez burz
  i piorunów. Po deszczu wychodzi tęcza, a smoki otrzepują się z kropli (Kropelka skacze w deszczu).
  Wiatr mocniej kołysze trawą i drzewami. Na początku przygody zawsze jest kilka minut ładnej pogody.
- **Cztery pory roku:** wiosną drzewa kwitną na różowo i biało, jest więcej kwiatków i lecą płatki;
  jesienią liście są złote i czerwone, trawa żółknie i spadają liście; zimą śnieg (jak wcześniej).
- **Ustawienia:** **Pora dnia** (🔄 Sama / Dzień / Zachód / Noc), **Pogoda** (🌦️ Zmienna /
  ☀️ Zawsze ładna), **Pora roku** (Auto = według kalendarza / 🔄 Po kolei = co dzień gry inna /
  Wiosna / Lato / Jesień / Zima).
- **Grafika:** delikatna poświata wokół lampionów, kryształów i gwiazdek smoka, cieplejsze kolory,
  cienie sięgające daleko w locie, zacienione doliny i warstwy skał na klifach. W ustawieniu **Niska**
  obróbka obrazu jest wyłączona (gdyby gra się cięła, to pierwsza rzecz do zmiany).

### Wersja angielska

- Gra mówi po polsku albo po angielsku (**Star Wings**). Za pierwszym razem wybiera język przeglądarki
  (polska przeglądarka: polski, każda inna: angielski). Zmienia się go przyciskiem z flagą w menu albo w
  **Ustawienia → 🌍 Język**; strona się przeładowuje, zapis zostaje. Adres z `?lang=en` albo `?lang=pl` też wybiera język.
- Domyślne imiona smoków idą za językiem (Węgielek / Cinder, Perełka / Pearl, Bursztyn / Amber, smoczki: Dot,
  Pip, Droplet, Breezy, Sleepy). Imię wpisane przez rodzica zostaje bez zmian.
- Po angielsku są też zagadki z literami (własna lista słów), historyjki, monety w pensach i czytanie na głos
  angielskim głosem urządzenia.

### Jeszcze więcej zabawy (grudzień 2026)

- **Czytanie na głos:** gra czyta podpowiedzi, nowiny, słowa przyjaciela, rozmowy i zagadki rybaka
  wbudowanym polskim głosem urządzenia (działa bez internetu, nic nie wychodzi z urządzenia).
  Stuknięcie w podpowiedź u góry czyta ją jeszcze raz, w rozmowie jest przycisk 🔊. W zagadkach głos
  czyta pytanie słowami („7 plus 5 równa się ile?”), ale nigdy nie podpowiada wyniku. Wyłącza się w
  **Ustawienia → Czytaj na głos**; ustawienie się nie pokazuje, gdy przeglądarka nie ma polskiego głosu.
  Na iPadzie głos rusza po pierwszym stuknięciu w grę (wymóg Safari).
- **Morze żyje:** w locie między wyspami obok smoka wyskakują z wody **delfiny**, czasem wynurza się
  **wieloryb** z fontanną, a nocą morze świeci **ławicami małych rybek**. Lecąc **nisko nad wodą**
  smok sam łapie rybkę: pierwsze trafiają do koszyka dla smoczków (do 3), następne zjada od razu.
  Delfina i wieloryba można sfotografować 📷.
- **Sztuczki w locie:** w powietrzu duży przycisk zmienia się w **✨ Sztuczka**: smok robi beczkę,
  a co trzeci raz pętlę, zostawiając gwiezdny pył; smoczki lecące obok powtarzają po kolei.
  Trzeba być trochę wyżej nad ziemią (gra łagodnie o tym przypomni).
- **Kąpiel w lagunie:** przy Węgielku nad Błękitną Laguną ✋ **Wykąp smoka**: kilka razy gąbka
  z bańkami, smok się otrzepuje i chlapie, potem szczotka, aż łuski lśnią.
- **Smocze legowisko:** na łące nad plażą (po drodze do doliny) jest gniazdo smoków. Po wyspach ukryto
  **12 skarbów** w małych skrzyneczkach (strzałka prowadzi ✨): połowa to ozdoby do legowiska (muszla,
  kryształy, lampion, poduszka, kwiaty, gwiezdna lampka), które kładzie się na kamykach wokół gniazda,
  a połowa trafia do **Smoczej szafy** (skrzynia przy skałach): wianek, kokarda, słomkowy kapelusz,
  gwiezdna spinka, naszyjnik z muszelek, kwiatek. Każdy smok (i własny smoczek) może coś nosić.
- **Gwiazdozbiory:** w gnieździe ✋ **Patrz w gwiazdy**: zapada noc, a dziecko łączy palcem jasne
  gwiazdy we własny gwiazdozbiór i nadaje mu imię. Zostaje na nocnym niebie nad wyspami (do sześciu).
- **Skrzydła smoka:** wyraźniejsze palce i wycięcia błony, a pod słońce błona lekko prześwituje.
- Album ma nowe wiersze: mieszkańcy morza i złowione rybki, sztuczki, kąpiele, skarby, gwiazdozbiory.

## 11. Testy

```sh
npm run typecheck   # kontrola typów
npm test            # testy logiki (Vitest)
npm run build       # build produkcyjny
npm run e2e         # testy w przeglądarce (Playwright; Chrome, Firefox i widok iPada)
```

Testy logiki obejmują oswajanie, zadanie rodziny, zapis i jego migracje, model lotu i lądowanie,
wyspy i loty między nimi, zagadki rybaka, jaskinie, dobę, pogodę i pory roku, czytanie na głos,
morze, sztuczki, skarby i legowisko, gwiazdozbiory. Testy w przeglądarce
przechodzą całą historię: od pierwszego spotkania i lotu przez rodzinę smoczków, wyspy, jaskinie
i święto latarni, po zimę, jajo, podniebne wyspy, zabawy i zmiany pór dnia. Sprawdzają też brak błędów
w konsoli, brak połączeń z internetem, działanie offline, to, że nic nie zasłania przycisków
(Chrome i Firefox), oraz układ ekranu i dotyk w rozdzielczościach iPada Pro 11" i 13".
GitHub Actions uruchamia przy każdej zmianie kontrolę typów, testy logiki i build, a z gałęzi `main` publikuje grę na GitHub Pages.

Ograniczenia:

- Testy dotyku działają w Chrome z emulacją iPada, a nie na prawdziwym iPadzie. Przed oddaniem gry
  dziecku warto ją raz przejść na docelowym urządzeniu. Jeśli coś się tnie,
  w **Ustawienia → Grafika** wybierz **Niska**.
- Testy w przeglądarce potrzebują karty graficznej (w konfiguracji jest Metal na Macu), dlatego
  nie biegną w GitHub Actions.
- **Model smoka** powstaje automatycznie ze skryptu Blendera (gładkie bryły, szkielet z 50 kośćmi,
  animacje sterowane z gry). To dopracowany, stylizowany model, ale nie jakość filmu animowanego.
  Lepszy model można podmienić bez zmian w rozgrywce (punkt 8).

## 12. Gdy coś nie działa

- **Przyciski nie reagują na mysz** → odśwież stronę. Jeśli wróci: w Firefoksie naciśnij
  **Cmd + Opt + K**, dopisz `?debug` do adresu gry, wpisz `__game.debugClicks()` i Enter. Wynik (tabelka)
  pokaże, w co trafiały kliknięcia; dołącz go do zgłoszenia błędu.

- **„command not found: npm”** → zainstaluj Node.js (punkt 1) i otwórz nowe okno Terminala.
- **Na iPadzie biały ekran albo „Ups!”** → odśwież stronę; przy pierwszym uruchomieniu potrzebny jest internet (przy wersji przez Tailscale: czy Tailscale jest połączony).
- **Brak dźwięku na iPadzie** → wyłącz przełącznik wyciszenia / podgłośnij; dźwięk startuje
  po pierwszym stuknięciu w grę (taki jest wymóg Safari).
- **Gra się tnie** → Ustawienia → Grafika → Niska.
- **Napisy znikają za szybko albo za wolno** → Ustawienia → **Tempo napisów**.
  **Aż stuknę** (domyślnie): dymki z nowinami i słowa przyjaciela czekają, aż ktoś w nie stuknie
  (albo kliknie myszą; mają małe ✕). Na **Wolno** znikają same po 14–35 s, na **Normalnie** po 8–20 s.
  Nowiny pokazują się po kolei, najwyżej dwie naraz. Nieprzeczytana nowina ustępuje nowszej dopiero
  po dłuższej chwili (25–60 s). Podpowiedź u góry zmienia się sama, gdy dziecko zrobi to, o co prosi.
- **Ekran w pionie** → gra prosi o obrócenie iPada poziomo.
- **Chcę zacząć od nowa** → Menu → Nowa przygoda (gra zapyta o potwierdzenie; ustawienia zostają).

---

Dla programistów i asystentów AI: zasady projektu są w [AGENTS.md](AGENTS.md).

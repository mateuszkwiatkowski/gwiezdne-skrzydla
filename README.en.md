# Star Wings 🐉

A calm 3D adventure for young children (made with a seven-year-old in mind). A shy star dragon called
**Cinder** lives on an island. A girl walks up to him slowly, holds out her hand, strokes him, feeds him
a fish, and then they fly over the sea together. Later there are little dragons to find, islands over
the sea, crystal caves, a lantern festival, seasons and weather, dolphins, tricks in the air, a dragons'
den to decorate and constellations to draw.

**Play in the browser: <https://mateuszkwiatkowski.github.io/gwiezdne-skrzydla/?lang=en>**

No ads, no purchases, no accounts, no scores, no losing and nothing scary. Progress is saved on the
device. The game works offline once it has been opened. Code: MIT; dragon model and icons: CC0 (see
[LICENSE](LICENSE)). The game was written in Polish first (“Gwiezdne Skrzydła”); the full guide for
parents is in [README.md](README.md) (Polish).

## Language

The game speaks Polish or English. It follows the browser's language the first time (Polish browsers
get Polish, everyone else English). Switch at any time with the flag button in the main menu or
**Settings → 🌍 Language**; the page reloads and the saved game stays. A link with `?lang=en` (or
`?lang=pl`) picks the language too. The dragons' default names follow the language (Cinder / Węgielek);
names a parent typed in stay as they are.

**Read aloud:** hints, news, conversations and riddles are read in the device's own English voice
(offline, nothing leaves the device). Tap the hint at the top to hear it again. If the device has no
English voice the game stays quiet; on an iPad voices are added in *Settings → Accessibility → Spoken
Content → Voices*.

## On an iPad, as an app

1. Open the link above in **Safari** and wait for the menu.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open the game from the new icon once while online. From then on it works without internet.

New versions download by themselves the next time the game is opened online; the save is kept.

## Controls

| What | iPad | Computer |
|------|------|----------|
| Walk, steer in flight | left thumb (joystick appears under the finger) | W A S D or arrow keys |
| Look around | slide a finger on the right | drag with the mouse |
| Stroke / take or give a fish | big ✋ button | E |
| Let's fly! / Land | 🐉 / 🛬 | F |
| Up / down (flying) | ⬆️ ⬇️ | Space / C |
| Faster (flying) | 💨 | Shift |
| A trick in the air | ✨ (big button while flying) | E |
| Call the dragon | 📣 | Q |
| Pause | ⏸ top left | Esc |

## Running it yourself

```sh
npm install
npm run dev        # http://localhost:5173 (add ?lang=en)
npm run typecheck && npm test && npm run build
npm run e2e        # browser tests (Playwright; needs a GPU)
```

Developer notes (in Polish, with the code's conventions) are in [AGENTS.md](AGENTS.md).

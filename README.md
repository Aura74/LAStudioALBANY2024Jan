# Albany – Skottlands slott och borgar

En redaktionell ensidessajt om tolv skotska borgar och om ordet Albany, som en gång
var namnet på Skottland norr om floden Forth. Sidan är en designstudie: inget säljs,
inget skickas och ingenting kräver en server.

Vanilla HTML, CSS och JavaScript. Inga ramverk, inga bibliotek, inga anrop till
tredje part. Sidan går att öppna direkt från disk.

> **Före 2026-12-30** var det här LA-Studios säljsida, byggd ovanpå en Stripe-klon.
> Den finns kvar i git under taggen `fore-albany-2026-12-30`.
> Se [Gå tillbaka till den gamla sidan](#gå-tillbaka-till-den-gamla-sidan).

## Varför borgar?

- Mappen heter Albany. Albany är inte en påhittad stad utan ett gammalt namn på
  Skottland (gaeliska *Alba*), och titeln hertig av Albany har burits av män som
  byggde och satt fångna i flera av borgarna på sidan. Doune Castle byggdes av den
  förste hertigen.
- Spelserien Fable utspelar sig i **Albion**, inte Albany. Orden är släkt
  (Albion → Alba → Albany), och det får en mening i avsnittet Namnet. En fansida om
  Fable hade krävt Microsofts namn och bilder, och den här mappen publiceras öppet.
- Den gamla säljsidan sade samma sak som den riktiga studiosajten på
  `www.larsasplund.com`.

## Teknik

| Del | Val |
|---|---|
| Sidor | En `index.html`, allt innehåll finns i HTML:en (läsbar utan JavaScript) |
| CSS | En fil, `@layer reset, base, layout, components, sections, overlays, modes` |
| JS | `js/main.js` (sidan), `js/chat.js` (Borgvakten), `js/data.js` (byggs) |
| Typsnitt | Cormorant Garamond (rak + kursiv) och Montserrat, variabla WOFF2 i `fonts/` |
| Ikoner | En SVG-sprite överst i `<body>`, `<svg class="icon"><use href="#i-…"/></svg>` |
| Bilder | WebP i tre bredder per borg, hämtade från Wikimedia Commons |
| Karta | Egen SVG från Natural Earth (public domain), ingen kartjänst |
| AI | Gemini via `js/apikey.js` (gitignorerad). Utan nyckel svarar chatten ur sidans egna texter |
| Byggsteg | Inget för att visa sidan. `tools/` används bara när innehållet ändras |

Mätt 2026-12-30 (lokal server): första vyn hämtar 10 filer och cirka 480 kB på
dator, 430 kB på mobil. Hela sidan efter rullning: 22 filer, cirka 1,2 MB.
Noll förfrågningar utanför den egna adressen.

## Mappar

```
LAStudioALBANY2024Jan/
├── index.html            sidan (delar av den skrivs av tools/build.cjs)
├── css/style.css         all styling, sju lager
├── js/
│   ├── main.js           tema, effekter, meny, borgblad, karta, ritning, sparade
│   ├── chat.js           Borgvakten
│   ├── data.js           byggs: window.ALBANY (borgar, delar, bilder)
│   └── apikey.js         din Gemini-nyckel, följer aldrig med till GitHub
├── fonts/                tre WOFF2-filer
├── images/
│   ├── hero-1920.webp, hero-1280.webp, hero-portrait.webp
│   ├── og.jpg, favicon.svg, apple-touch-icon.png
│   └── borgar/<id>-480.webp, -800.webp, -1280.webp
├── tools/
│   ├── borgar.cjs        ALLA texter om borgarna och borgens delar
│   ├── bilder.json       vilka bilder som hämtas och hur de beskärs
│   ├── bilder.cjs        bildverktyget (sharp)
│   ├── krediter.json     skrivs av bilder.cjs: fotograf, licens, länk
│   ├── karta.cjs         ritar om kustlinjen (körs sällan)
│   ├── karta.json        Skottlands kontur som SVG-banor
│   └── build.cjs         skriver in allt i index.html och kontrollerar länkarna
├── sw.js                 städar bort den gamla sidans service worker
└── README.md
```

## Avsnitt

| # | Avsnitt | Innehåll |
|---|---|---|
| – | Hjälte | Kilchurn Castle vid Loch Awe. Rubriken står i himlen, ingressen i sjön, borgen syns emellan |
| 1 | Namnet (`#namnet`) | Albion → Alba → Albany i tre kolumner, plus Albany i världen och Albion i Fable |
| 2 | Borgarna (`#borgarna`) | Tolv kort, filter (alla, kungliga, ruiner, praktslott, på film, sparade), hjärta för att spara |
| 3 | Kartan (`#kartan`) | Ritad karta med tolv punkter och en lista bredvid |
| 4 | Borgens delar (`#anatomin`) | En ritad borg med tio numrerade delar och en ordlista |
| 5 | Hertigarna (`#hertigarna`) | Tidslinje 1398–1881 med länkar till borgarna |
| 6 | Sägner (`#sagner`) | Tre sägner och krönikor på mörk botten |
| – | Sidfot | Länkar, "Bilder och källor", rad om att sidan är en designstudie |

Lager ovanpå sidan: mobilmeny, borgblad, bildlista (alla tre `<dialog>`),
effektväljare och chatt (`popover`), aviseringar.

## Formspråk

| Namn | Ljust | Mörkt |
|---|---|---|
| `--paper` (sidans botten) | `#f4f0e8` | `#11161c` |
| `--paper-2` (tonade avsnitt) | `#ebe5d9` | `#161c24` |
| `--surface` (kort, blad) | `#faf7f1` | `#1b222b` |
| `--ink` (text) | `#1d2126` | `#ece6da` |
| `--accent` (linjer, punkter) | `#8d6fa0` ljung | `#b79acb` |
| `--accent-text` (liten accenttext) | `#644878` | `#cdb5dc` |
| `--night` (sägner, sidfot) | `#151b22` | samma |

- Rubriker i Cormorant Garamond, med ett kursivt accentord. Brödtext i Montserrat.
- Hörn 2 px på kort, bilder och blad (`--radius`). Filterknapparna är piller, de
  runda knapparna cirklar. Skuggor i två lager, tonade. Etiketter med korta linjer
  på båda sidor.
- Ingen mörk ruta bakom hjältetexten: bilden tonas mot toppen och botten i stället.
- Kontrasten är mätt på riktig text i ljust och mörkt läge, dator och mobil:
  all mätt text klarar WCAG AA.

## Funktioner (och hur de är byggda)

**Hjälten.** Fotot är förankrat i fönstrets höjd (`.hero__media { height: 100svh }`),
inte i hjältens. Blir hjälten högre än fönstret på en smal telefon fortsätter den i
samma mörka färg som bildens toning slutar i (`--hero-night`). Innehållet är en
flexkolumn med `justify-content: space-between` och ett stort `gap`, så borgen alltid
har fritt utrymme mellan rubriken och ingressen. Telefoner i stående läge får ett eget
beskuret foto via `<picture>`. De två flytande knapparna visas först när man rullat.

**Borgkorten.** Rutnät 4 / 3 / 2 kolumner. Varje kort delar sina fyra rader med
grannarna (`grid-template-rows: subgrid`), så namnen står på samma höjd även när en
ortsrad bryts på två rader. Tolv kort går jämnt upp i alla tre kolumnantal.

**Spara och filtrera.** Hjärtat sparar borgens id i `localStorage` (`albany:saved`).
Filterknapparna är riktiga `<button aria-pressed>`. Bytet animeras med View
Transitions, utom i nivån Essential.

**Borgbladet.** Ett `<dialog>` som öppnas av länken `#borg=<id>`. Adressen går att
dela. Bakåtknappen stänger bladet. Öppnas sidan direkt på en sådan länk stänger
krysset bladet utan att lämna sidan. Pilarna och ← → bläddrar mellan borgarna.
Bladet läser `window.ALBANY`.

**Kartan.** `tools/karta.cjs` gör två SVG-banor av Natural Earths kustlinje.
`tools/build.cjs` räknar ut varje borgs plats med samma projektion och skriver den som
`--x` / `--y` i procent i ett `<style>`-block i `<head>`. Punkterna är riktiga knappar
och namnen HTML-text, så de krymper inte med kartan. Listan bredvid är samma innehåll
som länkar. `sida` i `borgar.cjs` bestämmer var namnet står: `h` till höger om
punkten, `v` till vänster, `o` ovanför, `u` under.

**Ritningen.** Borgen ritas av `drawing()` i `build.cjs`. Varje del är en
`<g class="part" data-part="…">` och en numrerad knapp. På smala skärmar rullas
ritningen i sidled till den del man väljer i listan.

**Effektnivåer.** Knappen nere till höger. `data-perf` på `<html>` sätts före första
målningen och byts utan omladdning.

| Nivå | Vad den gör |
|---|---|
| Essential | Inga övergångar, allt visas direkt |
| Balanced (standard) | Mjuka infasningar, inga rullningseffekter |
| Cinematic | Dessutom långsam bilddrift med `animation-timeline: view()` |

Ingen nivå använder mjuk rullning via bibliotek. Sidan mäter bildfrekvensen i två
sekunder efter laddning och frågar högst en gång per nivå: i Cinematic under 45 bilder
per sekund föreslås Balanced, och i Balanced som ingen själv har valt föreslås
Essential under 30. Ett eget val av Balanced eller Essential ifrågasätts aldrig.
Den som har "minska rörelse" påslaget i systemet får övergångarna avstängda oavsett nivå.

**Mörkt läge.** Knappen i sidhuvudet. Valet sparas under nyckeln `theme`. Ett litet
skript i `<head>` sätter temat före första målningen.

**Borgvakten (chatten).** Knappen nere till vänster.

- Nyckeln läses från `js/apikey.js` (`window.GEMINI_API_KEY = '…'`) första gången
  chatten öppnas. Filen är gitignorerad.
- Modellkedja: `gemini-flash-lite-latest` → `gemini-3.5-flash-lite` →
  `gemini-flash-latest`, 12 sekunder per försök. 400 eller 403 avbryter kedjan.
- Systemprompten byggs av sidans egna data vid varje fråga.
- Svaret kan sluta med `[BORG:id]`, `[KARTA:id]`, `[DEL:id]` eller `[FILTER:namn]`.
  De blir knappar (högst tre, bara giltiga id). Inget händer utan ett klick.
- Utan nyckel, eller när tjänsten inte svarar, svarar chatten ur sidans texter.
- Något som ser ut som ett personnummer stoppas lokalt och skickas aldrig.
- **På den publicerade sidan finns ingen nyckel.** Där svarar chatten alltid ur
  sidans egna texter. Det är avsiktligt.

**`sw.js`.** Den gamla sidan registrerade en service worker. Den nya gör det inte.
`sw.js` finns kvar som städare: den som redan har den gamla installerad får den här
i stället, och den tar bort den gamla sidans cache (`lastudio-…`) och avregistrerar
sig själv.

## Köra

Öppna `index.html` i VS Code och välj **Open with Live Server**, eller dubbelklicka
på filen. Adressen med Live Server:

```
http://127.0.0.1:5500/index.html
```

## Ändra innehållet

Texterna om borgarna står i `tools/borgar.cjs`. Efter en ändring där, i VS Codes
terminal, stående i projektmappen:

```
node tools/build.cjs
```

Bygget skriver korten, kartan, ritningen, bildlistan och `js/data.js`, och stannar om
någon länk, bild eller ikon saknas. Text som står direkt i `index.html` (Namnet,
Hertigarna, Sägner) ändras där. Det som ligger mellan markörer som
`<!-- borgar:start -->` och `<!-- borgar:end -->` skrivs över av bygget.

Byta eller lägga till en bild (första gången behövs `npm install`):

```
cd tools
```
```
npm install
```
```
node bilder.cjs
```
```
cd ..
```
```
node tools/build.cjs
```

`tools/bilder.json` har en rad per bild: filnamnet på Wikimedia Commons, alt-text och
brännpunkt (`fx`, `fy` mellan 0 och 1) för beskärningen. `node bilder.cjs --ton`
skriver om alla storlekar från cachen utan att hämta något.

Färger och typsnitt: variablerna överst i `css/style.css`.

## Mobil

Brytpunkter 1200 / 1024 / 768 / 480.

- Hamburgermeny från 1024 px. Menyn är ett `<dialog>` i full höjd med eget kryss.
- Korten står två i bredd, kartan ovanför listan, tidslinjen i en kolumn.
- Borgbladet och chatten fyller hela skärmen, med krysset uppe till höger.
- Provat på 412, 360 och 320 px: sidan blir aldrig bredare än skärmen och
  menyknappen syns och går att trycka på, både överst och efter rullning.
- Hela sidan är cirka 13 000 px hög på en telefon.

## Webbläsare

Chrome och Edge 120+, Safari 17.2+, Firefox 121+ (det som sätter gränsen är nästlad
CSS, `:has()` och `subgrid`). Firefox före 125 saknar `popover` och får en enklare
öppna/stäng via klassen `is-open`. `animation-timeline` (bilddriften i Cinematic)
finns inte i Firefox, där står bilderna stilla.

## Vad som är demo

- Sidan är en designstudie och ingen turistbyrå. Öppettider och priser finns inte.
- `og:image` har en relativ adress. När sidan har en fast publik adress bör den
  skrivas ut i sin helhet i `<head>`.
- Hjältefotot finns som mest i 2000 px. Telefonversionen är en uppskalad beskärning.
  Ett större original skulle bli skarpare.

## Bilder

Alla foton kommer från Wikimedia Commons. Bildlistan på sidan (sidfoten →
"Bilder och källor") byggs av `tools/krediter.json`. Bilderna är beskurna.

| Bild | Fotograf | Licens | Fil på Commons |
|---|---|---|---|
| Hjälte + Kilchurn | Brian Deegan | CC BY-SA 2.0 | `Kilchurn Castle C15th, Loch Awe - geograph.org.uk - 7618041.jpg` |
| Doune | Godot13 | CC BY-SA 4.0 | `Scotland-2016-Aerial-Doune Castle (and Castle keeper's cottage).jpg` |
| Stirling | John McPake | CC BY 2.0 | `Stirling Castle Aerial Photo.jpg` |
| Falkland | Stephencdickson | CC BY-SA 4.0 | `Falkland Palace from the NW.jpg` |
| Edinburgh | Kim Traynor | CC BY-SA 3.0 | `Edinburgh Castle from the North.JPG` |
| Caerlaverock | DeFacto | CC BY-SA 4.0 | `Caerlaverock Castle 2016.jpg` |
| Glamis | Colin Smith | CC BY-SA 2.0 | `Glamis Castle - geograph.org.uk - 7848853.jpg` |
| Dunnottar | Andrewmckie | CC BY-SA 4.0 | `Dunnottar Castle, ruin.jpg` |
| Craigievar | Colin Smith | CC BY-SA 2.0 | `Craigievar Doocot and Castle - geograph.org.uk - 7846018.jpg` |
| Urquhart | Wknight94 | CC BY-SA 3.0 | `Urquhart Castle Tower House 2.jpg` |
| Eilean Donan | Diliff | CC BY-SA 3.0 | `Eilean Donan Castle, Scotland - Jan 2011.jpg` |
| Dunrobin | jack_spellingbacon, beskuren av Snowmanradio | CC BY 2.0 | `Dunrobin Castle -Sutherland -Scotland-26May2008 (2).jpg` |

Kustlinjen: Natural Earth (public domain). Typsnitten: SIL Open Font License.

## Källor och det som bör korrekturläsas

Fakta om borgarna, hertigarna, namnet och sägnerna är skrivna efter engelska
Wikipedias artiklar om respektive borg samt *Duke of Albany*, *Robert Stewart, Duke
of Albany*, *Alba*, *Albion*, *Albany, New York* och *Castles in Scotland* (lästa
2026-12-30). Källistan finns också på sidan, under "Bilder och källor".

Det här är **inte** hämtat ur de källorna och bör läsas igenom av en människa:

- de tio förklaringarna i Borgens delar (skrivna ur allmän kunskap);
- meningen om spelserien Fable och sagolandet Albion;
- "drygt 330 kilometer fågelvägen" (uträknat från koordinaterna: 335 km);
- de svenska formerna av kunganamn (Jakob, Karl, Maria Stuart);
- ritningen av borgen, som är påhittad och inte föreställer någon av de tolv.

## Publicering

Mappen publiceras av GitHub Actions till Azure Static Web Apps när något pushas till
`main` (`.github/workflows/`). `js/apikey.js`, `tools/node_modules/` och
`tools/.cache/` följer inte med.

## Gå tillbaka till den gamla sidan

Den gamla LA-Studio-sidan finns under taggen `fore-albany-2026-12-30`.

Titta på den utan att ändra något:

```
git show fore-albany-2026-12-30:index.html
```

Hämta tillbaka alla gamla filer till mappen:

```
git checkout fore-albany-2026-12-30 -- .
```

Den nya sidans mappar (`css/`, `fonts/`, `images/`, `js/`, `tools/`) ligger då kvar
bredvid och kan tas bort för hand. Flytta först `js/apikey.js` till projektroten: den
gamla sidan läste nyckeln därifrån.

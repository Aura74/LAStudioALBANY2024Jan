# LA-Studio — Albany (jan 2024, storuppgraderad 2026-07)

Presentationssida för LA-Studio (Lars Asplund säljer hemsidor). Ursprungligen byggd
ovanpå Stripe-klonen ("Swipe"-tutorialen) med Stripes animerade WebGL-gradient i heron —
nu uppgraderad till fullständig studiosajt med svensk säljcopy, priser, omdömen, FAQ,
kontaktformulär, AI-chatt och installerbar PWA. Vanilla HTML/CSS/JS, inga byggverktyg.
Deployas till Azure Static Web Apps via GitHub Actions.

## Tech Stack

| Del | Val |
|---|---|
| Typsnitt | Anek Telugu (rubriker) + Roboto (brödtext), Google Fonts |
| Hero-gradient | `gradient.js` — Stripes WebGL-gradient (MiniGl), färger via CSS-variabler på `#gradient-canvas` |
| Karusell | Swiper 11 (CDN) — omdömessektionen |
| Scrollreveals | AOS 2.3.4 (CDN) — `data-aos="fade-up"`, felsäkrat via `html.aos-ready`-grind |
| AI-chatt | `chat.js` — Gemini API med modellfallback + lokal offline-hjärna (mönster från SpacePlanets) |
| PWA | `manifest.json` + `sw.js` (felsäkert network-first-mönster) |
| Ikoner | Inline-SVG (tema/meny/chatt/effektväljare), PNG/webp i `assets/icons/` |

## Projektstruktur

```
LAStudioALBANY2024Jan/
├── index.html      # Hela sidan, alla sektioner
├── style.css       # All styling inkl. dark mode + perf-lägen + chatt
├── main.js         # Tema, effektväljare, mobilmeny, AOS/Swiper, formulär, SW-registrering
├── chat.js         # Nova — AI-assistent (Gemini + offline-hjärna)
├── gradient.js     # Stripes WebGL-gradient (init gate:ad till Cinematic-läget)
├── manifest.json   # PWA-manifest
├── sw.js           # Service worker (network-first, versionerad, eget prefix)
└── assets/         # bilder/, logos/, icons/, folk/ (webp-optimerade)
```

## Sektioner

| # | Sektion | Innehåll |
|---|---|---|
| 1 | Navbar | Logo, ankarlänkar, tema-toggle, hamburgare (≤768px), Kontakt-knapp |
| 2 | Hero | Glass-kort med LA-Studio-logo + pitch, WebGL/statisk gradient bakom |
| 3 | Partners | Ikongrid (statiska webp — GIF:arna frystes) |
| 4 | Vad du får | Svensk säljcopy om vad som ingår |
| 5 | Portfolio (#hemsidor) | 4 klickbara projekt med färska skärmdumpar + bildtexter |
| 6 | Tjänster (#losningar) | Responsiv design + .NET/webbappar |
| 7 | Utveckling (#utveckling) | HTML5/CSS3/JS/.NET-kort |
| 8 | Global | Statistikkort (97 %, 100 %, 20+, 24h) |
| 9 | Pris (#pris) | Tre paket: Enkel 4 900 / Standard 9 900 (Populärast) / Premium 19 900 |
| 10 | Omdömen (#omdomen) | Swiper-karusell med 4 kundcitat |
| 11 | Kundcase (#virtual) | Keynote-kort med LA-logo + avatarer |
| 12 | FAQ (#faq) | 6 frågor, details/summary-accordion med +/− |
| 13 | Kom igång (#kom-igang) | CTA + två kort |
| 14 | Kontakt (#kontakt) | Formulär (namn/e-post/meddelande) → toast |
| 15 | Footer | Tjänster / Tidigare projekt / Mer + copyright |

## Effektlägen (väljare nere till höger)

`data-perf` på `<html>`, sätts före paint. Explicit val sparas i `localStorage`
under `lastudio:perfMode`; annars auto-detektering (reduced-motion → Essential,
svag CPU/minne/saveData → Balanced, annars Cinematic). Vid auto-valt Cinematic körs
ett FPS-test efter load — under 45 fps föreslås Balanced via toast.

| Läge | Beteende |
|---|---|
| **Essential** | Statisk gradient, inga transitions/animationer/AOS, ingen backdrop-blur, ingen Swiper-autoplay |
| **Balanced** | Statisk CSS-gradient istället för WebGL — allt annat på. Standard för svagare datorer |
| **Cinematic** | Animerad WebGL-gradient + alla effekter |

## Dark mode

Måne/sol-knapp i navbaren. Sparas i `localStorage` under `theme` (oprefixat).
Inline-script i `<head>` sätter `data-theme="dark"` före paint. Overrides överst
i `style.css` (`:root[data-theme="dark"]`).

## PWA

Installerbar via `manifest.json` (ikoner genererade från guldlogon).
`sw.js` följer det felsäkra mönstret: **network-first för samma origin** (sidan kan
aldrig fastna i gammal cache), stale-while-revalidate för CDN, GET-only, versionerat
cachenamn (`lastudio-v1` — bumpa vid större ändringar), städar bara egna cachar.
Registreras bara över http/https så `file://` fortsätter fungera.

## AI-chatten (Nova)

Flytande knapp nere till vänster. Gemini-fallbackkedja `gemini-flash-latest` →
`gemini-flash-lite-latest` → lokal offline-hjärna (regex-baserade svar om priser,
tid, teknik, kontakt). Systemprompten innehåller paketen och priserna — uppdatera
den i `chat.js` om priserna ändras. **OBS:** klientnyckeln är OK för lokal demo;
flytta till backend-proxy om sajten ska marknadsföras publikt.

## Vad som är stub (demo)

- **Kontaktformuläret** skickar ingenting — `preventDefault` + toast. Koppla till
  **Formspree** eller **Web3Forms** (gratis, utan backend) för skarpt läge.
- **Omdömena** är påhittade platshållare — byt till riktiga kundcitat.
- **Priserna** är förslag — justera i både `index.html` och `chat.js`.

## How to Run

Öppna `index.html` direkt, eller `npx serve .` (krävs för att testa PWA/SW).

## Responsivt

Brytpunkter: **1144 / 850 / 768 / 550** (tutorialens original).
≤768px: hamburgare → slide-in-panel med X-knapp och scroll-lås.
≤850px: prispaket och portfolio staplas i en kolumn.
≤550px: enkolumn, hero-telefonen och tjänstebilden döljs.

## Bildoptimering (2026-07-07)

Sidans bildvikt: **~21 MB → 1,03 MB**. Tunga GIF:ar ersatta med stillbilds-webp
(sharp, första framen), hero-PNG:n 1,7 MB → 47 KB webp, portfoliobilderna är färska
skärmdumpar av live-sajterna (1200 px webp). Original-filerna ligger kvar oanvända i
`assets/` (kan rensas — de finns i git-historiken).

## Browser support

Chrome 90+, Firefox 88+, Safari 14+ (utan WebGL visas den statiska CSS-gradienten).

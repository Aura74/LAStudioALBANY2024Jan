/* Albany – sidbygget. Inga beroenden.

     node tools/build.cjs

   Läser tools/borgar.cjs (texter), tools/krediter.json (bilder, skrivs av bilder.cjs)
   och tools/karta.json (Skottlands kontur, skrivs av karta.cjs). Skriver:

     - js/data.js                       samma data som borgbladet och chatten läser
     - index.html mellan markörerna     kort, karta, ritning, bildlista, hjältebild
     - positionerna för kartans och ritningens punkter (i <style> i <head>)

   Sist kontrolleras att varje länk, bild och ankare i index.html finns.
   Det som skrivs sparas i index.html, så sidan går att öppna utan att bygga. */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { borgar, delar } = require('./borgar.cjs');
const bilder = JSON.parse(fs.readFileSync(path.join(__dirname, 'krediter.json'), 'utf8'));
const karta = JSON.parse(fs.readFileSync(path.join(__dirname, 'karta.json'), 'utf8'));

const esc = (text) =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const two = (n) => String(n).padStart(2, '0');
const r1 = (n) => Math.round(n * 10) / 10;
const icon = (name, extra = '') => `<svg class="icon${extra}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;

const stop = (message) => {
  console.error(`BYGGET STOPPAR: ${message}`);
  process.exit(1);
};

// Bredd och höjd ur en WebP-fil, utan bildbibliotek
const webpSize = (relative) => {
  const buf = fs.readFileSync(path.join(ROOT, relative));
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (kind === 'VP8X') return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
  return stop(`Kan inte läsa måtten i ${relative}`);
};

/* ---------- Kontroller av datat ---------- */
const TAGGAR = ['kunglig', 'ruin', 'prakt', 'film'];
const ids = new Set();
for (const borg of borgar) {
  if (ids.has(borg.id)) stop(`Två borgar har id "${borg.id}"`);
  ids.add(borg.id);
  if (!bilder[borg.id]) stop(`Ingen bild för "${borg.id}". Lägg till den i tools/bilder.json och kör bilder.cjs`);
  for (const tag of borg.taggar) if (!TAGGAR.includes(tag)) stop(`Okänd tagg "${tag}" på ${borg.id}`);
  for (const size of [480, 800, 1280]) {
    if (!fs.existsSync(path.join(ROOT, 'images', 'borgar', `${borg.id}-${size}.webp`))) stop(`Bildfilen ${borg.id}-${size}.webp saknas`);
  }
}
if (!bilder.hero) stop('Ingen hjältebild ("hero") i tools/krediter.json');

const credit = (key) => {
  const b = bilder[key];
  return `Foto: ${b.upphov}, ${b.licens}`;
};

/* ---------- Korten ---------- */
const cards = borgar
  .map((borg, i) => {
    const bild = bilder[borg.id];
    const base = `images/borgar/${borg.id}`;
    return `          <li class="castle" data-id="${borg.id}" data-tags="${borg.taggar.join(' ')}" data-reveal="${(i % 4) + 1}">
            <div class="castle__media">
              <img src="${base}-480.webp" srcset="${base}-480.webp 480w, ${base}-800.webp 800w" sizes="(width &lt;= 768px) 46vw, (width &lt;= 1024px) 31vw, 290px" alt="${esc(bild.alt)}" width="480" height="600" loading="lazy" decoding="async">
            </div>
            <div class="castle__body">
              <p class="castle__meta"><span class="castle__no">${two(i + 1)}</span> <span>${esc(borg.trakt)} · ${esc(borg.tid)}</span></p>
              <h3 class="castle__name"><a class="castle__link" href="#borg=${borg.id}">${esc(borg.namn)}</a></h3>
              <p class="castle__line">${esc(borg.rad)}</p>
            </div>
            <button type="button" class="save-btn" data-save="${borg.id}" aria-pressed="false" aria-label="Spara ${esc(borg.namn)}">${icon('hjarta')}</button>
          </li>`;
  })
  .join('\n');

/* ---------- Kartan ---------- */
const K = karta.h / (karta.frame.north - karta.frame.south);
const KX = K * Math.cos((karta.lat0 * Math.PI) / 180);
const place = (lat, lon) => ({
  x: r1((((lon - karta.frame.west) * KX) / karta.w) * 100),
  y: r1((((karta.frame.north - lat) * K) / karta.h) * 100),
});

const SEAS = [
  { id: 'nordsjon', text: 'Nordsjön', lat: 58.25, lon: -2.35 },
  { id: 'atlanten', text: 'Atlanten', lat: 55.9, lon: -7.1 },
];

const mapDots = borgar
  .map((borg) => {
    const p = place(borg.lat, borg.lon);
    if (p.x < 2 || p.x > 98 || p.y < 2 || p.y > 98) stop(`${borg.id} hamnar utanför kartan (${p.x} %, ${p.y} %)`);
    return `              <button type="button" class="map__dot" data-id="${borg.id}" data-side="${borg.sida}" aria-label="${esc(borg.namn)}"><span class="map__label" aria-hidden="true">${esc(borg.kort)}</span></button>`;
  })
  .join('\n');

const mapHtml = `          <div class="map__stage" data-reveal>
            <div class="map__frame">
              <svg class="map__svg" viewBox="0 0 ${karta.w} ${karta.h}" aria-hidden="true" focusable="false">
                <path class="map__other" d="${karta.other}"/>
                <path class="map__land" d="${karta.land}"/>
              </svg>
${SEAS.map((sea) => `              <span class="map__sea" data-sea="${sea.id}" aria-hidden="true">${sea.text}</span>`).join('\n')}
${mapDots}
            </div>
            <p class="map__caption">Fylld punkt = sparad borg. Kustlinje: Natural Earth.</p>
          </div>
          <ol class="map__list" data-reveal="2">
${borgar
  .map(
    (borg) =>
      `            <li class="map__item"><button type="button" class="map__row" data-id="${borg.id}"><span class="map__name">${esc(borg.namn)}</span><span class="map__where">${esc(borg.trakt)}</span></button></li>`,
  )
  .join('\n')}
          </ol>`;

/* ---------- Ritningen av borgen ---------- */
const drawing = () => {
  // Ett eget slumptal med fast frö: ritningen blir likadan varje gång
  let seed = 11;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const rect = (x, y, w, h, cls = 'ink') => `<rect class="${cls}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/>`;
  const p = (d, cls = 'ink') => `<path class="${cls}" d="${d}"/>`;
  const part = (id, ...shapes) => `<g class="part" data-part="${id}">${shapes.join('')}</g>`;

  // Tinnar: jämnt fördelade, med en tinne i varje ände
  const merlons = (x0, x1, y, mw = 13, gap = 9, mh = 12) => {
    const n = Math.max(2, Math.round((x1 - x0 + gap) / (mw + gap)));
    const step = (x1 - x0 - mw) / (n - 1);
    return Array.from({ length: n }, (_, i) => rect(x0 + i * step, y - mh, mw, mh)).join('');
  };

  // Korta streck som antyder sten, utanför de ytor som ska vara rena
  const stones = (x0, y0, x1, y1, n, avoid = []) => {
    let d = '';
    let made = 0;
    let tries = 0;
    while (made < n && tries < n * 30) {
      tries += 1;
      const w = 8 + rnd() * 10;
      const x = x0 + 6 + rnd() * (x1 - x0 - w - 12);
      const y = y0 + 8 + rnd() * (y1 - y0 - 14);
      if (avoid.some(([ax0, ay0, ax1, ay1]) => x + w > ax0 && x < ax1 && y > ay0 && y < ay1)) continue;
      d += `M${r1(x)},${r1(y)}h${r1(w)}`;
      made += 1;
    }
    return p(d, 'thin');
  };

  const arched = (x, y, w, h, cls = 'void') => p(`M${x},${y + h}V${y + w / 2}a${w / 2},${w / 2} 0 0 1 ${w},0V${y + h}Z`, cls);
  const slit = (x, y) => rect(x - 1.5, y, 3, 30, 'dark') + rect(x - 5, y + 12, 10, 3, 'dark');

  const sky =
    p('M0,396C120,340 240,374 330,352S520,302 640,320S860,354 980,324S1130,302 1200,320', 'sky') +
    p('M96,128q16,-22 42,-9q13,-21 40,-5q27,-6 31,15', 'sky') +
    p('M1000,96q14,-19 37,-8q12,-18 35,-4q23,-5 27,13', 'sky') +
    p('M548,118q8,-9 16,0q8,-9 16,0M596,96q6,-7 12,0q6,-7 12,0M214,222q6,-7 12,0q6,-7 12,0', 'sky');

  const ground = p('M0,480H1200', 'line');

  // Tre granar till vänster, så att borgen inte står ensam i bilden
  const pine = (x, h) => {
    const w = h * 0.42;
    const foot = 480 - h * 0.16;
    return (
      p(`M${x},480V${r1(foot)}`, 'line') +
      p(`M${r1(x - w / 2)},${r1(foot)}L${x},${r1(480 - h)}L${r1(x + w / 2)},${r1(foot)}Z`) +
      p(`M${r1(x - w * 0.3)},${r1(foot - h * 0.3)}H${r1(x + w * 0.3)}M${r1(x - w * 0.17)},${r1(foot - h * 0.56)}H${r1(x + w * 0.17)}`, 'thin')
    );
  };
  const trees = pine(92, 96) + pine(140, 128) + pine(192, 84);

  // Stora salen, bakom ringmuren
  const hall = part(
    'sal',
    rect(540, 236, 14, 22),
    rect(706, 236, 14, 22),
    rect(520, 304, 220, 62),
    [548, 598, 648, 698].map((x) => arched(x, 314, 12, 28)).join(''),
    p('M512,304L530,256H730L748,304Z'),
    p('M525.5,268H734.5M521,280H739M516.5,292H743.5', 'thin'),
  );

  const wall = part(
    'mur',
    rect(450, 360, 350, 120),
    rect(960, 360, 142, 120),
    p('M450,373H800M960,373H1102', 'thin'),
    stones(450, 376, 800, 480, 26, [[528, 400, 552, 450], [710, 400, 734, 450], [590, 420, 670, 470]]),
    stones(960, 376, 1100, 480, 9, [[1018, 400, 1042, 450]]),
    rect(1100, 322, 62, 158),
    p('M1100,336H1162', 'thin'),
    stones(1100, 340, 1162, 480, 6, [[1120, 360, 1142, 410]]),
    rect(1128, 368, 6, 22, 'dark'),
  );

  const tinnar = part('tinnar', merlons(450, 800, 360), merlons(960, 1102, 360), merlons(1100, 1162, 322, 12, 8));
  const slits = part('glugg', slit(540, 410), slit(722, 410), slit(1030, 410));

  const keep = part(
    'torn',
    rect(842, 138, 76, 38),
    p('M834,138L880,92L926,138Z'),
    p('M880,92V50', 'line'),
    p('M880,52L914,61L880,71Z', 'flag'),
    rect(800, 190, 160, 290),
    stones(800, 204, 960, 480, 24, [[862, 228, 898, 272], [862, 298, 898, 342], [862, 368, 898, 412], [812, 236, 864, 290]]),
    [236, 306, 376].map((y) => arched(872, y, 16, 28)).join(''),
    rect(792, 174, 176, 16),
    p(Array.from({ length: 14 }, (_, i) => `M${804 + i * 12},190v7`).join(''), 'thin'),
    merlons(792, 968, 174),
  );

  const turret = (x) =>
    p(`M${x},150H${x + 30}V206Q${x + 30},226 ${x + 15},234Q${x},226 ${x},206Z`) +
    p(`M${x - 5},150L${x + 15},110L${x + 35},150Z`) +
    p(`M${x + 15},110v-12`, 'line') +
    rect(x + 12, 170, 6, 14, 'dark');
  const hang = part('hang', turret(782), turret(948));

  const gate = part(
    'port',
    rect(290, 250, 56, 230),
    rect(394, 250, 56, 230),
    p('M290,264H346M394,264H450', 'thin'),
    stones(290, 268, 346, 480, 8, [[306, 292, 330, 336], [306, 372, 330, 416]]),
    stones(394, 268, 450, 480, 8, [[410, 292, 434, 336], [410, 372, 434, 416]]),
    p('M284,250L318,184L352,250Z'),
    p('M388,250L422,184L456,250Z'),
    p('M318,184v-14M422,184v-14', 'line'),
    rect(315, 300, 6, 24, 'dark'),
    rect(419, 300, 6, 24, 'dark'),
    rect(315, 380, 6, 24, 'dark'),
    rect(419, 380, 6, 24, 'dark'),
    rect(346, 304, 48, 176),
    merlons(346, 394, 304, 12, 6),
    p('M352,480V424A18,18 0 0 1 388,424V480Z', 'void'),
  );

  // Fällgallret: stänger som börjar vid valvbågen
  const bars = [358, 364, 370, 376, 382]
    .map((x) => `M${x},${r1(424 - Math.sqrt(324 - (x - 370) ** 2) + 1)}V452`)
    .join('');
  const grille = part('galler', p(`${bars}M353.5,421H386.5M352,433H388M352,445H388`, 'line'));

  // Vallgraven i förgrunden
  let waves = '';
  for (const y of [511, 524, 537]) {
    for (let i = 0; i < 11; i += 1) {
      const x = 20 + i * 108 + rnd() * 50;
      if (x > 315 && x < 425) continue;
      waves += `M${r1(x)},${y}q6,-4 12,0t12,0t12,0`;
    }
  }
  let tufts = '';
  for (let i = 0; i < 26; i += 1) {
    const x = 14 + i * 46 + rnd() * 20;
    if (x > 322 && x < 418) continue;
    tufts += `M${r1(x)},566l-3,-8M${r1(x + 4)},566l0,-10M${r1(x + 8)},566l3,-8`;
  }
  const moat = part('grav', rect(-10, 498, 1220, 54, 'wash'), p(waves, 'water'), p('M0,566H1200', 'thin'), p(tufts, 'thin'));

  const bridge = part(
    'bro',
    p('M348,482H392L408,556H332Z'),
    p('M345.4,494H394.6M342.4,508H397.6M339,524H401M335.5,540H404.5', 'thin'),
    p('M350,404L334,552M390,404L406,552', 'line'),
  );

  return `<svg class="anatomy__svg" viewBox="0 0 1200 600" aria-hidden="true" focusable="false">${sky}${ground}${trees}${hall}${wall}${tinnar}${slits}${keep}${hang}${gate}${grille}${moat}${bridge}</svg>`;
};

const anatomyHtml = `            <div class="anatomy__stage">
              ${drawing()}
${delar
  .map(
    (del, i) =>
      `              <button type="button" class="anatomy__dot" data-part="${del.id}" aria-pressed="${i === 0}" aria-label="${i + 1}. ${esc(del.namn)}"><span aria-hidden="true">${i + 1}</span></button>`,
  )
  .join('\n')}
            </div>`;

const termsHtml = delar
  .map(
    (del, i) =>
      `              <li><button type="button" class="anatomy__pick" data-part="${del.id}" aria-pressed="${i === 0}"><b>${two(i + 1)}</b><span>${esc(del.namn)}</span></button></li>`,
  )
  .join('\n');

const detailHtml = `              <p class="anatomy__no" id="part-no">Del 1 av ${delar.length}</p>
              <h3 class="anatomy__term" id="part-term">${esc(delar[0].namn)}</h3>
              <p class="anatomy__eng" id="part-eng" lang="en">${esc(delar[0].eng)}</p>
              <p class="anatomy__text" id="part-text">${esc(delar[0].text)}</p>`;

/* ---------- Hjältebilden ---------- */
const hero = bilder.hero;
const heroWide = webpSize('images/hero-1920.webp');
const heroTall = webpSize('images/hero-portrait.webp');
const heroHtml = `          <picture>
            <source media="(orientation: portrait) and (width &lt;= 768px)" srcset="images/hero-portrait.webp" width="${heroTall[0]}" height="${heroTall[1]}">
            <img src="images/hero-1920.webp" srcset="images/hero-1280.webp 1280w, images/hero-1920.webp 1920w" sizes="100vw" alt="${esc(hero.alt)}" width="${heroWide[0]}" height="${heroWide[1]}" fetchpriority="high">
          </picture>`;
const heroCredit = `Kilchurn Castle vid Loch Awe. <a href="${esc(hero.sida)}" target="_blank" rel="noopener">${esc(credit('hero'))}</a>`;

/* ---------- Bildlistan ---------- */
const creditRow = (title, key) => {
  const b = bilder[key];
  const licence = b.licensUrl ? `<a href="${esc(b.licensUrl)}" target="_blank" rel="noopener">${esc(b.licens)}</a>` : esc(b.licens);
  return `              <li><strong>${esc(title)}</strong> · ${esc(b.upphov)} · ${licence} · <a href="${esc(b.sida)}" target="_blank" rel="noopener">Wikimedia Commons</a></li>`;
};
const creditsHtml = [creditRow('Hjältebilden (Kilchurn Castle)', 'hero'), ...borgar.map((borg) => creditRow(borg.namn, borg.id))].join('\n');

const sourcesHtml = borgar
  .map((borg) => `<a href="https://en.wikipedia.org/wiki/${borg.wiki}" target="_blank" rel="noopener">${esc(borg.namn)}</a>`)
  .join(', ');

/* ---------- Punkternas platser (CSS) ---------- */
const posCss = [
  ...borgar.map((borg) => {
    const pt = place(borg.lat, borg.lon);
    return `      .map__dot[data-id='${borg.id}'] { --x: ${pt.x}; --y: ${pt.y}; }`;
  }),
  ...SEAS.map((sea) => {
    const pt = place(sea.lat, sea.lon);
    return `      .map__sea[data-sea='${sea.id}'] { --x: ${pt.x}; --y: ${pt.y}; }`;
  }),
  ...delar.map((del) => `      .anatomy__dot[data-part='${del.id}'] { --x: ${r1(del.x / 12)}; --y: ${r1(del.y / 6)}; }`),
  `      .map__stage { --map-ratio: ${Math.round((karta.w / karta.h) * 1000) / 1000}; }`,
].join('\n');

/* ---------- js/data.js ---------- */
const data = {
  borgar: borgar.map((borg, i) => ({
    id: borg.id,
    nr: two(i + 1),
    namn: borg.namn,
    kort: borg.kort,
    trakt: borg.trakt,
    tid: borg.tid,
    taggar: borg.taggar,
    rad: borg.rad,
    text: borg.text,
    fakta: borg.fakta,
    wiki: `https://en.wikipedia.org/wiki/${borg.wiki}`,
    bild: {
      src: `images/borgar/${borg.id}-1280.webp`,
      matt: webpSize(`images/borgar/${borg.id}-1280.webp`),
      alt: bilder[borg.id].alt,
      fokus: `${Math.round(bilder[borg.id].fx * 100)}% ${Math.round(bilder[borg.id].fy * 100)}%`,
      kredit: credit(borg.id),
      sida: bilder[borg.id].sida,
    },
  })),
  delar: delar.map(({ id, namn, eng, text }) => ({ id, namn, eng, text })),
};
fs.mkdirSync(path.join(ROOT, 'js'), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, 'js', 'data.js'),
  `/* Skrivs av tools/build.cjs. Ändra i tools/borgar.cjs och bygg om. */\nwindow.ALBANY = Object.freeze(${JSON.stringify(data, null, 2)});\n`,
);

/* ---------- Skriv in i index.html ---------- */
const file = path.join(ROOT, 'index.html');
let html = fs.readFileSync(file, 'utf8');

const fill = (name, content, open = '<!--', close = '-->') => {
  const start = `${open} ${name}:start ${close}`;
  const end = `${open} ${name}:end ${close}`;
  const a = html.indexOf(start);
  const b = html.indexOf(end);
  if (a < 0 || b < 0 || b < a) stop(`Markörerna för "${name}" saknas i index.html`);
  if (html.indexOf(start, a + 1) >= 0) stop(`Markören "${name}" finns två gånger`);
  html = `${html.slice(0, a + start.length)}\n${content}\n${html.slice(html.lastIndexOf('\n', b) + 1)}`;
};

fill('pos', posCss, '/*', '*/');
fill('hjalte', heroHtml);
fill('hjaltekredit', `            ${heroCredit}`);
fill('antal', `              <dd>${borgar.length}</dd>`);
fill('borgar', cards);
fill('karta', mapHtml);
fill('ritning', anatomyHtml);
fill('del', detailHtml);
fill('ord', termsHtml);
fill('krediter', creditsHtml);
fill('kallor', `              ${sourcesHtml}`);

// Rensa blanksteg i radslut, så att html-validate är nöjd
html = html.replace(/[ \t]+$/gm, '');
fs.writeFileSync(file, html);

/* ---------- Kontroll: finns allt som sidan pekar på? ---------- */
const bare = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
const idsInPage = new Set([...bare.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const problems = [];
const seenIds = new Set();
for (const m of bare.matchAll(/\sid="([^"]+)"/g)) {
  if (seenIds.has(m[1])) problems.push(`id "${m[1]}" finns två gånger`);
  seenIds.add(m[1]);
}
const local = (url) => !/^(https?:|mailto:|tel:|data:)/.test(url);
for (const m of bare.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
  const url = m[1];
  if (!local(url)) continue;
  if (url.startsWith('#')) {
    const id = url.slice(1);
    if (id.startsWith('i-')) {
      if (!idsInPage.has(id)) problems.push(`Ikonen ${url} finns inte i ikonarket`);
    } else if (id.startsWith('borg=')) {
      if (!ids.has(id.slice(5))) problems.push(`Okänd borg i länken ${url}`);
    } else if (id && !idsInPage.has(id)) problems.push(`Ankaret ${url} finns inte`);
    continue;
  }
  if (!fs.existsSync(path.join(ROOT, url.split(/[?#]/)[0]))) problems.push(`Filen ${url} finns inte`);
}
for (const m of bare.matchAll(/\s(?:srcset|imagesrcset)="([^"]+)"/g)) {
  for (const candidate of m[1].split(',')) {
    const url = candidate.trim().split(/\s+/)[0];
    if (local(url) && !fs.existsSync(path.join(ROOT, url))) problems.push(`Bilden ${url} (srcset) finns inte`);
  }
}
if (problems.length) stop(`\n  - ${problems.join('\n  - ')}`);

console.log(`Byggt: ${borgar.length} borgar, ${delar.length} delar i ritningen, ${Object.keys(bilder).length} bilder. Alla länkar finns.`);

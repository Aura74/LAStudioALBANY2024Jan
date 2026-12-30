/* Albany – bildverktyget.

   Läser tools/bilder.json, hämtar bilderna från Wikimedia Commons (en gång, sedan
   ligger de i tools/.cache/), beskär och skriver WebP i images/. Skriver också
   tools/krediter.json, som build.cjs gör bildlistan av.

     cd tools
     npm install            (första gången: hämtar sharp)
     node bilder.cjs        hämtar det som saknas och skriver alla storlekar
     node bilder.cjs --ton  skriver om storlekarna från cachen, utan nätet

   Wikimedia stryper täta hämtningar. Verktyget ber därför bara om standardbredden
   1920 px, väntar 12 sekunder mellan filerna och slutar vid första 429-svaret. */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const CACHE = path.join(__dirname, '.cache');
const OUT = path.join(ROOT, 'images');
const UA = 'CastleSiteBuilder/1.0 (static demo site; node fetch)';
const OFFLINE = process.argv.includes('--ton');

const rows = JSON.parse(fs.readFileSync(path.join(__dirname, 'bilder.json'), 'utf8'));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const slug = (name) => name.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 80);
const clean = (html) => (html || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(path.join(OUT, 'borgar'), { recursive: true });

const fetchMeta = async () => {
  const file = path.join(CACHE, 'meta.json');
  const cached = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const missing = [...new Set(rows.map((row) => row.fil))].filter((name) => !cached[name]);
  if (!missing.length || OFFLINE) return cached;

  const url =
    'https://commons.wikimedia.org/w/api.php?format=json&action=query&prop=imageinfo' +
    '&iiprop=url|size|extmetadata&iiurlwidth=1920&titles=' +
    encodeURIComponent(missing.map((name) => `File:${name}`).join('|'));
  const text = await (await fetch(url, { headers: { 'User-Agent': UA } })).text();
  if (!text.startsWith('{')) throw new Error(`Commons svarade inte med JSON: ${text.slice(0, 120)}`);
  const data = JSON.parse(text);
  const renamed = Object.fromEntries((data.query.normalized || []).map((n) => [n.to, n.from]));

  for (const page of Object.values(data.query.pages)) {
    const info = page.imageinfo?.[0];
    const asked = (renamed[page.title] || page.title).replace(/^File:/, '');
    if (!info) {
      console.warn(`  Hittar inte filen på Commons: ${asked}`);
      continue;
    }
    const meta = info.extmetadata || {};
    cached[asked] = {
      w: info.width,
      h: info.height,
      thumb: info.thumburl,
      sida: info.descriptionurl,
      upphov: clean(meta.Artist?.value),
      licens: clean(meta.LicenseShortName?.value),
      licensUrl: meta.LicenseUrl?.value || '',
    };
  }
  fs.writeFileSync(file, JSON.stringify(cached, null, 1));
  return cached;
};

const fetchOriginals = async (meta) => {
  let first = true;
  for (const name of new Set(rows.map((row) => row.fil))) {
    const target = path.join(CACHE, `${slug(name)}.jpg`);
    if (fs.existsSync(target)) continue;
    if (OFFLINE) throw new Error(`Saknas i cachen: ${name}. Kör utan --ton.`);
    if (!meta[name]) throw new Error(`Ingen metadata för ${name}`);
    if (!first) await wait(12000);
    first = false;
    const response = await fetch(meta[name].thumb, { headers: { 'User-Agent': UA } });
    if (response.status === 429) throw new Error('Wikimedia svarade 429 (för många hämtningar). Vänta tio minuter och kör igen.');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 20000) throw new Error(`Ovanligt liten fil för ${name} (${bytes.length} byte)`);
    fs.writeFileSync(target, bytes);
    console.log(`  hämtad: ${name}`);
  }
};

/* Gemensam ton, så att tolv fotografers bilder håller ihop. "dampad" tar ned
   turistblå himlar lite mer. */
const grade = (image, ton) =>
  image.modulate({ saturation: ton === 'dampad' ? 0.78 : 0.9 }).linear(0.97, 4);

/* Beskär till ett visst format runt en fokuspunkt (0–1 av bredd och höjd) */
const cropBox = (w, h, ratio, fx, fy) => {
  let cw = w;
  let ch = Math.round(w / ratio);
  if (ch > h) {
    ch = h;
    cw = Math.round(h * ratio);
  }
  const left = Math.min(Math.max(Math.round(fx * w - cw / 2), 0), w - cw);
  const top = Math.min(Math.max(Math.round(fy * h - ch / 2), 0), h - ch);
  return { left, top, width: cw, height: ch };
};

const write = async (image, file, quality) => {
  const info = await image.webp({ quality, effort: 6 }).toFile(file);
  return Math.round(info.size / 1024);
};

(async () => {
  const meta = await fetchMeta();
  await fetchOriginals(meta);

  const credits = {};
  let total = 0;

  for (const row of rows) {
    const source = path.join(CACHE, `${slug(row.fil)}.jpg`);
    const { width: w, height: h } = await sharp(source).metadata();
    const fx = row.fx ?? 0.5;
    const fy = row.fy ?? 0.5;
    const info = meta[row.fil] || {};
    const sizes = [];

    if (row.typ === 'hjalte') {
      for (const width of [1920, 1280]) {
        sizes.push(await write(sharp(source).resize({ width: Math.min(width, w) }), path.join(OUT, `hero-${width}.webp`), 80));
      }
      // Stående beskärning för telefoner. Den översta delen (bara himmel) tas bort,
      // så att borgen hamnar i den övre halvan: där är det fritt mellan rubriken och texten.
      const tall = Math.round(h * 0.82);
      const wide = Math.round((tall * 9) / 16);
      const box = { left: Math.min(Math.max(Math.round(fx * w - wide / 2), 0), w - wide), top: h - tall, width: wide, height: tall };
      // Originalet är bara 2000 px brett, så utsnittet är smalare än en telefonskärm i full
      // upplösning. Förstoringen görs här, med skärpning: det blir tydligare än när webbläsaren
      // förstorar själv, men det tillför ingen detalj.
      sizes.push(
        await write(
          sharp(source).extract(box).resize({ width: 900, kernel: 'lanczos3' }).sharpen({ sigma: 0.8, m1: 0.6, m2: 1.2 }),
          path.join(OUT, 'hero-portrait.webp'),
          78,
        ),
      );
      // Delningsbild 1200 × 630
      const og = cropBox(w, h, 1200 / 630, fx, fy);
      await sharp(source).extract(og).resize({ width: 1200, height: 630 }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(OUT, 'og.jpg'));
    } else {
      // Kortens stående bild 4:5 i två bredder, och en hel bild till borgbladet
      const box = cropBox(w, h, 4 / 5, fx, fy);
      for (const width of [480, 800]) {
        sizes.push(
          await write(
            grade(sharp(source).extract(box).resize({ width: Math.min(width, box.width) }), row.ton),
            path.join(OUT, 'borgar', `${row.key}-${width}.webp`),
            80,
          ),
        );
      }
      sizes.push(
        await write(grade(sharp(source).resize({ width: Math.min(1280, w) }), row.ton), path.join(OUT, 'borgar', `${row.key}-1280.webp`), 78),
      );
    }

    total += sizes.reduce((sum, kb) => sum + kb, 0);
    credits[row.key] = {
      fil: row.fil,
      alt: row.alt,
      fx,
      fy,
      upphov: row.upphov || info.upphov || 'Okänd',
      licens: info.licens || '',
      licensUrl: info.licensUrl || '',
      sida: info.sida || '',
      original: `${info.w}×${info.h}`,
    };
    console.log(`  ${row.key.padEnd(13)} ${sizes.map((kb) => `${kb} kB`).join(' + ')}`);
  }

  fs.writeFileSync(path.join(__dirname, 'krediter.json'), `${JSON.stringify(credits, null, 2)}\n`);
  console.log(`Klart: ${rows.length} bilder, ${total} kB WebP. Kör nu: node tools/build.cjs`);
})().catch((error) => {
  console.error(`FEL: ${error.message}`);
  process.exit(1);
});

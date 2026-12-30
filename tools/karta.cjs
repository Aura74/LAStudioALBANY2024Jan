/* Albany – ritar om Natural Earth-konturer till två SVG-banor (Skottland + grannland).

   Körs bara om kartan ska ritas om:
     node tools/karta.cjs <sökväg till ne_10m_admin_0_map_units.geojson>

   Filen hämtas från https://github.com/nvkelso/natural-earth-vector (public domain).
   Resultatet sparas i tools/karta.json och läses av tools/build.cjs, som använder
   samma projektion för att placera borgarnas punkter. */

const fs = require('fs');
const path = require('path');

const src = process.argv[2];
if (!src) {
  console.error('Ange sökvägen till ne_10m_admin_0_map_units.geojson');
  process.exit(1);
}

// Kartans ram (grader) och storlek (SVG-enheter)
const FRAME = { west: -7.95, east: -1.55, south: 54.55, north: 58.78 };
const LAT0 = 56.7;
const H = 1000;
const K = H / (FRAME.north - FRAME.south);
const KX = K * Math.cos((LAT0 * Math.PI) / 180);
const W = Math.round((FRAME.east - FRAME.west) * KX);

const project = ([lon, lat]) => [(lon - FRAME.west) * KX, (FRAME.north - lat) * K];

// Klipp mot en ram som är lite större än bilden, så att klippkanterna hamnar utanför
const PAD = 30;
const BOX = { x0: -PAD, y0: -PAD, x1: W + PAD, y1: H + PAD };

const clipEdge = (points, inside, cross) => {
  const out = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const ain = inside(a);
    const bin = inside(b);
    if (ain && bin) out.push(b);
    else if (ain && !bin) out.push(cross(a, b));
    else if (!ain && bin) out.push(cross(a, b), b);
  }
  return out;
};
const atX = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
const atY = (y) => (a, b) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
const clip = (ring) => {
  let p = ring;
  p = clipEdge(p, (q) => q[0] >= BOX.x0, atX(BOX.x0));
  p = clipEdge(p, (q) => q[0] <= BOX.x1, atX(BOX.x1));
  p = clipEdge(p, (q) => q[1] >= BOX.y0, atY(BOX.y0));
  p = clipEdge(p, (q) => q[1] <= BOX.y1, atY(BOX.y1));
  return p;
};

// Douglas–Peucker på en öppen kedja
const simplifyLine = (pts, tol) => {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const [ax, ay] = pts[s];
    const [bx, by] = pts[e];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let worst = 0;
    let at = -1;
    for (let i = s + 1; i < e; i += 1) {
      const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / len;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > tol && at > 0) {
      keep[at] = 1;
      stack.push([s, at], [at, e]);
    }
  }
  return pts.filter((_, i) => keep[i]);
};

// En sluten ring delas vid punkten längst från starten: annars försvinner hela ringen
const simplifyRing = (ring, tol) => {
  let far = 0;
  let best = 0;
  for (let i = 1; i < ring.length; i += 1) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > best) {
      best = d;
      far = i;
    }
  }
  const a = simplifyLine(ring.slice(0, far + 1), tol);
  const b = simplifyLine(ring.slice(far).concat([ring[0]]), tol);
  return a.concat(b.slice(1, -1));
};

const area = (ring) => {
  let s = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    s += x0 * y1 - x1 * y0;
  }
  return Math.abs(s / 2);
};

const toPath = (rings) =>
  rings
    .map((r) => 'M' + r.map(([x, y]) => `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`).join('L') + 'Z')
    .join('');

const geo = JSON.parse(fs.readFileSync(src, 'utf8'));
const ringsOf = (names, tol, minArea) => {
  const rings = [];
  for (const f of geo.features) {
    if (!names.includes(f.properties.NAME)) continue;
    const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
    for (const poly of polys) {
      let ring = poly[0].map(project);
      if (!ring.some(([x, y]) => x > BOX.x0 && x < BOX.x1 && y > BOX.y0 && y < BOX.y1)) continue;
      ring = clip(ring);
      if (ring.length < 4) continue;
      ring = simplifyRing(ring, tol);
      if (ring.length < 4 || area(ring) < minArea) continue;
      rings.push(ring);
    }
  }
  return rings;
};

const land = ringsOf(['Scotland'], 0.7, 14);
const other = ringsOf(['England', 'N. Ireland', 'Ireland'], 1.2, 30);

const out = {
  frame: FRAME,
  lat0: LAT0,
  w: W,
  h: H,
  land: toPath(land),
  other: toPath(other),
};
fs.writeFileSync(path.join(__dirname, 'karta.json'), JSON.stringify(out));
console.log(`karta.json: ${W}×${H}, Skottland ${land.length} ringar (${out.land.length} tecken), grannland ${other.length} ringar (${out.other.length} tecken)`);

// tracks.js — the 8 GREEDLINE GP circuits: seeded spline loops, each with its own
// silhouette, palette and shortcut pads. Every track is generated from control radii,
// so the counted content in the HUD strip (8 tracks) is real, selectable content.

export const ROAD_HALF = 96; // half the road width in world pixels

// name, ground/kerb/asphalt palette, control-point radii (10 points around the loop),
// and the lateral offsets of its 6 boost pads. Radii are what make each lap feel different.
export const TRACKS = [
  { name: 'Verdant Loop',  sub: 'the learning lap',      ground: '#2e7d46', ground2: '#35924f', kerb: '#e33f4e', asphalt: '#3a3f4a', radii: [1, .92, 1.02, .9, .98, 1.04, .94, 1, .9, .99], pads: [-45, 40, 0, -40, 45, 0] },
  { name: 'Cinder Switch', sub: 'hairpins over ash',     ground: '#5a3b33', ground2: '#6b463b', kerb: '#ffb02e', asphalt: '#33302e', radii: [1.05, .78, 1.1, .72, 1.02, .8, 1.08, .76, .98, .86], pads: [40, -45, 45, -40, 0, 40] },
  { name: 'Tidepool Ring', sub: 'salt spray straights',  ground: '#1f6f7a', ground2: '#27838f', kerb: '#f4f1de', asphalt: '#3d4450', radii: [1.02, 1.0, .95, 1.06, .9, 1.0, 1.05, .93, 1.0, .97], pads: [0, 45, -45, 0, -45, 45] },
  { name: 'Dune Serpent',  sub: 'sand eats the greedy',  ground: '#c9a45c', ground2: '#d9b46c', kerb: '#7a4a21', asphalt: '#4a4238', radii: [1.08, .84, .96, .8, 1.1, .86, .94, 1.04, .82, .95], pads: [-40, 0, 45, -45, 40, -40] },
  { name: 'Frostbite Oval',sub: 'grip is a rumour',      ground: '#bcd9e8', ground2: '#cfe6f2', kerb: '#2e6fb7', asphalt: '#46525e', radii: [1.06, .98, 1.04, .96, 1.02, 1.06, .98, 1.04, .96, 1.0], pads: [45, -40, 0, 45, -45, 0] },
  { name: 'Neon Underpass',sub: 'midnight city sprint',  ground: '#1c1f3a', ground2: '#23264a', kerb: '#ff3fa4', asphalt: '#2b2e3d', radii: [.98, .82, 1.08, .86, .94, 1.1, .8, 1.0, .88, 1.04], pads: [0, -45, 40, 45, -40, 45] },
  { name: 'Orchard Bend',  sub: 'blossom and brakes',    ground: '#4a8f3c', ground2: '#57a347', kerb: '#f7e8c9', asphalt: '#3f4440', radii: [.94, 1.06, .84, 1.0, .9, 1.08, .86, .98, 1.02, .88], pads: [45, 45, -45, 0, 40, -45] },
  { name: 'Caldera Crown', sub: 'the final argument',    ground: '#402a2e', ground2: '#4e3338', kerb: '#ff7a1a', asphalt: '#2f2b30', radii: [1.1, .76, 1.04, .8, 1.12, .78, 1.0, .84, 1.06, .82], pads: [-45, 45, -40, 40, -45, 0] },
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Build the closed Catmull-Rom spline for a track definition: sampled centreline with
// tangents, normals, cumulative arc length, item-crate rows, boost pads and decoration.
export function buildTrack(def, index) {
  const ctrl = def.radii.map((r, i) => {
    const a = (i / def.radii.length) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * 640 * r, y: Math.sin(a) * 470 * r };
  });
  const pts = [];
  const N = 480;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * ctrl.length, k = Math.floor(t), f = t - k;
    const p0 = ctrl[(k + ctrl.length - 1) % ctrl.length], p1 = ctrl[k % ctrl.length];
    const p2 = ctrl[(k + 1) % ctrl.length], p3 = ctrl[(k + 2) % ctrl.length];
    const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    pts.push({ x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y) });
  }
  let len = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N];
    a.s = len; len += Math.hypot(b.x - a.x, b.y - a.y);
    const prev = pts[(i + N - 1) % N];
    const dx = b.x - prev.x, dy = b.y - prev.y, m = Math.hypot(dx, dy) || 1;
    a.tx = dx / m; a.ty = dy / m; a.nx = -a.ty; a.ny = a.tx; a.ang = Math.atan2(a.ty, a.tx);
  }
  const track = { def, index, pts, len, laps: 3 };
  // 10 rows of 3 item crates = 30 pickups a lap; 6 boost pads on the racing line's edge.
  track.crates = [];
  for (let row = 0; row < 10; row++) for (const lat of [-52, 0, 52]) {
    const p = pointAt(track, (0.055 + row * 0.096) * len, lat);
    track.crates.push({ x: p.x, y: p.y, lat, cool: 0, phase: (row * 3 + lat) * 0.7 });
  }
  track.pads = def.pads.map((lat, i) => {
    const s = (i + 0.42) / def.pads.length * len, p = pointAt(track, s, lat);
    return { x: p.x, y: p.y, ang: p.ang, s, lat };
  });
  // Seeded decoration kept clear of the road: trees, rocks, lamps, flower dots.
  const rnd = mulberry(1234 + index * 777);
  track.deco = [];
  for (let i = 0; i < 260 && track.deco.length < 150; i++) {
    const x = (rnd() - 0.5) * 1900, y = (rnd() - 0.5) * 1500;
    let clear = true;
    for (let j = 0; j < N; j += 8) { const p = pts[j]; if ((p.x - x) ** 2 + (p.y - y) ** 2 < (ROAD_HALF + 55) ** 2) { clear = false; break; } }
    if (clear) track.deco.push({ x, y, kind: rnd() < 0.55 ? 'tree' : rnd() < 0.6 ? 'rock' : 'lamp', r: 12 + rnd() * 22, hue: rnd() });
  }
  return track;
}

// Position + heading at arc length s (wraps) and lateral offset from the centreline.
export function pointAt(track, s, lat = 0) {
  const N = track.pts.length;
  const wrapped = ((s % track.len) + track.len) % track.len;
  let lo = 0, hi = N - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (track.pts[mid].s <= wrapped) lo = mid; else hi = mid - 1; }
  const a = track.pts[lo], b = track.pts[(lo + 1) % N];
  const seg = ((b.s - a.s + track.len) % track.len) || 1;
  const f = Math.min(1, (wrapped - a.s) / seg);
  const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
  return { x: x + a.nx * lat, y: y + a.ny * lat, ang: a.ang, nx: a.nx, ny: a.ny, idx: lo };
}

// Nearest centreline sample to (x,y), searching a window around the kart's last index
// so progress tracking stays cheap and never teleports across the loop.
export function nearestOnTrack(track, x, y, hintIdx) {
  const N = track.pts.length;
  let best = hintIdx, bestD = Infinity;
  for (let o = -46; o <= 46; o++) {
    const i = (hintIdx + o + N) % N, p = track.pts[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = track.pts[best];
  const lat = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { idx: best, s: p.s, lat, dist: Math.sqrt(bestD) };
}

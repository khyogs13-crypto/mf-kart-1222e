// hud.js — the readable-at-a-glance layer: counted-content strip, position/lap panel,
// live standings with gaps, minimap, speedometer and the priced FIRE-or-HOLD fork panel
// that states the game's dilemma in numbers on every frame.

import { itemById, GREED_BONUS, ECHO_POWER } from './items.js';
import { TRACKS } from './tracks.js';

export const COUNT_STRIP = '8 TRACKS · 12 KARTS · 9 ITEMS · 11 RIVALS · 3 LAPS';
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(13,16,32,0.82)'; ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 800) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

export function drawCountStrip(ctx, W) {
  const label = COUNT_STRIP;
  ctx.font = '900 21px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 44;
  const x = (W - w) / 2;
  ctx.fillStyle = '#ffd02e'; ctx.strokeStyle = '#14161f'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, 12, w, 38, 19); ctx.fill(); ctx.stroke();
  text(ctx, label, W / 2, 32, 21, '#14161f', 'center', 900);
}

function drawPositionLap(ctx, G) {
  const p = G.player;
  panel(ctx, 16, 62, 196, 112);
  text(ctx, 'POSITION', 34, 84, 14, '#9fb4ff');
  text(ctx, `${ordinal(p.position)}`, 32, 122, 52, '#ffd02e', 'left', 900);
  text(ctx, `/ 12`, 128, 130, 24, '#f4f1de', 'left', 900);
  text(ctx, `LAP ${p.lap} / ${G.track.laps}`, 34, 148, 20, '#5ce8a8', 'left', 900);
  const t = G.raceTime, mm = Math.floor(t / 60), ss = (t % 60).toFixed(1).padStart(4, '0');
  text(ctx, `${mm}:${ss}`, 196, 148, 17, '#c9d4ff', 'right');
  // Lap progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.roundRect(34, 164, 160, 5, 2.5); ctx.fill();
  ctx.fillStyle = '#5ce8a8'; ctx.beginPath(); ctx.roundRect(34, 164, 160 * Math.min(1, Math.max(0, (p.prog % G.track.len) / G.track.len)), 5, 2.5); ctx.fill();
}

function drawStandings(ctx, G, W) {
  const rows = G.standings.slice(0, 5);
  if (!rows.includes(G.player)) rows.push(G.player);
  const h = 34 + rows.length * 27;
  panel(ctx, W - 236, 62, 220, h);
  text(ctx, 'STANDINGS', W - 218, 82, 14, '#9fb4ff');
  rows.forEach((k, i) => {
    const y = 108 + i * 27;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,208,46,0.22)'; ctx.beginPath(); ctx.roundRect(W - 228, y - 12, 204, 24, 7); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(W - 208, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${k.position}. ${k.name}`, W - 192, y, 16.5, k.isPlayer ? '#ffd02e' : '#f4f1de', 'left', 900);
    const gap = k.finished ? 'FIN' : k === G.standings[0] ? 'LEADER' : `+${((G.standings[0].prog - k.prog) / 430).toFixed(1)}s`;
    text(ctx, gap, W - 34, y, 14.5, '#c9d4ff', 'right');
    if (k.item) text(ctx, itemById(k.item).icon, W - 92, y, 15, itemById(k.item).color, 'center', 900);
  });
}

function drawMinimap(ctx, G, H) {
  const w = 216, h = 158, x = 16, y = H - h - 16;
  panel(ctx, x, y, w, h);
  text(ctx, G.track.def.name.toUpperCase(), x + 14, y + 18, 13.5, '#9fb4ff');
  const sx = (w - 28) / 1500, sy = (h - 48) / 1120, cx = x + w / 2, cy = y + h / 2 + 12;
  ctx.strokeStyle = 'rgba(244,241,222,0.85)'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  G.track.pts.forEach((p, i) => { if (i % 4 === 0) { const px = cx + p.x * sx, py = cy + p.y * sy; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } });
  ctx.closePath(); ctx.stroke();
  for (const k of G.karts) {
    ctx.fillStyle = k.color; ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)'; ctx.lineWidth = k.isPlayer ? 2.5 : 1;
    ctx.beginPath(); ctx.arc(cx + k.x * sx, cy + k.y * sy, k.isPlayer ? 6 : 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

// The fork, priced: holding pays, firing arms the kart behind at 150%.
function drawForkPanel(ctx, G, W, H) {
  const p = G.player, w = 412, h = 128, x = W - w - 16, y = H - h - 16;
  panel(ctx, x, y, w, h, 16);
  const behind = G.standings[p.position] || null; // position is 1-based: next index is behind
  if (p.item) {
    const it = itemById(p.item);
    ctx.fillStyle = 'rgba(16,18,32,0.95)'; ctx.strokeStyle = it.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 46, y + 46, 31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, it.icon, x + 46, y + 47, 32, it.color, 'center', 900);
    text(ctx, it.name.toUpperCase() + (p.itemPower > 1 ? ' @150%' : ''), x + 92, y + 32, 21, '#ffffff', 'left', 900);
    text(ctx, it.desc, x + 92, y + 56, 14.5, '#c9d4ff');
    ctx.fillStyle = 'rgba(92,232,168,0.18)'; ctx.beginPath(); ctx.roundRect(x + 14, y + 82, 186, 34, 9); ctx.fill();
    text(ctx, `HOLD  +${Math.round(GREED_BONUS * 100)}% SPEED`, x + 107, y + 100, 16, '#5ce8a8', 'center', 900);
    ctx.fillStyle = 'rgba(255,63,110,0.20)'; ctx.beginPath(); ctx.roundRect(x + 208, y + 82, 190, 34, 9); ctx.fill();
    text(ctx, behind ? `FIRE → ARMS ${behind.name} @${Math.round(ECHO_POWER * 100)}%` : 'FIRE — NOBODY BEHIND', x + 303, y + 100, 15, '#ff8fab', 'center', 900);
  } else {
    text(ctx, 'NO ITEM — GREED BONUS OFF', x + 22, y + 34, 19, '#f4f1de', 'left', 900);
    text(ctx, 'Grab a golden ? crate: holding pays +12% speed.', x + 22, y + 62, 15, '#c9d4ff');
    text(ctx, 'Firing arms the kart behind you at 150%.', x + 22, y + 86, 15, '#ff8fab');
    text(ctx, 'SPACE fire · SHIFT drift · WASD drive', x + 22, y + 110, 13.5, '#9fb4ff');
  }
}

function drawSpeed(ctx, G, W, H) {
  const p = G.player, kmh = Math.round(Math.abs(p.speed) * 0.36);
  const w = 300, x = (W - w) / 2, y = H - 58;
  panel(ctx, x, y, w, 44, 22);
  const frac = Math.min(1, Math.abs(p.speed) / 640);
  ctx.fillStyle = p.boost > 0 ? '#ff7a1a' : '#37c8ff';
  ctx.beginPath(); ctx.roundRect(x + 8, y + 28, (w - 16) * frac, 8, 4); ctx.fill();
  text(ctx, `${kmh} km/h`, W / 2 - 62, y + 16, 19, '#ffffff', 'center', 900);
  if (p.item) text(ctx, 'GREED +12%', W / 2 + 62, y + 16, 16, '#5ce8a8', 'center', 900);
  else if (p.boost > 0) text(ctx, 'BOOST!', W / 2 + 62, y + 16, 16, '#ff7a1a', 'center', 900);
  else if (p.offroad) text(ctx, 'OFF-ROAD!', W / 2 + 62, y + 16, 16, '#ffb02e', 'center', 900);
}

export function drawBanner(ctx, G, W) {
  if (!G.bannerText || G.bannerTimer <= 0) return;
  let size = 30;
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  while (ctx.measureText(G.bannerText).width > 640 && size > 17) { size -= 2; ctx.font = `900 ${size}px system-ui, sans-serif`; }
  const w = ctx.measureText(G.bannerText).width + 56;
  const a = Math.min(1, G.bannerTimer / 0.35);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(13,16,32,0.88)'; ctx.strokeStyle = G.bannerColor; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect((W - w) / 2, 62, w, 50, 14); ctx.fill(); ctx.stroke();
  text(ctx, G.bannerText, W / 2, 88, size, G.bannerColor, 'center', 900);
  ctx.globalAlpha = 1;
}

export function drawRaceHud(ctx, G, W, H) {
  drawCountStrip(ctx, W);
  drawPositionLap(ctx, G);
  drawStandings(ctx, G, W);
  drawMinimap(ctx, G, H);
  drawForkPanel(ctx, G, W, H);
  drawSpeed(ctx, G, W, H);
  drawBanner(ctx, G, W);
  if (G.forkCard > 0 && G.player.item) drawForkCard(ctx, G, W, H);
}

// First-pickup tutorial card: the dilemma, spelled out with both prices.
function drawForkCard(ctx, G, W, H) {
  const p = G.player, it = itemById(p.item);
  const behind = G.standings[p.position] || null;
  const w = 640, h = 196, x = (W - w) / 2, y = 132;
  panel(ctx, x, y, w, h, 20);
  text(ctx, `YOU HOLD THE ${it.name.toUpperCase()} — FIRE OR HOLD?`, W / 2, y + 34, 25, '#ffd02e', 'center', 900);
  ctx.fillStyle = 'rgba(92,232,168,0.16)'; ctx.beginPath(); ctx.roundRect(x + 24, y + 62, 286, 104, 14); ctx.fill();
  text(ctx, 'HOLD IT', x + 167, y + 88, 22, '#5ce8a8', 'center', 900);
  text(ctx, '+12% top speed while carried', x + 167, y + 118, 16.5, '#f4f1de', 'center');
  text(ctx, 'greed pays — until you need it', x + 167, y + 142, 15, '#c9d4ff', 'center');
  ctx.fillStyle = 'rgba(255,63,110,0.16)'; ctx.beginPath(); ctx.roundRect(x + 330, y + 62, 286, 104, 14); ctx.fill();
  text(ctx, 'SPACE — FIRE IT', x + 473, y + 88, 22, '#ff8fab', 'center', 900);
  text(ctx, behind ? `arms ${behind.name} behind you` : 'nobody behind to arm', x + 473, y + 118, 16.5, '#f4f1de', 'center');
  text(ctx, `same item, 150% power, pointed at you`, x + 473, y + 142, 15, '#c9d4ff', 'center');
}

export function drawCountdown(ctx, G, W, H) {
  drawCountStrip(ctx, W);
  const n = Math.ceil(G.countdown);
  const label = G.countdown > 0.25 ? String(Math.max(1, n)) : 'GO!';
  ctx.fillStyle = 'rgba(10,12,24,0.35)'; ctx.fillRect(0, 0, W, H);
  text(ctx, `${G.track.def.name.toUpperCase()} — ${G.track.def.sub}`, W / 2, 108, 27, '#f4f1de', 'center', 900);
  text(ctx, '12 KARTS ON THE GRID · 3 LAPS · HOLD FOR +12%, FIRE AND ARM THE KART BEHIND', W / 2, 142, 17, '#ffd02e', 'center', 900);
  ctx.font = '900 118px system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = '#14161f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeText(label, W / 2, 252);
  ctx.fillStyle = label === 'GO!' ? '#5ce8a8' : '#ffd02e';
  ctx.fillText(label, W / 2, 252);
  text(ctx, 'WASD / arrows drive · SHIFT drift · SPACE fire item · hold mouse to steer', W / 2, H - 44, 18, '#f4f1de', 'center');
}

export function drawTitle(ctx, G, W, H) {
  ctx.fillStyle = 'rgba(9,11,26,0.58)'; ctx.fillRect(0, 0, W, H);
  drawCountStrip(ctx, W);
  text(ctx, 'GREEDLINE GP', W / 2, 128, 86, '#ffd02e', 'center', 900);
  text(ctx, 'Hold your item for +12% speed — or fire it and arm the kart behind you at 150%.', W / 2, 184, 23, '#f4f1de', 'center', 800);
  // Track picker.
  const def = TRACKS[G.trackIndex];
  panel(ctx, W / 2 - 330, 224, 660, 118, 18);
  text(ctx, `◀  TRACK ${G.trackIndex + 1}/8: ${def.name.toUpperCase()}  ▶`, W / 2, 258, 30, '#ffffff', 'center', 900);
  text(ctx, `${def.sub} · 3 laps · 30 item crates · 6 boost pads`, W / 2, 292, 18, '#c9d4ff', 'center');
  text(ctx, '← → choose track', W / 2, 320, 15, '#9fb4ff', 'center');
  // Start button (mouse target registered on G).
  const bx = W / 2 - 170, by = 372, bw = 340, bh = 72;
  G.startButton = { x: bx, y: by, w: bw, h: bh };
  ctx.fillStyle = '#ff3f6e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();
  text(ctx, '▶  START RACE', W / 2, by + bh / 2 + 1, 34, '#ffffff', 'center', 900);
  text(ctx, 'WASD / arrows drive · SHIFT drift for boost · SPACE fire · hold mouse to steer · M mute', W / 2, 492, 18.5, '#f4f1de', 'center');
  text(ctx, '9 items: Ember Boost · Seeker Dart · Oil Bloom · Aegis Bubble · Frost Fan · Magnet Hook · Gust Wing · Pilfer Hook · Rebound Orb', W / 2, 528, 15.5, '#c9d4ff', 'center');
  text(ctx, 'demo race running behind this menu — press ENTER or click START', W / 2, 562, 15, '#9fb4ff', 'center');
}

export function drawFinish(ctx, G, W, H) {
  drawRaceHud(ctx, G, W, H);
  const p = G.player;
  const w = 470, h = 452, x = W / 2 - w / 2, y = 128;
  panel(ctx, x, y, w, h, 22);
  const headline = p.position === 1 ? '★ 1st — YOU WIN! ★' : `${ordinal(p.position)} PLACE`;
  text(ctx, headline, W / 2, y + 46, 42, p.position === 1 ? '#ffd02e' : '#f4f1de', 'center', 900);
  text(ctx, `${G.track.def.name} · 3 laps · greed ${G.greedSeconds.toFixed(0)}s held · ${G.echoesArmed} echoes armed`, W / 2, y + 84, 16, '#c9d4ff', 'center');
  G.standings.forEach((k, i) => {
    const ry = y + 118 + i * 25;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,208,46,0.22)'; ctx.beginPath(); ctx.roundRect(x + 18, ry - 12, w - 36, 24, 7); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(x + 44, ry, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${k.name}`, x + 64, ry, 17, k.isPlayer ? '#ffd02e' : '#f4f1de', 'left', 900);
    const t = k.finishTime ? `${Math.floor(k.finishTime / 60)}:${(k.finishTime % 60).toFixed(1).padStart(4, '0')}` : 'racing…';
    text(ctx, t, x + w - 34, ry, 16, '#c9d4ff', 'right');
  });
  text(ctx, 'ENTER race again · T title · ← → next track', W / 2, y + h - 26, 16.5, '#9fb4ff', 'center');
}

// render.js — the world: themed ground, kerbed asphalt spline, checkered finish line,
// item crates, boost pads, slicks, projectiles and 12 distinct top-down karts with
// drivers, spoilers, held-item bubbles and name tags. Canvas 2D, no image assets.

import { ROAD_HALF, pointAt } from './tracks.js';
import { itemById } from './items.js';

function tracePath(ctx, track) {
  ctx.beginPath();
  track.pts.forEach((p, i) => { if (i % 2 === 0) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); } });
  ctx.closePath();
}

export function drawWorld(ctx, G) {
  const { track } = G, def = track.def;
  // Ground with mowing stripes.
  ctx.fillStyle = def.ground; ctx.fillRect(G.view.x, G.view.y, G.view.w, G.view.h);
  ctx.fillStyle = def.ground2;
  const stripe = 150, x0 = Math.floor(G.view.x / stripe) * stripe;
  for (let x = x0; x < G.view.x + G.view.w; x += stripe * 2) ctx.fillRect(x, G.view.y, stripe, G.view.h);
  // Decoration.
  for (const d of track.deco) {
    if (d.x < G.view.x - 80 || d.x > G.view.x + G.view.w + 80 || d.y < G.view.y - 80 || d.y > G.view.y + G.view.h + 80) continue;
    if (d.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(d.x + 7, d.y + 9, d.r, d.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.hue < 0.5 ? '#1e5c33' : '#27784a';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.hue < 0.5 ? '#2e7d46' : '#35924f';
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.28, d.y - d.r * 0.3, d.r * 0.66, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'rock') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(d.x + 5, d.y + 6, d.r * 0.8, d.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8b93a1'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#aab3c2'; ctx.beginPath(); ctx.arc(d.x - d.r * 0.2, d.y - d.r * 0.22, d.r * 0.42, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ffd02e'; ctx.beginPath(); ctx.arc(d.x, d.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,208,46,0.25)'; ctx.beginPath(); ctx.arc(d.x, d.y, 15, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Road: kerb, white edge, asphalt, sheen, dashed centreline.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePath(ctx, track); ctx.strokeStyle = def.kerb; ctx.lineWidth = ROAD_HALF * 2 + 30; ctx.stroke();
  tracePath(ctx, track); ctx.strokeStyle = '#f4f1de'; ctx.lineWidth = ROAD_HALF * 2 + 14; ctx.stroke();
  tracePath(ctx, track); ctx.strokeStyle = def.asphalt; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
  tracePath(ctx, track); ctx.strokeStyle = 'rgba(255,255,255,0.055)'; ctx.lineWidth = ROAD_HALF * 1.25; ctx.stroke();
  tracePath(ctx, track); ctx.strokeStyle = 'rgba(244,241,222,0.65)'; ctx.lineWidth = 5;
  ctx.setLineDash([34, 30]); ctx.stroke(); ctx.setLineDash([]);
  // Direction chevrons.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 16; i++) {
    const p = pointAt(track, (i / 16) * track.len + 60, 0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -30); ctx.lineTo(-4, 0); ctx.lineTo(-14, 30); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawFinishLine(ctx, G);
  // Boost pads: glowing chevron strips you aim for.
  for (const pad of track.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.ang);
    ctx.fillStyle = 'rgba(55,200,255,0.85)';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(20 + i * 24, 0); ctx.lineTo(-8 + i * 24, -30); ctx.lineTo(2 + i * 24, 0); ctx.lineTo(-8 + i * 24, 30); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Slicks.
  for (const s of G.slicks) {
    ctx.fillStyle = 'rgba(40,26,80,0.82)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.72, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(160,120,255,0.5)'; ctx.beginPath(); ctx.ellipse(s.x - 8, s.y - 6, s.r * 0.45, s.r * 0.28, 0.6, 0, Math.PI * 2); ctx.fill();
  }
  // Item crates: floating spinning diamonds with a ? — the pickups the fork is about.
  for (const c of track.crates) {
    if (c.cool > 0) continue;
    const bob = Math.sin(G.time * 3 + c.phase) * 5, spin = G.time * 2.2 + c.phase;
    ctx.save(); ctx.translate(c.x, c.y + bob); ctx.rotate(spin);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-19, 12 - bob, 38, 10);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#ffe97a'); grad.addColorStop(0.55, '#ffb02e'); grad.addColorStop(1, '#ff7a1a');
    ctx.fillStyle = grad; ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(21, 0); ctx.lineTo(0, 27); ctx.lineTo(-21, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#4a2400'; ctx.font = '900 27px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', c.x, c.y + bob + 1);
  }
  // Projectiles.
  for (const p of G.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    if (p.kind === 'seeker') {
      ctx.fillStyle = '#ff3f6e'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -9); ctx.lineTo(-6, 0); ctx.lineTo(-12, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd02e'; ctx.beginPath(); ctx.arc(6, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#f4f1de'; ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFinishLine(ctx, G) {
  const p = pointAt(G.track, 0, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  const cols = 8, cell = (ROAD_HALF * 2) / cols;
  for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14161f' : '#f4f1de';
    ctx.fillRect(-cell / 2 + r * cell * 0.62, -ROAD_HALF + c * cell, cell * 0.62, cell);
  }
  // Gantry posts + banner.
  ctx.fillStyle = '#23264a';
  ctx.fillRect(-9, -ROAD_HALF - 34, 18, 40); ctx.fillRect(-9, ROAD_HALF - 6, 18, 40);
  ctx.restore();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  ctx.fillStyle = 'rgba(20,22,31,0.9)';
  ctx.beginPath(); ctx.roundRect(-19, -ROAD_HALF - 36, 38, ROAD_HALF * 2 + 72, 9); ctx.fill();
  ctx.strokeStyle = '#ffd02e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffd02e'; ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ GREEDLINE GP ★', 0, 1);
  ctx.restore();
}

// One kart, drawn nose-up along its heading: wheels, body, driver helmet, spoiler,
// number roundel, shield bubble, spin stars and the held-item bubble that sells the fork.
export function drawKart(ctx, G, kart) {
  const hopLift = kart.hop > 0 ? Math.sin(Math.min(1, kart.hop) * Math.PI) * 16 : 0;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 19, kart.ang, 0, Math.PI * 2); ctx.fill();
  if (kart.isPlayer) {
    ctx.strokeStyle = 'rgba(255,208,46,0.9)'; ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -G.time * 40;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.rotate(kart.ang);
  ctx.translate(0, -hopLift * 0.4);
  const squash = 1 + hopLift / 90; ctx.scale(squash, squash);
  // Wheels.
  ctx.fillStyle = '#14161f';
  for (const [wx, wy] of [[15, -19], [15, 19], [-16, -20], [-16, 20]]) {
    ctx.beginPath(); ctx.roundRect(wx - 8, wy - 5.5, 16, 11, 4); ctx.fill();
  }
  // Body.
  const grad = ctx.createLinearGradient(-26, 0, 30, 0);
  grad.addColorStop(0, kart.color); grad.addColorStop(1, kart.trim === '#ffffff' ? kart.color : kart.trim);
  ctx.fillStyle = grad; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(31, 0); ctx.quadraticCurveTo(28, -15, 8, -17); ctx.lineTo(-14, -17);
  ctx.quadraticCurveTo(-27, -16, -27, 0); ctx.quadraticCurveTo(-27, 16, -14, 17);
  ctx.lineTo(8, 17); ctx.quadraticCurveTo(28, 15, 31, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Nose stripe + side pods.
  ctx.fillStyle = kart.trim; ctx.fillRect(8, -4.5, 21, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-12, -17, 18, 6); ctx.fillRect(-12, 11, 18, 6);
  // Spoiler.
  ctx.fillStyle = kart.trim; ctx.beginPath(); ctx.roundRect(-31, -21, 8, 42, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
  // Seat + driver helmet with visor.
  ctx.fillStyle = '#23264a'; ctx.beginPath(); ctx.arc(-4, 0, 12.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(-3, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14161f'; ctx.beginPath(); ctx.arc(1.5, 0, 6.4, -1.15, 1.15); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-3, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  // Number roundel on the nose.
  ctx.fillStyle = '#f4f1de'; ctx.beginPath(); ctx.arc(19, 0, 7.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14161f'; ctx.font = '900 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.idx + 1), 19, 0.5);
  ctx.restore();

  // Shield bubble.
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(55,200,255,0.85)'; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(55,200,255,0.13)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40 + Math.sin(G.time * 6) * 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // Chill tint.
  if (kart.chill > 0) {
    ctx.fillStyle = 'rgba(174,233,255,0.35)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 33, 0, Math.PI * 2); ctx.fill();
  }
  // Spin stars.
  if (kart.spin > 0) {
    ctx.fillStyle = '#ffd02e'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = G.time * 9 + (i / 3) * Math.PI * 2;
      ctx.fillText('★', kart.x + Math.cos(a) * 24, kart.y - 26 + Math.sin(a) * 7);
    }
  }
  // Held-item bubble: what they're holding is public information — read the field.
  if (kart.item) {
    const it = itemById(kart.item), by = kart.y - 46 + Math.sin(G.time * 4 + kart.idx) * 2.5;
    ctx.fillStyle = 'rgba(16,18,32,0.9)'; ctx.strokeStyle = it.color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(kart.x, by, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = it.color; ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.icon, kart.x, by + 1);
    if (kart.itemPower > 1) {
      ctx.fillStyle = '#ff3f6e'; ctx.font = '900 11px system-ui, sans-serif';
      ctx.fillText('150%', kart.x + 21, by - 11);
    }
  }
  // Name tag.
  ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = kart.isPlayer ? '▼ YOU' : kart.name;
  ctx.fillStyle = 'rgba(10,12,24,0.62)';
  const w = ctx.measureText(label).width + 12;
  ctx.beginPath(); ctx.roundRect(kart.x - w / 2, kart.y + 27, w, 18, 9); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#ffd02e' : '#f4f1de';
  ctx.fillText(label, kart.x, kart.y + 36.5);
}

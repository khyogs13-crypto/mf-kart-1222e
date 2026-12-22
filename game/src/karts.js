// karts.js — the 12-kart field (you + 11 named rivals), arcade drift physics with a
// fixed timestep, and rival AI that follows the racing line, drifts the hairpins,
// grabs crates and fires items — knowing firing arms the kart behind them too.

import { pointAt, nearestOnTrack, ROAD_HALF } from './tracks.js';
import { GREED_BONUS } from './items.js';

export const ROSTER = [
  { name: 'YOU',   color: '#ffd02e', trim: '#1c1f3a', skill: 1.0 },
  { name: 'VEX',   color: '#ff3f6e', trim: '#ffffff', skill: 1.015 },
  { name: 'MIRA',  color: '#37c8ff', trim: '#0b2a3a', skill: 1.005 },
  { name: 'ORLO',  color: '#ff7a1a', trim: '#3a1c00', skill: 0.995 },
  { name: 'PIPPA', color: '#5ce8a8', trim: '#06351f', skill: 0.99 },
  { name: 'DANTE', color: '#8a5cff', trim: '#ffffff', skill: 0.985 },
  { name: 'SUKI',  color: '#ff9ed2', trim: '#4a1030', skill: 0.98 },
  { name: 'BRUNO', color: '#e33f4e', trim: '#ffe9b0', skill: 0.975 },
  { name: 'WREN',  color: '#f4f1de', trim: '#2e7d46', skill: 0.97 },
  { name: 'KOBO',  color: '#2e9e8f', trim: '#ffffff', skill: 0.965 },
  { name: 'LUX',   color: '#c0c8ff', trim: '#23264a', skill: 0.96 },
  { name: 'TILDA', color: '#b5651d', trim: '#ffe9b0', skill: 0.955 },
];

export function makeKart(rosterIdx, gridSlot, track) {
  const row = Math.floor(gridSlot / 2), col = gridSlot % 2;
  const s = -46 - row * 74, lat = col === 0 ? -46 : 46;
  const p = pointAt(track, s, lat);
  return {
    ...ROSTER[rosterIdx], idx: rosterIdx, isPlayer: rosterIdx === 0,
    x: p.x, y: p.y, ang: p.ang, vx: 0, vy: 0, speed: 0,
    sIdx: p.idx, prog: s, lap: 1, position: gridSlot + 1,
    item: null, itemPower: 1, itemTimer: 0,
    boost: 0, shield: 0, chill: 0, hop: 0, spin: 0, spinDir: 1,
    drift: 0, driftCharge: 0, offroad: false, finished: false, finishTime: 0,
    latTarget: lat, latTimer: Math.random() * 3, wobble: Math.random() * 9,
    bestLap: 0, lapStart: 0,
  };
}

// Top speed right now, with every priced modifier visible: the +12% greed bonus for
// holding an item, boost, frost chill, off-road drag and mild rubber-banding.
export function topSpeedOf(G, kart) {
  let top = 438 * kart.skill;
  if (kart.item) top *= 1 + GREED_BONUS;              // GREED: holding pays +12%
  if (kart.boost > 0) top *= 1.38;
  if (kart.chill > 0) top *= 0.55;                    // Frost Fan: −45%
  if (kart.offroad && kart.hop <= 0) top *= 0.52;
  if (!kart.isPlayer && G.player && !G.demo) {         // gentle catch-up, capped ±4%
    const gap = kart.prog - G.player.prog;
    top *= gap < -900 ? 1.04 : gap > 900 ? 0.97 : 1;
  }
  return top;
}

// One fixed 1/60 step of kart physics. ctrl = {steer:-1..1, throttle:0..1, brake, drift}
export function stepKart(G, kart, ctrl, dt) {
  for (const k of ['boost', 'shield', 'chill', 'hop']) kart[k] = Math.max(0, kart[k] - dt);
  const near = nearestOnTrack(G.track, kart.x, kart.y, kart.sIdx);
  kart.sIdx = near.idx;
  const prevS = kart._s ?? near.s;
  let ds = near.s - prevS;
  if (ds > G.track.len / 2) ds -= G.track.len; else if (ds < -G.track.len / 2) ds += G.track.len;
  if (G.state === 'race' || G.state === 'finish') kart.prog += ds;
  kart._s = near.s; kart.lat = near.lat;
  kart.offroad = Math.abs(near.lat) > ROAD_HALF;

  if (kart.spin > 0) {
    kart.spin -= dt; kart.ang += kart.spinDir * 11 * dt;
    kart.vx *= 0.94; kart.vy *= 0.94;
  } else {
    const fwdSpeed = kart.vx * Math.cos(kart.ang) + kart.vy * Math.sin(kart.ang);
    const turnBase = ctrl.drift ? 3.1 : 2.25;
    const speedFactor = Math.min(1, Math.abs(fwdSpeed) / 190 + 0.12);
    kart.ang += ctrl.steer * turnBase * speedFactor * dt * (fwdSpeed < -8 ? -1 : 1);
    // Drift charge: hold drift through a corner, release for a boost tier.
    if (ctrl.drift && Math.abs(ctrl.steer) > 0.25 && fwdSpeed > 210) {
      kart.drift = Math.sign(ctrl.steer); kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
      G.fx.smoke(kart);
    } else {
      if (kart.driftCharge > 0.65 && !kart.finished) {
        kart.boost = Math.max(kart.boost, kart.driftCharge > 1.25 ? 1.15 : 0.65);
        if (kart.isPlayer) G.sfx.boost();
      }
      kart.drift = 0; kart.driftCharge = 0;
    }
    const top = topSpeedOf(G, kart);
    const engine = ctrl.throttle * (kart.boost > 0 ? 560 : 385) * (fwdSpeed > top ? 0 : 1);
    kart.vx += Math.cos(kart.ang) * engine * dt;
    kart.vy += Math.sin(kart.ang) * engine * dt;
    if (ctrl.brake) { kart.vx -= Math.cos(kart.ang) * 520 * dt; kart.vy -= Math.sin(kart.ang) * 520 * dt; }
    // Grip: kill lateral velocity — less while drifting, so the kart slides with intent.
    const fx = Math.cos(kart.ang), fy = Math.sin(kart.ang);
    const fwd = kart.vx * fx + kart.vy * fy;
    const latV = kart.vx * -fy + kart.vy * fx;
    const grip = kart.drift ? Math.pow(0.965, dt * 60) : Math.pow(0.78, dt * 60);
    const drag = Math.pow(kart.offroad && kart.hop <= 0 ? 0.972 : 0.995, dt * 60);
    kart.vx = (fx * fwd + -fy * latV * grip) * drag;
    kart.vy = (fy * fwd + fx * latV * grip) * drag;
    kart.speed = fwd;
    if (kart.boost > 0) G.fx.flames(kart);
    if (kart.offroad && Math.abs(fwd) > 120 && kart.hop <= 0) G.fx.dust(kart);
  }
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.lap = Math.max(1, Math.min(G.track.laps, Math.floor(kart.prog / G.track.len) + 1));
}

// Rival brain: chase a point up the racing line, pick a lateral line, lift for
// hairpins, drift when the road bends hard, and time item use like a gambler.
export function aiControl(G, kart, dt) {
  kart.latTimer -= dt;
  if (kart.latTimer <= 0) { kart.latTimer = 1.6 + Math.random() * 2.6; kart.latTarget = (Math.random() * 2 - 1) * 58; }
  // If empty-handed, veer toward the nearest live crate row ahead.
  if (!kart.item) {
    for (const c of G.track.crates) {
      if (c.cool > 0) continue;
      const d = Math.hypot(c.x - kart.x, c.y - kart.y);
      if (d < 340) { kart.latTarget = c.lat; break; }
    }
  }
  const look = 130 + Math.abs(kart.speed) * 0.42;
  const target = pointAt(G.track, kart.prog + look, kart.latTarget + Math.sin(G.time * 0.7 + kart.wobble) * 9);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let d = want - kart.ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  const bend = Math.abs(d);
  return {
    steer: Math.max(-1, Math.min(1, d * 2.4)),
    throttle: bend > 1.05 ? 0.25 : bend > 0.62 ? 0.72 : 1,
    brake: bend > 1.25 && kart.speed > 300,
    drift: bend > 0.5 && kart.speed > 260,
  };
}

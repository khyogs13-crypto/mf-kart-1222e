// main.js — GREEDLINE GP: hold your item for +12% speed, or fire it and arm the kart
// behind you at 150%. Race state machine (title demo → grid countdown → 3 laps →
// results), fixed-timestep simulation, camera, collisions, crates, pads and laps.

import { TRACKS, buildTrack, pointAt } from './tracks.js';
import { makeKart, stepKart, aiControl } from './karts.js';
import { fireItem, rollItem, stepHazards, itemById } from './items.js';
import { drawWorld, drawKart } from './render.js';
import { drawRaceHud, drawCountdown, drawTitle, drawFinish } from './hud.js';
import { makeFx } from './fx.js';
import { makeSfx } from './audio.js';
import { makeInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

const G = {
  state: 'title', demo: true, shot: params.get('shot') || null,
  trackIndex: Math.min(7, Math.max(0, parseInt(params.get('track') || '0', 10) || 0)),
  track: null, karts: [], player: null, standings: [],
  projectiles: [], slicks: [], time: 0, raceTime: 0, countdown: 0, lastCount: 9,
  bannerText: '', bannerColor: '#ffd02e', bannerTimer: 0, forkCard: 0, forkSeen: false,
  shake: 0, hitstop: 0, paused: false, greedSeconds: 0, echoesArmed: 0,
  camera: { x: 0, y: 0, zoom: 0.9 }, view: { x: 0, y: 0, w: 1600, h: 900 },
  fx: makeFx(reducedMotion), sfx: makeSfx(), startButton: null,
};
const input = makeInput(canvas);
G.banner = (text, color = '#ffd02e', seconds = 1.8) => {
  G.bannerText = text; G.bannerColor = color; G.bannerTimer = seconds;
  statusEl.textContent = text;
};
window.__greedline = G;

function setupRace(demo) {
  G.demo = demo;
  G.track = buildTrack(TRACKS[G.trackIndex], G.trackIndex);
  G.karts = [];
  const slots = [5, 0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]; // player starts 6th on the grid
  for (let i = 0; i < 12; i++) G.karts.push(makeKart(i, slots[i], G.track));
  G.player = G.karts[0];
  G.projectiles = []; G.slicks = [];
  G.raceTime = 0; G.greedSeconds = 0; G.echoesArmed = 0; G.forkCard = 0;
  updateStandings();
  G.camera.x = G.player.x; G.camera.y = G.player.y; G.camera.zoom = demo ? 0.72 : 0.8;
}

function updateStandings() {
  G.standings = [...G.karts].sort((a, b) =>
    (a.finished && b.finished) ? a.finishTime - b.finishTime
    : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
  G.standings.forEach((k, i) => { k.position = i + 1; });
}

function startRace() {
  setupRace(false);
  G.state = 'countdown'; G.countdown = 3.4; G.lastCount = 9;
  G.sfx.unlock();
  statusEl.textContent = `${G.track.def.name}: 12 karts on the grid, 3 laps.`;
}

function playerControl() {
  let steer = input.steer(), throttle = input.throttle() || (input.brake() ? 0 : 0.0);
  if (input.mouseDown && G.state === 'race') {
    // Hold the mouse: steer toward the pointer, throttle on.
    const dx = input.mouseX - innerWidth / 2, dy = input.mouseY - innerHeight / 2;
    if (Math.hypot(dx, dy) > 40) {
      let d = Math.atan2(dy, dx) - G.player.ang;
      while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      steer = Math.max(-1, Math.min(1, d * 1.8));
    }
    throttle = 1;
  }
  if (throttle === 0 && !input.brake() && G.state === 'race' && !input.mouseDown) throttle = 0.55; // gentle auto-roll
  return { steer, throttle, brake: input.brake(), drift: input.drift() };
}

function tryFire(kart) {
  const hadBehind = G.karts.some((k) => k !== kart && k.prog < kart.prog && !k.finished);
  if (fireItem(G, kart) && kart.isPlayer && hadBehind) G.echoesArmed++;
}

function stepRace(dt) {
  G.raceTime += dt;
  if (G.player.item && !G.demo) G.greedSeconds += dt;
  for (const kart of G.karts) {
    const ctrl = (kart.isPlayer && !G.demo && G.state === 'race') ? playerControl() : aiControl(G, kart, dt);
    const prevProg = kart.prog;
    stepKart(G, kart, ctrl, dt);
    // Lap + finish crossings.
    const lapBefore = Math.floor(prevProg / G.track.len), lapAfter = Math.floor(kart.prog / G.track.len);
    if (lapAfter > lapBefore && kart.prog > 0 && !kart.finished) {
      if (kart.prog >= G.track.laps * G.track.len) {
        kart.finished = true; kart.finishTime = G.raceTime;
        if (kart.isPlayer && !G.demo) {
          updateStandings();
          G.state = 'finish';
          G.fx.confetti(kart.x, kart.y, kart.position === 1 ? 180 : 80);
          G.sfx.finish(kart.position === 1);
          G.banner(kart.position === 1 ? 'YOU CROSSED FIRST!' : `FINISH — ${kart.position} OF 12`, '#ffd02e', 3);
        } else if (!G.demo) G.banner(`${kart.name} FINISHED`, '#c9d4ff', 1.4);
      } else if (kart.isPlayer && !G.demo) {
        G.sfx.lap();
        G.banner(kart.lap >= G.track.laps ? 'FINAL LAP!' : `LAP ${kart.lap} / ${G.track.laps}`, '#5ce8a8', 1.6);
      }
    }
    // Item crates.
    if (!kart.item && !kart.finished) {
      for (const c of G.track.crates) {
        if (c.cool > 0) continue;
        if (Math.hypot(kart.x - c.x, kart.y - c.y) < 38) {
          c.cool = 6;
          kart.item = rollItem(kart.position, 12); kart.itemPower = 1;
          kart.itemTimer = 2 + Math.random() * 3.5;
          G.fx.burst(c.x, c.y, '#ffb02e', 14, 180);
          if (kart.isPlayer && !G.demo) {
            G.sfx.pickup();
            G.banner(`${itemById(kart.item).name.toUpperCase()} — HOLD +12% OR FIRE?`, '#ffd02e', 1.8);
            if (!G.forkSeen) { G.forkSeen = true; G.forkCard = 5; }
          }
          break;
        }
      }
    }
    // Boost pads.
    kart.padTimer = Math.max(0, (kart.padTimer || 0) - dt);
    if (kart.padTimer <= 0 && !kart.finished) {
      for (const pad of G.track.pads) {
        if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 54) {
          kart.boost = Math.max(kart.boost, 0.95); kart.padTimer = 1.2;
          if (kart.isPlayer && !G.demo) G.sfx.boost();
          break;
        }
      }
    }
    // AI item timing: rivals also weigh the echo before firing.
    if (!kart.isPlayer || G.demo) {
      if (kart.item && !kart.finished) {
        kart.itemTimer -= dt;
        if (kart.itemTimer <= 0) { tryFire(kart); kart.itemTimer = 2 + Math.random() * 3; }
      }
    }
  }
  // Kart-to-kart bumps: soft push-apart, momentum kept.
  for (let i = 0; i < G.karts.length; i++) for (let j = i + 1; j < G.karts.length; j++) {
    const a = G.karts[i], b = G.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 46) {
      const push = (46 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) { a.vx += nx * rel * 0.42; a.vy += ny * rel * 0.42; b.vx -= nx * rel * 0.42; b.vy -= ny * rel * 0.42; }
      if ((a.isPlayer || b.isPlayer) && !G.demo && Math.abs(rel) > 130) G.shake = Math.min(1, G.shake + 0.28);
    }
  }
  for (const c of G.track.crates) c.cool = Math.max(0, c.cool - dt);
  stepHazards(G, dt);
  updateStandings();
  if (G.demo && G.state === 'title' && G.standings[0].prog > G.track.laps * G.track.len) setupRace(true); // demo loops forever
}

function step(dt) {
  G.time += dt;
  G.bannerTimer = Math.max(0, G.bannerTimer - dt);
  G.forkCard = Math.max(0, G.forkCard - dt);
  G.shake = Math.max(0, G.shake - dt * 2.6);
  G.fx.step(dt);

  if (input.consume('m')) G.banner(G.sfx.toggleMute() ? 'SOUND OFF' : 'SOUND ON', '#c9d4ff', 1.2);
  if (input.consume('p') || input.consume('escape')) { if (G.state === 'race') G.paused = !G.paused; }

  if (G.state === 'title') {
    stepRace(dt);
    if (input.consume('arrowleft')) { G.trackIndex = (G.trackIndex + 7) % 8; setupRace(true); }
    if (input.consume('arrowright')) { G.trackIndex = (G.trackIndex + 1) % 8; setupRace(true); }
    if (input.consume('enter') || input.consume('space')) startRace();
    if (input.clicked && G.startButton) {
      const b = G.startButton, c = input.clicked;
      if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) startRace();
    }
  } else if (G.state === 'countdown') {
    if (!G.shot) G.countdown -= dt;
    const n = Math.ceil(G.countdown);
    if (n !== G.lastCount && n >= 1 && n <= 3) { G.lastCount = n; G.sfx.count(false); }
    if (G.countdown <= 0.25 && G.lastCount !== 0) { G.lastCount = 0; G.sfx.count(true); }
    if (G.countdown <= 0) { G.state = 'race'; G.banner('GO! HOLD FOR +12% — FIRE AND ARM THEM', '#5ce8a8', 2.2); }
  } else if (G.state === 'race') {
    if (!G.paused) {
      stepRace(dt);
      if (!G.demo && input.consume('space')) tryFire(G.player);
      if (input.consume('r')) startRace();
    }
  } else if (G.state === 'finish') {
    stepRace(dt); // rivals keep racing behind the results
    if (input.consume('enter')) startRace();
    if (input.consume('t')) { G.state = 'title'; setupRace(true); }
    if (input.consume('arrowright')) { G.trackIndex = (G.trackIndex + 1) % 8; startRace(); }
    if (input.consume('arrowleft')) { G.trackIndex = (G.trackIndex + 7) % 8; startRace(); }
  }
  input.clicked = null;

  // Camera follows the player (or the demo leader on the title screen).
  const focus = G.state === 'title' ? G.standings[0] : G.player;
  const targetZoom = G.state === 'countdown' ? 0.74 : G.state === 'title' ? 0.66 : 0.94 - Math.min(0.14, Math.abs(focus.speed) / 4200);
  const k = 1 - Math.pow(0.0018, dt);
  G.camera.x += (focus.x + focus.vx * 0.32 - G.camera.x) * k;
  G.camera.y += (focus.y + focus.vy * 0.32 - G.camera.y) * k;
  G.camera.zoom += (targetZoom - G.camera.zoom) * k;
  G.sfx.engine(Math.min(1, Math.abs(G.player.speed) / 600), G.state === 'race' && !G.demo);
}

function draw() {
  const W = innerWidth, H = innerHeight;
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const zoom = G.camera.zoom;
  G.view = { x: G.camera.x - W / zoom / 2, y: G.camera.y - H / zoom / 2, w: W / zoom, h: H / zoom };
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom);
  const sh = reducedMotion ? 0 : G.shake * G.shake * 15;
  ctx.translate(-G.camera.x + (Math.random() - 0.5) * sh, -G.camera.y + (Math.random() - 0.5) * sh);
  drawWorld(ctx, G);
  G.fx.draw(ctx);
  for (const kart of [...G.karts].sort((a, b) => a.y - b.y)) drawKart(ctx, G, kart);
  ctx.restore();

  // Speed vignette.
  if (G.state === 'race' && Math.abs(G.player.speed) > 470 && !reducedMotion) {
    const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.85);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(10,10,30,0.34)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }
  if (G.state === 'title') drawTitle(ctx, G, W, H);
  else if (G.state === 'countdown') drawCountdown(ctx, G, W, H);
  else if (G.state === 'race') drawRaceHud(ctx, G, W, H);
  else if (G.state === 'finish') drawFinish(ctx, G, W, H);
  if (G.paused) {
    ctx.fillStyle = 'rgba(9,11,26,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffd02e'; ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — P to resume', W / 2, H / 2);
  }
}

// ---- Screenshot staging (?shot=cover|grid|fork|finish): real race states, posed so
// each frame shows the track, grid, items, lap counter and finish at a glance. ----
function placeAtProg(kart, prog, lat, speed) {
  const p = pointAt(G.track, prog, lat);
  kart.x = p.x; kart.y = p.y; kart.ang = p.ang;
  kart.vx = Math.cos(p.ang) * speed; kart.vy = Math.sin(p.ang) * speed;
  kart.speed = speed; kart.prog = prog; kart.sIdx = p.idx;
  kart._s = ((prog % G.track.len) + G.track.len) % G.track.len;
  kart.lap = Math.max(1, Math.min(3, Math.floor(prog / G.track.len) + 1));
  kart.latTarget = lat;
}
function stageShot(name) {
  if (name === 'grid') {
    startRace(); G.countdown = 2.6;
    G.camera.x = G.player.x; G.camera.y = G.player.y; G.camera.zoom = 0.74;
    return;
  }
  setupRace(true); // demo AI drives everyone, HUD still reads as the player's race
  G.state = 'race';
  const L = G.track.len;
  if (name === 'cover' || name === 'fork') {
    const base = L * 1.42; // lap 2, mid-race
    const gaps = [235, 118, 0, -118, -228, -340, -455, -575, -700, -830, -965, -1105];
    const lats = [-34, 38, -12, 44, -48, 18, -30, 52, -52, 8, -20, 34];
    const order = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11]; // player 3rd
    order.forEach((kartIdx, pos) => placeAtProg(G.karts[kartIdx], base + gaps[pos], lats[pos], 452 - pos * 4));
    G.karts.forEach((k) => { k.itemTimer = 999; });
    G.player.item = 'seeker'; G.player.itemPower = 1; G.player.boost = 0.9;
    G.karts[1].item = 'bloom'; G.karts[3].item = 'ember'; G.karts[3].itemPower = 1.5;
    G.karts[4].item = 'aegis'; G.karts[4].shield = 5;
    G.raceTime = 41.7; G.greedSeconds = 18;
    updateStandings();
    G.camera.x = G.player.x; G.camera.y = G.player.y; G.camera.zoom = 0.94;
    if (name === 'cover') G.banner('HOLD +12% OR ARM ORLO @150%?', '#ffd02e', 99);
    else { G.forkCard = 99; G.banner('SEEKER DART READY — FIRE OR HOLD?', '#ffd02e', 99); }
  } else if (name === 'finish') {
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    order.forEach((kartIdx, pos) => {
      const kart = G.karts[kartIdx];
      placeAtProg(kart, L * 3 + 46 - pos * 118, (pos % 2 ? 40 : -40), pos === 0 ? 300 : 430);
      if (pos < 4) { kart.finished = true; kart.finishTime = 74.2 + pos * 1.35; }
    });
    G.karts.forEach((k) => { k.itemTimer = 999; });
    G.player.lap = 3; G.raceTime = 74.2; G.greedSeconds = 26; G.echoesArmed = 3;
    G.state = 'finish';
    updateStandings();
    G.camera.x = G.player.x; G.camera.y = G.player.y; G.camera.zoom = 0.9;
    G.fx.confetti(G.player.x, G.player.y, 170);
    G.banner('YOU CROSSED FIRST!', '#ffd02e', 99);
  }
}

if (G.shot) stageShot(G.shot); else setupRace(true);

// Fixed-timestep loop: accumulate real time, simulate in exact 1/60 slices.
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.18; }
  acc += dt;
  const STEP = 1 / 60;
  let guard = 0;
  while (acc >= STEP && guard++ < 8) { step(STEP); acc -= STEP; }
  if (guard >= 8) acc = 0;
  draw();
}
requestAnimationFrame(frame);

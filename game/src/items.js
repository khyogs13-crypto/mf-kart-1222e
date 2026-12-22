// items.js — the 9 GREEDLINE GP items and the fork at the heart of the game:
// HOLD an item and your kart runs +12% top speed (the greed bonus, priced in the HUD);
// FIRE it and the kart directly behind you is armed with the same item at 150% power.
// Every firing is a decision the whole field can read.

export const GREED_BONUS = 0.12;   // +12% top speed while carrying an item
export const ECHO_POWER = 1.5;     // the kart behind gets your item at 150% power

export const ITEMS = [
  { id: 'ember',  name: 'Ember Boost',  icon: '»', color: '#ff7a1a', desc: '1.6s of flame' },
  { id: 'seeker', name: 'Seeker Dart',  icon: '◎', color: '#ff3f6e', desc: 'hunts the kart ahead, spins it once' },
  { id: 'bloom',  name: 'Oil Bloom',    icon: '●', color: '#8a5cff', desc: 'a slick dropped behind you' },
  { id: 'aegis',  name: 'Aegis Bubble', icon: '◯', color: '#37c8ff', desc: 'blocks the next hit for 6s' },
  { id: 'frost',  name: 'Frost Fan',    icon: '✳', color: '#aee9ff', desc: 'chills karts ahead: -45% speed, 2.5s' },
  { id: 'magnet', name: 'Magnet Hook',  icon: '⌒', color: '#ffd02e', desc: 'tow-rope surge toward the kart ahead' },
  { id: 'gust',   name: 'Gust Wing',    icon: '≋', color: '#5ce8a8', desc: 'hop: 1s untouchable, off-road free' },
  { id: 'pilfer', name: 'Pilfer Hook',  icon: '⚓', color: '#ff9ed2', desc: 'steals the item of the kart ahead' },
  { id: 'orb',    name: 'Rebound Orb',  icon: '◆', color: '#f4f1de', desc: 'straight shot, spins the first kart it meets' },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id);

// Crate odds lean comeback: the further back you are, the heavier the weapons.
export function rollItem(position, fieldSize, rnd = Math.random) {
  const back = (position - 1) / Math.max(1, fieldSize - 1); // 0 leading … 1 last
  const weights = ITEMS.map((it) => {
    if (it.id === 'seeker' || it.id === 'magnet' || it.id === 'pilfer') return 0.4 + back * 2.2;
    if (it.id === 'bloom' || it.id === 'aegis') return 1.6 - back * 0.9;
    return 1.1;
  });
  let sum = weights.reduce((a, b) => a + b, 0), r = rnd() * sum;
  for (let i = 0; i < ITEMS.length; i++) { r -= weights[i]; if (r <= 0) return ITEMS[i].id; }
  return 'ember';
}

const aheadOf = (G, kart) => G.karts.filter((k) => k !== kart && k.prog > kart.prog).sort((a, b) => a.prog - b.prog)[0] || null;
const behindOf = (G, kart) => G.karts.filter((k) => k !== kart && k.prog < kart.prog).sort((a, b) => b.prog - a.prog)[0] || null;

// One hit, exactly one spin — unless an Aegis Bubble eats it.
export function hitKart(G, victim, sourceName) {
  if (victim.finished || victim.hop > 0) return false;
  if (victim.shield > 0) { victim.shield = 0; G.fx.burst(victim.x, victim.y, '#37c8ff', 16, 190); G.banner(`${victim.name}'S AEGIS ATE THE HIT`, '#37c8ff', 1.4); return false; }
  if (victim.spin > 0) return false;
  victim.spin = 1.15; victim.spinDir = Math.random() < 0.5 ? -1 : 1;
  G.fx.burst(victim.x, victim.y, '#ffd02e', 22, 240);
  if (victim.isPlayer) { G.shake = Math.min(1, G.shake + 0.55); G.hitstop = 0.07; }
  G.sfx.hit();
  if (sourceName) G.banner(`${sourceName} SPUN ${victim.name}!`, '#ffd02e', 1.5);
  return true;
}

// Fire kart's held item. The chain consequence: the kart behind is armed with the
// same item at ECHO_POWER — firing while someone tails you hands them a bigger gun.
export function fireItem(G, kart) {
  if (!kart.item || kart.spin > 0 || kart.finished) return false;
  const item = itemById(kart.item), power = kart.itemPower || 1;
  kart.item = null; kart.itemPower = 1;
  const ahead = aheadOf(G, kart);
  switch (item.id) {
    case 'ember': kart.boost = Math.max(kart.boost, 1.6 * power); G.fx.flames(kart); break;
    case 'seeker':
      G.projectiles.push({ kind: 'seeker', x: kart.x, y: kart.y, ang: kart.ang, speed: 620, owner: kart, target: ahead, life: 4.5, power });
      break;
    case 'orb':
      G.projectiles.push({ kind: 'orb', x: kart.x + Math.cos(kart.ang) * 34, y: kart.y + Math.sin(kart.ang) * 34, ang: kart.ang, speed: 760, owner: kart, target: null, life: 2.2, power });
      break;
    case 'bloom':
      G.slicks.push({ x: kart.x - Math.cos(kart.ang) * 40, y: kart.y - Math.sin(kart.ang) * 40, r: 30 * Math.sqrt(power), owner: kart, life: 14 });
      break;
    case 'aegis': kart.shield = 6 * power; break;
    case 'frost': {
      let chilled = 0;
      for (const k of G.karts) {
        if (k === kart) continue;
        const dx = k.x - kart.x, dy = k.y - kart.y, d = Math.hypot(dx, dy);
        const dot = (dx * Math.cos(kart.ang) + dy * Math.sin(kart.ang)) / (d || 1);
        if (d < 300 * power && dot > 0.55 && k.shield <= 0 && k.hop <= 0) { k.chill = 2.5 * power; chilled++; G.fx.burst(k.x, k.y, '#aee9ff', 12, 140); }
      }
      if (kart.isPlayer) G.banner(chilled ? `FROST FAN CHILLED ${chilled} KART${chilled > 1 ? 'S' : ''} −45%` : 'FROST FAN — NOBODY IN THE CONE', '#aee9ff', 1.5);
      break;
    }
    case 'magnet': {
      const gap = ahead ? Math.min(1, (ahead.prog - kart.prog) / 700) : 0.3;
      kart.boost = Math.max(kart.boost, (0.9 + gap * 1.4) * power);
      G.fx.burst(kart.x, kart.y, '#ffd02e', 14, 170);
      break;
    }
    case 'gust': kart.hop = 1.0 * power; kart.boost = Math.max(kart.boost, 0.8 * power); break;
    case 'pilfer': {
      if (ahead && ahead.item) {
        kart.item = ahead.item; kart.itemPower = power; ahead.item = null;
        G.banner(`${kart.name} PILFERED ${ahead.name}'S ${itemById(kart.item).name.toUpperCase()}!`, '#ff9ed2', 1.6);
      } else { kart.boost = Math.max(kart.boost, 1.1 * power); if (kart.isPlayer) G.banner('PILFER HOOK — NOTHING TO STEAL, +BOOST', '#ff9ed2', 1.4); }
      break;
    }
  }
  G.sfx.fire(item.id);
  // THE ECHO: whoever is directly behind you now holds your item at 150%.
  const behind = behindOf(G, kart);
  if (behind && !behind.finished && item.id !== 'pilfer') {
    behind.item = item.id; behind.itemPower = ECHO_POWER;
    behind.itemTimer = 1.6 + Math.random() * 2.4;
    if (kart.isPlayer) G.banner(`YOU ARMED ${behind.name} BEHIND YOU — ${item.name.toUpperCase()} @150%!`, '#ff3f6e', 2.0);
    else if (behind.isPlayer) G.banner(`${kart.name} FIRED — YOU INHERIT ${item.name.toUpperCase()} @150%!`, '#5ce8a8', 2.0);
    G.fx.ring(behind.x, behind.y, '#ff3f6e');
  }
  return true;
}

// Projectiles and slicks, stepped at the fixed timestep.
export function stepHazards(G, dt) {
  for (const p of G.projectiles) {
    p.life -= dt;
    if (p.kind === 'seeker' && p.target && !p.target.finished) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      let d = want - p.ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      p.ang += Math.max(-3.4 * dt, Math.min(3.4 * dt, d));
      p.speed = Math.min(820, p.speed + 420 * dt);
    }
    p.x += Math.cos(p.ang) * p.speed * dt; p.y += Math.sin(p.ang) * p.speed * dt;
    G.fx.trail(p.x, p.y, p.kind === 'seeker' ? '#ff3f6e' : '#f4f1de');
    for (const k of G.karts) {
      if (k === p.owner || k.finished) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) < 34) { hitKart(G, k, p.owner.name); p.life = 0; break; }
    }
  }
  G.projectiles = G.projectiles.filter((p) => p.life > 0);
  for (const s of G.slicks) {
    s.life -= dt;
    for (const k of G.karts) {
      if (k === s.owner || k.finished || k.hop > 0) continue;
      if (Math.hypot(k.x - s.x, k.y - s.y) < s.r + 16) { if (hitKart(G, k, s.owner.name)) s.life = 0; }
    }
  }
  G.slicks = G.slicks.filter((s) => s.life > 0);
}

// fx.js — juice: particles, drift smoke, boost flames, confetti, screen-shake trauma.
// All of it is gated by prefers-reduced-motion (fewer particles, no shake).

export function makeFx(reducedMotion) {
  const parts = [];
  const cap = reducedMotion ? 90 : 420;
  function push(p) { if (parts.length < cap) parts.push(p); }
  return {
    parts,
    burst(x, y, color, n, speed) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
        push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + Math.random() * 0.4, max: 0.85, r: 3 + Math.random() * 5, color, kind: 'dot' });
      }
    },
    ring(x, y, color) { push({ x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, r: 8, color, kind: 'ring' }); },
    trail(x, y, color) { push({ x, y, vx: 0, vy: 0, life: 0.32, max: 0.32, r: 6, color, kind: 'dot' }); },
    smoke(kart) {
      push({ x: kart.x - Math.cos(kart.ang) * 18, y: kart.y - Math.sin(kart.ang) * 18, vx: -kart.vx * 0.12, vy: -kart.vy * 0.12, life: 0.7, max: 0.7, r: 9 + Math.random() * 8, color: 'rgba(240,240,245,0.5)', kind: 'puff' });
    },
    dust(kart) {
      push({ x: kart.x, y: kart.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.55, max: 0.55, r: 7 + Math.random() * 7, color: 'rgba(190,160,110,0.45)', kind: 'puff' });
    },
    flames(kart) {
      const bx = kart.x - Math.cos(kart.ang) * 26, by = kart.y - Math.sin(kart.ang) * 26;
      push({ x: bx, y: by, vx: -Math.cos(kart.ang) * 190 + (Math.random() - 0.5) * 50, vy: -Math.sin(kart.ang) * 190 + (Math.random() - 0.5) * 50, life: 0.3, max: 0.3, r: 8 + Math.random() * 7, color: Math.random() < 0.5 ? '#ff7a1a' : '#ffd02e', kind: 'dot' });
    },
    confetti(x, y, n) {
      const colors = ['#ffd02e', '#ff3f6e', '#37c8ff', '#5ce8a8', '#ff7a1a', '#f4f1de'];
      for (let i = 0; i < n; i++) push({ x: x + (Math.random() - 0.5) * 700, y: y - 260 - Math.random() * 160, vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 130, life: 2.6 + Math.random(), max: 3.4, r: 4 + Math.random() * 5, color: colors[i % colors.length], kind: 'confetti', rot: Math.random() * 6 });
    },
    step(dt) {
      for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'confetti') { p.rot += dt * 7; p.vx += Math.sin(p.rot) * 22 * dt; } }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    },
    draw(ctx) {
      for (const p of parts) {
        const a = Math.max(0, p.life / p.max);
        ctx.globalAlpha = a;
        if (p.kind === 'ring') {
          ctx.strokeStyle = p.color; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (1 - a) * 74, 0, Math.PI * 2); ctx.stroke();
        } else if (p.kind === 'confetti') {
          ctx.fillStyle = p.color; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
        } else {
          ctx.fillStyle = p.color; ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (p.kind === 'puff' ? 1.7 - a * 0.7 : a), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}

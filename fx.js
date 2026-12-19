// Efectos visuales: partículas, chispas y confeti (solo dibujo, sin lógica de juego).
const FX = (function () {
  let ps = [];
  const COLS = ['#ff5252', '#ffeb3b', '#69f0ae', '#40c4ff', '#ff80ab', '#b388ff', '#ffab40'];
  const rc = () => COLS[Math.floor(Math.random() * COLS.length)];
  return {
    burst(x, y, n, col) { for (let i = 0; i < (n || 22); i++) { const a = Math.random() * 6.283, v = 80 + Math.random() * 260; ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.6 + Math.random() * 0.5, age: 0, r: 3 + Math.random() * 5, c: col || rc(), g: 420, star: Math.random() < 0.4 }); } },
    trail(x, y, col) { ps.push({ x, y, vx: (Math.random() - .5) * 30, vy: (Math.random() - .5) * 30, life: 0.45, age: 0, r: 6, c: col, g: 0, shrink: true }); },
    confetti(w) { for (let i = 0; i < 160; i++) ps.push({ x: Math.random() * w, y: -20 - Math.random() * 300, vx: (Math.random() - .5) * 120, vy: 120 + Math.random() * 200, life: 3 + Math.random() * 2, age: 0, r: 6 + Math.random() * 6, c: rc(), g: 20, rect: true, rot: Math.random() * 6, vr: (Math.random() - .5) * 10 }); },
    update(dt) { for (const p of ps) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.rot !== undefined) p.rot += p.vr * dt; } ps = ps.filter(p => p.age < p.life); if (ps.length > 600) ps.splice(0, ps.length - 600); },
    draw(g) {
      for (const p of ps) {
        const k = 1 - p.age / p.life; g.globalAlpha = Math.max(0, Math.min(1, k * 1.5)); g.fillStyle = p.c;
        const r = p.shrink ? p.r * k : p.r;
        if (p.rect) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-r, -r / 2, r * 2, r); g.restore(); }
        else if (p.star) { g.save(); g.translate(p.x, p.y); g.rotate(p.age * 6); g.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.5 : r * 1.4, a = i * Math.PI / 5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore(); }
        else { g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
    }
  };
})();

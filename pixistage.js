// Capa gráfica PixiJS (WebGL) bajo el canvas 2D: fondo sobrio, rayos de luz, motas, panel del pentagrama,
// zona de acierto luminosa y destellos al acertar. Si WebGL o PixiJS fallan, el juego sigue con el fondo 2D.
const PX = (function () {
  const W = 1280, H = 720;
  let app = null, ready = false, want = false, shown = false, T = 0;
  let rays, motes = [], fx, zoneSpr, zoneCol = 0, lineSpr, panel, pool = [], live = [], rings = [], soft, ring, zoneInfo = {};
  function ctex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return PIXI.Texture.from(c); }
  function background(c) {
    const sky = c.createLinearGradient(0, 0, 0, H * 0.8); sky.addColorStop(0, '#0a1420'); sky.addColorStop(0.55, '#16293a'); sky.addColorStop(1, '#2f4d62');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const mg = c.createRadialGradient(1260, -30, 4, 1260, -30, 420); mg.addColorStop(0, 'rgba(232,217,176,.55)'); mg.addColorStop(0.15, 'rgba(232,217,176,.18)'); mg.addColorStop(1, 'rgba(232,217,176,0)');
    c.fillStyle = mg; c.fillRect(700, 0, 580, 420);   // luz de luna desde la esquina superior derecha
    for (let i = 0; i < 90; i++) { const x = (i * 337) % W, y = (i * 151) % 330, r = (i % 7 === 0) ? 1.4 : 0.8; c.fillStyle = 'rgba(230,236,245,' + (0.15 + (i % 5) * 0.08) + ')'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    const hill = (y0, a1, f1, a2, f2, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, y0 - Math.sin(x / f1) * a1 - Math.sin(x / f2 + 1.3) * a2); c.lineTo(W, H); c.fill(); };
    hill(520, 26, 210, 12, 77, '#22404a'); hill(560, 18, 150, 10, 61, '#1a3338'); hill(610, 14, 120, 8, 47, '#12262b');
    const mist = c.createLinearGradient(0, 470, 0, 600); mist.addColorStop(0, 'rgba(180,200,210,0)'); mist.addColorStop(0.5, 'rgba(180,200,210,.10)'); mist.addColorStop(1, 'rgba(180,200,210,0)');
    c.fillStyle = mist; c.fillRect(0, 470, W, 130);
  }
  async function init() {
    if (!window.PIXI) return;
    try {
      app = new PIXI.Application();
      await app.init({ width: W, height: H, background: '#0a1420', antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: false, preference: 'webgl' });
    } catch (e) { console.warn('PixiJS no disponible', e); app = null; return; }
    const cv = app.canvas; cv.id = 'px'; cv.style.display = 'none'; document.body.insertBefore(cv, document.getElementById('c'));
    soft = ctex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
    ring = ctex(128, 128, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 5; c.shadowColor = '#fff'; c.shadowBlur = 10; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.stroke(); });
    const st = app.stage;
    st.addChild(new PIXI.Sprite(ctex(W, H, background)));
    rays = new PIXI.Container(); rays.blendMode = 'add'; rays.position.set(1260, -30); st.addChild(rays);
    const rayTex = ctex(1100, 120, (c, w, h) => { c.filter = 'blur(10px)'; const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(0, h / 2 - 3); c.lineTo(w, h / 2 - 44); c.lineTo(w, h / 2 + 44); c.lineTo(0, h / 2 + 3); c.fill(); });   // rayo ya difuminado (sin filtros en tiempo real)
    for (let i = 0; i < 6; i++) { const r = new PIXI.Sprite(rayTex); r.anchor.set(0, 0.5); r.tint = 0xe8d9b0; r.baseRot = 2.2 + i * 0.13; r.scale.y = 0.6 + (i % 3) * 0.45; r.ph = i * 1.7; rays.addChild(r); }
    const mc = new PIXI.Container(); mc.blendMode = 'add'; st.addChild(mc);
    for (let i = 0; i < 46; i++) { const s = new PIXI.Sprite(soft); s.anchor.set(0.5); s.tint = i % 3 ? 0xe8d9b0 : 0x9fd8c8; s.x = Math.random() * W; s.y = Math.random() * H;
      s.sc = 0.08 + Math.random() * 0.22; s.vy = -(4 + Math.random() * 12); s.ph = Math.random() * 6.28; s.f = 0.6 + Math.random() * 1.4; mc.addChild(s); motes.push(s); }
    panel = new PIXI.Graphics(); st.addChild(panel);
    panel.roundRect(130, 146, 1110, 274, 22).fill({ color: 0x0a1622, alpha: 0.62 }).stroke({ color: 0xd4b35e, alpha: 0.28, width: 1.5 });
    panel.roundRect(140, 152, 1090, 2, 1).fill({ color: 0xffffff, alpha: 0.06 });
    zoneSpr = new PIXI.Sprite(ctex(140, 300, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-in'; const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.2, '#000'); v.addColorStop(0.8, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = v; c.fillRect(0, 0, w, h); }));
    zoneSpr.blendMode = 'add'; st.addChild(zoneSpr);
    lineSpr = new PIXI.Sprite(soft); lineSpr.anchor.set(0.5); lineSpr.blendMode = 'add'; st.addChild(lineSpr);
    fx = new PIXI.Container(); fx.blendMode = 'add'; st.addChild(fx);
    st.addChild(new PIXI.Sprite(ctex(W, H, (c) => { const gr = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); })));
    app.ticker.add((tk) => tick(Math.min(0.05, tk.deltaMS / 1000)));
    ready = true; apply();
  }
  function apply() { if (!ready || shown === want) return; shown = want; app.canvas.style.display = want ? 'block' : 'none'; if (want) app.ticker.start(); else app.ticker.stop(); }
  function tick(dt) {
    T += dt;
    rays.children.forEach((r, i) => { r.rotation = r.baseRot + Math.sin(T * 0.12 + r.ph) * 0.05; r.alpha = 0.035 + 0.025 * Math.sin(T * 0.4 + r.ph); });
    for (const s of motes) { s.y += s.vy * dt; s.x += Math.sin(T * 0.5 + s.ph) * 6 * dt; if (s.y < -20) { s.y = H + 20; s.x = Math.random() * W; }
      s.alpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(T * s.f + s.ph)); s.scale.set(s.sc); }
    const z = zoneInfo, target = z.good ? 0x7fd8be : z.near ? 0xd4b35e : 0xe8d9b0, base = z.good ? 0.32 : z.near ? 0.22 : z.inZone ? 0.16 : 0.09;
    zoneSpr.visible = !!z.reading; lineSpr.visible = !!z.rhythm;
    if (z.reading) { zoneSpr.position.set(z.x0, 140); zoneSpr.width = z.x1 - z.x0; zoneSpr.height = 300; zoneSpr.tint = target; zoneSpr.alpha += (base + 0.03 * Math.sin(T * 2.4) - zoneSpr.alpha) * Math.min(1, dt * 8); }
    if (z.rhythm) { lineSpr.position.set(z.lineX, 283); lineSpr.width = 70; lineSpr.height = 360; lineSpr.tint = target; lineSpr.alpha = base * 2; }
    for (const p of live) { p.age += dt; p.vy += 60 * dt; p.vx *= 0.97; p.vy *= 0.97; p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.age / p.life; p.alpha = k; p.scale.set(p.s0 * (0.4 + 0.6 * k)); }
    for (const p of live.filter(p => p.age >= p.life)) { fx.removeChild(p); pool.push(p); } live = live.filter(p => p.age < p.life);
    for (const r of rings) { r.age += dt; const k = r.age / r.life; r.scale.set(r.s0 + k * r.grow); r.alpha = (1 - k) * r.a0; }
    for (const r of rings.filter(r => r.age >= r.life)) { fx.removeChild(r); r.destroy(); } rings = rings.filter(r => r.age < r.life);
  }
  function addRing(tex, x, y, s0, grow, life, a0, tint) { const r = new PIXI.Sprite(tex); r.anchor.set(0.5); r.position.set(x, y); r.tint = tint; Object.assign(r, { age: 0, life, s0, grow, a0 }); r.scale.set(s0); fx.addChild(r); rings.push(r); }
  return {
    init, ready: () => ready,
    on: () => ready && want,
    show(v, mode) { want = !!v; if (ready) { const pl = mode !== 'menu'; panel.visible = pl; if (!pl) zoneInfo = {}; } apply(); },
    zone(info) { zoneInfo = info || {}; },
    hit(x, y, perfect) {
      if (!ready) return false;
      const tint = perfect ? 0x7fd8be : 0xe8d9b0;
      addRing(soft, x, y, 1.2, 2.2, 0.45, 0.9, tint);      // destello
      addRing(ring, x, y, 0.25, 0.9, 0.55, 0.8, tint);     // onda
      for (let i = 0; i < 22; i++) { const p = pool.pop() || Object.assign(new PIXI.Sprite(soft), {}); p.anchor.set(0.5); const a = Math.random() * 6.283, v = 90 + Math.random() * 240;
        Object.assign(p, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, age: 0, life: 0.5 + Math.random() * 0.5, s0: 0.12 + Math.random() * 0.18 }); p.position.set(x, y); p.tint = i % 4 ? tint : 0xffffff; fx.addChild(p); live.push(p); }
      return true;
    }
  };
})();
PX.init();

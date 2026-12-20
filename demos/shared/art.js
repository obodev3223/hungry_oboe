// Dibujo 2D común (Canvas 2D) con dos paletas: KIDS (como el juego actual) y SOBER (más adulta).
const PAL = {
  kids: { sky: ['#2196f3', '#b3e5fc'], sun: '#fff59d', cloud: 'rgba(255,255,255,.75)', hill1: '#43a047', hill2: '#2e7d32', hill3: '#388e3c',
    panel: 'rgba(30,60,110,.78)', line: '#e8f0ff', clef: '#e8e0ff', zone: 'rgba(120,200,255,.18)', note: '#ffffff', glow: '#9fd8ff',
    pond: ['#4fc3f7', '#0277bd'], rim: '#01579b', duck: ['#ffe082', '#ffca28', '#ffa000'], beak: ['#ffb74d', '#ef6c00'], bow: ['#ef5350', '#b71c1c'],
    bubble: '#ffffff', bubbleLine: '#ff7043', bubbleText: '#37474f', text: '#ffffff', accent: '#ffe082', font: 'Nunito, system-ui, sans-serif' },
  sober: { sky: ['#0d1b2a', '#3b5b73'], sun: '#e8d9b0', cloud: 'rgba(200,215,230,.10)', hill1: '#1f3a3d', hill2: '#142b2e', hill3: '#1a3336',
    panel: 'rgba(10,22,34,.72)', line: 'rgba(220,230,240,.55)', clef: '#e9e2cf', zone: 'rgba(232,217,176,.10)', note: '#f4efe0', glow: '#e8d9b0',
    pond: ['#2f6f7a', '#10303a'], rim: '#0a2028', duck: ['#e9cf8e', '#d4b35e', '#a8863a'], beak: ['#d98a4a', '#9c5a24'], bow: ['#a63d40', '#6b1f24'],
    bubble: '#f4efe0', bubbleLine: '#d4b35e', bubbleText: '#1b2a36', text: '#e9e2cf', accent: '#d4b35e', font: 'Segoe UI, system-ui, -apple-system, sans-serif' }
};
const ART = {
  lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; },
  rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); },
  background(c, pal, W = 1600, H = 900) {
    c.fillStyle = ART.lin(c, 0, 0, 0, H * 0.8, pal.sky); c.fillRect(0, 0, W, H);
    const sg = c.createRadialGradient(1420, 120, 10, 1420, 120, 260); sg.addColorStop(0, pal.sun); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(1100, 0, 500, 420);
    c.fillStyle = pal.cloud; for (const [x, y, s] of [[300, 120, 1], [900, 90, 1.3], [1180, 330, .9]]) for (const [dx, dy, r] of [[0, 0, 50], [55, -18, 62], [115, 0, 48], [60, 14, 55]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); }
    c.fillStyle = pal.hill2; c.beginPath(); c.moveTo(0, 700); c.bezierCurveTo(300, 620, 700, 700, 1000, 660); c.bezierCurveTo(1250, 630, 1450, 690, 1600, 650); c.lineTo(1600, H); c.lineTo(0, H); c.fill();
    c.fillStyle = pal.hill1; c.beginPath(); c.moveTo(0, 760); c.bezierCurveTo(250, 700, 600, 770, 900, 740); c.bezierCurveTo(1200, 710, 1450, 760, 1600, 735); c.lineTo(1600, H); c.lineTo(0, H); c.fill();
    c.fillStyle = pal.hill3; c.beginPath(); c.moveTo(0, 850); c.bezierCurveTo(400, 810, 800, 880, 1600, 830); c.lineTo(1600, H); c.lineTo(0, H); c.fill();
  },
  panel(c, pal) {
    const P = SCENE.panel; c.fillStyle = pal.panel; ART.rr(c, P.x, P.y, P.w, P.h, 36); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = pal.zone; ART.rr(c, SCENE.hitX - 70, P.y + 22, 140, P.h - 44, 18); c.fill();
    c.strokeStyle = pal.line; c.lineWidth = 2; for (const y of SCENE.lines) { c.beginPath(); c.moveTo(SCENE.staffX0, y); c.lineTo(SCENE.staffX1, y); c.stroke(); }
    c.fillStyle = pal.clef; c.font = '150px Georgia, "Segoe UI Symbol", serif'; c.textAlign = 'center'; c.fillText('𝄞', 330, 438);
  },
  note(c, x, y, pal, glow = 14) {   // redonda con agujero TRANSPARENTE
    c.save(); c.shadowColor = pal.glow; c.shadowBlur = glow; c.fillStyle = pal.note;
    c.beginPath(); c.ellipse(x, y, 20, 14, 0, 0, 7); c.ellipse(x, y, 7, 11, 0.9, 0, 7, true); c.fill('evenodd'); c.restore();
  },
  pond(c, x, y, pal, t, count = 0) {
    c.save(); c.translate(x, y); c.scale(.76, .76); c.fillStyle = pal.rim; c.beginPath(); c.ellipse(0, 8, 172, 62, 0, 0, 7); c.fill();
    c.fillStyle = ART.lin(c, 0, -50, 0, 55, pal.pond); c.beginPath(); c.ellipse(0, 0, 162, 52, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; for (let i = 0; i < 2; i++) { const k = ((t * 0.4 + i * 0.5) % 1); c.globalAlpha = 1 - k; c.beginPath(); c.ellipse(0, 0, 40 + k * 100, 12 + k * 30, 0, 0, 7); c.stroke(); } c.globalAlpha = 1;
    c.restore();
    for (let k = 0; k < count; k++) ART.duck(c, x - 48 + k * 48 + Math.sin(t * 1.5 + k) * 5, y - 6 + Math.cos(t * 1.2 + k) * 2, 0.5, k % 2 ? 1 : -1, pal, t * 3 + k);
  },
  duck(c, x, y, s, dir, pal, flap = 0) {   // pato pequeño (cuerpo + ala)
    c.save(); c.translate(x, y); c.scale(s * dir, s); const d = pal.duck;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 22, 28, 6, 0, 0, 7); c.fill();
    c.fillStyle = d[1]; c.beginPath(); c.moveTo(-20, 0); c.quadraticCurveTo(-40, -10, -36, -24); c.quadraticCurveTo(-26, -12, -12, -6); c.fill();
    c.fillStyle = ART.lin(c, 0, -14, 0, 22, [d[0], d[1]]); c.beginPath(); c.ellipse(0, 4, 28, 18, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(19, -14, 14, 0, 7); c.fill();
    c.fillStyle = ART.lin(c, 0, 0, 0, 8, pal.beak); c.beginPath(); c.moveTo(30, -15); c.quadraticCurveTo(44, -16, 44, -10); c.quadraticCurveTo(37, -7, 30, -8); c.fill();
    c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(23, -18, 2.8, 0, 7); c.fill();
    c.fillStyle = d[2]; c.beginPath(); c.ellipse(-3, 3 - Math.sin(flap) * 8, 16, 8, -0.5 + Math.sin(flap) * 0.5, 0, 7); c.fill(); c.restore();
  },
  // Pato guía: asoma la cara desde la esquina inferior izquierda. (cx, cy) = centro de la cabeza; talk 0..1 abre el pico.
  guide(c, cx, cy, pal, t, talk = 0, bounce = 0) {
    const d = pal.duck, b = Math.sin(bounce * Math.PI / 0.6) * (bounce > 0 ? 12 : 0), blink = (t % 3.4) > 3.25 ? 0.1 : 1;
    c.save(); c.translate(cx, cy - b + Math.sin(t * 2) * 4);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(10, 150, 150, 28, 0, 0, 7); c.fill();
    c.fillStyle = ART.lin(c, 0, 80, 0, 220, [d[0], d[1]]); c.beginPath(); c.ellipse(-10, 170, 150, 110, 0, 0, 7); c.fill();           // cuerpo
    c.fillStyle = d[2]; c.beginPath(); c.moveTo(-120, 120); c.quadraticCurveTo(-190, 60, -170, -10); c.quadraticCurveTo(-130, 60, -80, 90); c.fill();   // ala
    const hg = c.createRadialGradient(-30, -40, 10, 0, 0, 130); hg.addColorStop(0, d[0]); hg.addColorStop(.7, d[1]); hg.addColorStop(1, d[2]);
    c.fillStyle = hg; c.beginPath(); c.arc(0, 0, 120, 0, 7); c.fill();                                                                // cabeza
    c.fillStyle = d[1]; for (const [dx, a] of [[-14, -.3], [6, 0], [24, .3]]) { c.save(); c.translate(dx, -116); c.rotate(a + Math.sin(t * 3 + dx) * .05); c.beginPath(); c.ellipse(0, -14, 9, 24, 0, 0, 7); c.fill(); c.restore(); }   // mechón
    c.fillStyle = 'rgba(255,120,110,.35)'; c.beginPath(); c.ellipse(40, 40, 24, 15, 0, 0, 7); c.fill();                                // mejilla
    // pico (abre con talk)
    const open = talk * 26; c.fillStyle = '#5d1f1f'; c.beginPath(); c.ellipse(112, 42 + open / 2, 60, 12 + open / 2, 0, 0, 7); c.fill();
    c.fillStyle = pal.beak[1]; c.beginPath(); c.ellipse(104, 56 + open, 58, 15, 0.04, 0, 7); c.fill();
    c.fillStyle = ART.lin(c, 0, 10, 0, 50, [pal.beak[0], pal.beak[1]]); c.beginPath(); c.ellipse(116, 30, 78, 27, -0.05, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(100, 18, 34, 6, -0.05, 0, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(150, 22, 4, 2.5, 0, 0, 7); c.fill();
    // ojo con brillo y ceja
    c.save(); c.translate(52, -34); c.scale(1, blink); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 30, 36, 0, 0, 7); c.fill();
    c.fillStyle = '#2b1b10'; c.beginPath(); c.ellipse(7, 3, 17, 22, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(13, -6, 6, 0, 7); c.arc(3, 12, 3, 0, 7); c.fill(); c.restore();
    c.strokeStyle = d[2]; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(20, -82); c.quadraticCurveTo(52, -96 - talk * 4, 80, -76); c.stroke();
    // pajarita
    c.save(); c.translate(10, 118 - 0); c.rotate(Math.sin(t * 2.5) * .06); const bw = ART.lin(c, 0, -30, 0, 30, pal.bow);
    c.fillStyle = bw; c.beginPath(); c.moveTo(0, 0); c.lineTo(-62, -34); c.quadraticCurveTo(-72, 0, -62, 34); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, 0); c.lineTo(62, -34); c.quadraticCurveTo(72, 0, 62, 34); c.closePath(); c.fill();
    c.fillStyle = pal.bow[1]; ART.rr(c, -13, -17, 26, 34, 9); c.fill(); c.restore();
    c.restore();
  },
  bubble(c, text, x, y, pal, pop = 1) {   // bocadillo con rabito a la izquierda; (x, y) = esquina sup. izq.
    c.save(); c.font = `800 38px ${pal.font}`; const w = c.measureText(text).width + 64, h = 84, s = 0.7 + 0.3 * Math.min(1, pop);
    c.translate(x, y + h); c.scale(s, s); c.translate(0, -h); c.globalAlpha = Math.min(1, pop * 2);
    c.fillStyle = pal.bubble; c.strokeStyle = pal.bubbleLine; c.lineWidth = 5; c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 14;
    ART.rr(c, 0, 0, w, h, 28); c.fill(); c.shadowBlur = 0; c.stroke();
    c.fillStyle = pal.bubble; c.beginPath(); c.moveTo(-30, h - 8); c.lineTo(8, h - 46); c.lineTo(8, h - 10); c.fill();
    c.strokeStyle = pal.bubbleLine; c.beginPath(); c.moveTo(8, h - 46); c.lineTo(-30, h - 8); c.lineTo(8, h - 10); c.stroke();
    c.fillStyle = pal.bubble; c.fillRect(3, h - 44, 8, 32);
    c.fillStyle = pal.bubbleText; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 2); c.restore();
  },
  hud(c, pal, score = 0, name = 'Nivel 1 · Sol, La, Si') {
    c.fillStyle = pal.text; c.font = `700 34px ${pal.font}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(name, 30, 56);
    c.textAlign = 'right'; c.fillText('Puntos: ' + score, 1570, 56); c.fillStyle = '#e57373'; c.fillText('♥ ♥ ♥', 1570, 100);
  }
};

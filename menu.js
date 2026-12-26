// Menú principal («camino sinuoso por el estanque») y pantalla de Opciones, con estilo de cristal translúcido.
// Solo dibujo y entrada; la lógica del juego no cambia.
function glass(x, y, w, h, r, o) {
  o = o || {};
  g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = o.flat ? 0 : 18; g.shadowOffsetY = o.flat ? 0 : 6;
  g.fillStyle = o.tint || 'rgba(12,26,40,.62)'; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.restore();
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,' + (o.hi || 0.1) + ')'); gr.addColorStop(0.55, 'rgba(255,255,255,.02)'); gr.addColorStop(1, 'rgba(255,255,255,.04)');
  g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.strokeStyle = o.stroke || 'rgba(212,179,94,.4)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x + .75, y + .75, w - 1.5, h - 1.5, r); g.stroke();
}
function txt(s, x, y, size, weight, color, align) {
  g.font = (weight || 700) + ' ' + size + 'px Nunito, system-ui, sans-serif'; g.textAlign = align || 'center';
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fillStyle = color || '#f4efe0'; g.fillText(s, x, y); g.restore();
}

const Menu = (function () {
  let pos = 0, sel = 0, drag = null, btns = [], pads = [], msg = '', msgT = 0, pressed = null, inited = false, wanted = 1;
  const diffFor = i => unlockedDiff(i, wanted) ? wanted : 1;   // dificultad elegida, o la base si aún está bloqueada en ese nivel
  function pickDiff(d) { if (unlockedDiff(sel, d)) wanted = d; else { msg = 'Primero completa «' + DIFF_NAMES[d - 1] + '» 🔒'; msgT = 2; } }
  const D = 210, clampI = i => Math.max(0, Math.min(LEVELS.length - 1, i));
  function focus() {   // primer nivel sin superar (o el último)
    const pr = progress(); let i = LEVELS.findIndex((_, k) => !(pr[k] && pr[k].stars >= 1)); if (i < 0) i = LEVELS.length - 1; return i;
  }
  function btn(x, y, w, h, label, fn, o) {
    o = o || {}; const down = pressed && pressed.fn === fn;
    glass(x, y, w, h, o.r || h / 2, { tint: o.on ? 'rgba(47,111,112,.92)' : o.tint, hi: down ? 0.3 : 0.1, stroke: o.on ? 'rgba(212,179,94,.8)' : undefined });
    txt(label, x + w / 2, y + h / 2 + (o.size || 22) * 0.35, o.size || 22, o.weight || 700, o.color);
    btns.push({ x, y, w, h, fn });
  }
  function seg(x, y, items, cur, fn) {   // selector de varias opciones
    items.forEach((it, i) => btn(x + i * 178, y, 168, 46, it[1], () => fn(it[0]), { on: it[0] === cur, size: 19 }));
  }
  function play(i) {
    if (!student) { openCreate(); return; }
    if (!unlocked(i)) { msg = 'Primero supera el nivel ' + i + ' 🔒'; msgT = 2; return; }
    who.style.display = 'none';
    if (!Tut.seen()) { Tut.begin(() => startLevel(i, diffFor(i))); return; }   // primera vez: tutorial antes del nivel
    startLevel(i, diffFor(i));
  }
  function padPos(i) { const u = i - pos; return { x: 640 + u * D, y: 400 + Math.sin(i * 1.1) * 52 + Math.sin(u * 0.5) * 0 }; }
  function lilyPad(x, y, r, locked, done, t0) {
    g.save(); g.translate(x, y); g.scale(1, 0.6);
    g.shadowColor = 'rgba(0,40,70,.4)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
    const gr = g.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r);
    if (locked) { gr.addColorStop(0, '#5a6a74'); gr.addColorStop(1, '#2a3640'); } else if (done) { gr.addColorStop(0, '#a3a86a'); gr.addColorStop(1, '#3f5a2a'); } else { gr.addColorStop(0, '#6f8f6a'); gr.addColorStop(1, '#2c4a3a'); }
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, 0.35, Math.PI * 2 - 0.0); g.arc(0, 0, r, 0, 0.0); g.closePath(); g.fill(); g.shadowBlur = 0;
    g.strokeStyle = 'rgba(232,217,176,.16)'; g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { const a = 0.7 + k * 0.85; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * .92, Math.sin(a) * r * .92); g.stroke(); }
    g.strokeStyle = 'rgba(232,217,176,.3)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r - 2, 0.5, Math.PI * 2 - 0.1); g.stroke();
    g.restore();
  }
  function draw(dt) {
    if (!inited) { inited = true; sel = focus(); pos = sel; }
    if (!drag) pos += (sel - pos) * Math.min(1, dt * 9);
    if (msgT > 0) msgT -= dt;
    btns = []; pads = [];
    const pr = progress(), N = LEVELS.length;
    // estanque
    g.save(); g.shadowColor = 'rgba(0,40,70,.35)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
    const wg = g.createLinearGradient(0, 225, 0, 580); wg.addColorStop(0, 'rgba(47,111,122,.75)'); wg.addColorStop(1, 'rgba(16,48,58,.9)');
    g.fillStyle = wg; g.beginPath(); g.roundRect(30, 232, W - 60, 346, 170); g.fill(); g.restore();
    g.strokeStyle = 'rgba(212,179,94,.35)'; g.lineWidth = 2; g.beginPath(); g.roundRect(30, 232, W - 60, 346, 170); g.stroke();
    g.strokeStyle = 'rgba(232,217,176,.12)'; g.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) { const r = ((t * 0.18 + k * 0.2) % 1); g.globalAlpha = (1 - r) * 0.8; g.beginPath(); g.ellipse(640 + Math.sin(k * 2.1) * 380, 400 + Math.cos(k * 1.7) * 90, 40 + r * 120, 14 + r * 40, 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
    // sendero
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); for (let u = pos - 4; u <= pos + 4; u += 0.1) { const q = padPos(u); u === pos - 4 ? g.moveTo(q.x, q.y) : g.lineTo(q.x, q.y); } };
    g.strokeStyle = 'rgba(232,217,176,.08)'; g.lineWidth = 34; path(); g.stroke();
    g.strokeStyle = 'rgba(232,217,176,.55)'; g.lineWidth = 3; g.setLineDash([2, 16]); path(); g.stroke(); g.restore();
    // nenúfares (los lejanos primero)
    const order = [...Array(N).keys()].filter(i => Math.abs(i - pos) < 3.6).sort((a, b) => Math.abs(b - pos) - Math.abs(a - pos));
    for (const i of order) {
      const d = Math.abs(i - pos), s = 1 - Math.min(1, d) * 0.4 - Math.max(0, d - 1) * 0.06, p = padPos(i), r = 84 * s, ok = unlocked(i), res = pr[i], done = !!(res && res.stars >= 1);
      g.globalAlpha = Math.max(0.25, 1 - Math.max(0, d - 1.2) * 0.4) * (ok ? 1 : 0.8);
      lilyPad(p.x, p.y, r, !ok, done);
      txt(ok ? String(i + 1) : '🔒', p.x, p.y + 12 * s, ok ? 56 * s : 40 * s, 800);
      if (res) { g.font = Math.round(24 * s) + 'px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('⭐'.repeat(res.stars) + '☆'.repeat(3 - res.stars), p.x, p.y + r * 0.6 + 34 * s); }
      g.globalAlpha = 1;
      pads.push({ i, x: p.x, y: p.y, r: r });
    }
    // pato que señala el nivel actual
    const c = padPos(sel), cp = padPos(pos), s0 = 1 - Math.min(1, Math.abs(sel - pos)) * 0.4;
    drawDuck(cp.x, cp.y - 72 * s0 + Math.sin(t * 3) * 5, 1.25 * s0 + 0.2, 1, null, t * 9);
    // título y datos del nivel
    drawDuck(468, 50, 1.05, 1, null, t * 6);
    txt('Hungry Oboe', 700, 76, 60, 800);
    const df = diffFor(sel), lv = levelFor(LEVELS[sel], df), res = record(sel, df);
    glass(240, 112, 800, 92, 28);
    txt('Nivel ' + (sel + 1) + ' · ' + lv.name, 640, 150, 32, 800);
    txt((lv.rhythm ? '🥁 Ritmo · ' : '📖 Lectura · ') + lv.notes.map(NOTE_LABEL).join(' · ') + (res.stars || res.best ? '   ·   ⭐ ' + res.stars + '   ' + res.best + ' pts' : ''), 640, 184, 20, 600, '#d8cfb8');
    // selector de dificultad
    [1, 2, 3].forEach((d, i) => btn(340 + i * 205, 210, 190, 44, (!unlockedDiff(sel, d) ? '🔒 ' : record(sel, d).stars ? '✓ ' : '') + DIFF_NAMES[d], () => pickDiff(d), { on: d === df, size: 20 }));
    // barra superior
    const av = student ? avatarOf(student) : null;
    btn(24, 22, 220, 54, (av ? av.e + ' ' : '👤 ') + (student || 'Crear perfil'), () => { if (!student) { openCreate(); return; } ensureStudent(); who.style.display = 'none'; state = 'profile'; }, { size: 22 });
    btn(256, 22, 150, 54, '🏆 ' + (student && S && loadedFor === student ? achCount() + '/' + ACH.length : 'Logros'), () => { if (!student) { openCreate(); return; } ensureStudent(); who.style.display = 'none'; state = 'ach'; }, { size: 22 });
    btn(W - 24 - 170, 22, 170, 54, '⚙ Opciones', () => { state = 'options'; }, { size: 22 });
    // controles
    btn(240, 606, 60, 60, '◀', () => go(sel - 1), { size: 26 });
    btn(980, 606, 60, 60, '▶', () => go(sel + 1), { size: 26 });
    btn(330, 602, 620, 68, unlocked(sel) ? '▶  Jugar nivel ' + (sel + 1) : '🔒 Nivel bloqueado', () => play(sel), { on: unlocked(sel), size: 30, weight: 800 });
    if (msgT > 0) { glass(440, 540, 400, 44, 22, { tint: 'rgba(150,60,55,.8)' }); txt(msg, 640, 570, 20, 700); }
    else txt('Desliza o usa ◀ ▶ para moverte por el estanque', 640, 696, 16, 600, 'rgba(255,255,255,.85)');
  }
  function go(i) { sel = clampI(i); }
  // ---- Opciones ----
  function opt() {
    btns = []; pads = [];
    glass(110, 96, 1060, 580, 34, { tint: 'rgba(10,22,34,.7)' });
    txt('⚙ Opciones', 640, 78, 44, 800);
    btn(24, 22, 150, 54, '← Volver', () => { state = 'menu'; }, { size: 22 });
    const lab = (s, y) => txt(s, 160, y, 24, 700, '#fff', 'left');
    lab('🔊 Fondo', 160); seg(400, 134, [['metro', 'Metrónomo'], ['base', 'Base musical'], ['off', 'Sin sonido']], mixMode, k => { mixMode = k; try { localStorage.setItem('hungry_oboe_mix', k); } catch (e) {} previewMix(); });
    txt('Efectos', 950, 160, 22, 700, '#fff', 'left'); btn(1040, 134, 100, 46, sfxOn ? 'Sí' : 'No', () => { setSfx(!sfxOn); SFX.hit(); }, { on: sfxOn, size: 19 });
    lab('🧊 Vista 3D', 236); seg(400, 208, [['0', 'No'], ['1', R3.failed() ? 'No disponible' : 'Sí']], view3d ? '1' : '0', k => { if ((k === '1') !== view3d) R3.toggle(); });
    lab('🎵 Afinación: La =', 310);
    btn(400, 282, 56, 46, '−', () => setA4(A4 - 1), { size: 26 }); txt(A4 + ' Hz', 548, 314, 26, 800); btn(640, 282, 56, 46, '+', () => setA4(A4 + 1), { size: 26 });
    btn(720, 282, 190, 46, 'Poner 442', () => setA4(442), { size: 19 });
    btn(160, 366, 320, 56, '🎤 Probar micrófono', () => { who.style.display = 'none'; MicTest.open(); }, { size: 21 });
    btn(500, 366, 320, 56, '🎙 Visor de sonido', () => { who.style.display = 'none'; state = 'viz'; }, { size: 21 });
    btn(840, 366, 280, 56, '⚙ Configurar niveles', () => openConfig(), { size: 21 });
    lab('⏱ Sincronía:', 450 + 0); btn(400, 436, 56, 44, '−', () => setSyncMs(syncMs - 10), { size: 24 }); txt((syncMs > 0 ? '+' : '') + syncMs + ' ms', 548, 468, 24, 800); btn(640, 436, 56, 44, '+', () => setSyncMs(syncMs + 10), { size: 24 });
    txt('(si ves las notas pasar tarde/pronto respecto al sonido)', 720, 468, 15, 600, 'rgba(255,255,255,.8)', 'left');
    btn(480, 486, 340, 44, '🎼 Armonía con tus notas: ' + (Harm.on ? 'Sí' : 'No'), () => { Harm.set(!Harm.on); previewMix(); }, { on: Harm.on, size: 19 });
    btn(160, 486, 300, 44, '🔓 Todos los niveles: ' + (unlockAll ? 'Sí' : 'No'), () => { unlockAll = !unlockAll; try { localStorage.setItem('hungry_oboe_unlock', unlockAll ? '1' : '0'); } catch (e) {} }, { on: unlockAll, size: 19 });
    btn(840, 486, 280, 44, '🎓 Ver el tutorial', () => Tut.begin(() => toMenu()), { size: 19 });
    txt('PARA DESARROLLO', 160, 552, 16, 800, 'rgba(255,255,255,.7)', 'left');
    [[ 'perfil', '🛠 Borrar perfil' ], [ 'logros', '🛠 Borrar logros' ]].forEach(([k, label], i) => {
      const arm = devArm.k === k && performance.now() - devArm.t < 3000;
      btn(160 + i * 300, 564, 280, 46, arm ? '¿Seguro? Toca otra vez' : label, () => devAction(k), { size: 18, tint: arm ? 'rgba(198,40,40,.85)' : undefined });
    });
    btn(760, 564, 360, 46, '🎹 Sonido al pulsar tecla: ' + (keySound ? 'Sí' : 'No'), () => setKeySound(!keySound), { on: keySound, size: 18 });
    txt('Teclas de prueba (sin oboe): 1, 2, 3… = notas del nivel de izquierda a derecha, Q = primera nota desafinada', 640, 630, 16, 600, 'rgba(255,255,255,.8)');
  }
  function setA4(v) { A4 = Math.max(430, Math.min(450, v)); try { localStorage.setItem('hungry_oboe_a4', String(A4)); } catch (e) {} }
  // ---- Entrada ----
  function down(p) {
    pressed = null; drag = { x: p.x, y: p.y, pos0: pos, moved: false };
    for (const b of btns) if (hit(b, p)) { pressed = b; break; }
  }
  function move(p) {
    if (!drag || state !== 'menu' || pressed) return;
    const dx = p.x - drag.x; if (Math.abs(dx) > 10) drag.moved = true;
    if (drag.moved) { pos = Math.max(-0.4, Math.min(LEVELS.length - 0.6, drag.pos0 - dx / D)); sel = clampI(Math.round(pos)); }
  }
  function up(p) {
    if (!drag) return; const d = drag; drag = null;
    if (pressed) { const b = pressed; pressed = null; if (hit(b, p)) { SFX.tick(); b.fn(); } return; }
    if (state !== 'menu' || d.moved) return;
    let best = null; for (const q of pads) if (Math.hypot(p.x - q.x, (p.y - q.y) * 1.6) < q.r * 1.05 && (!best || Math.abs(q.i - sel) < Math.abs(best.i - sel))) best = q;
    if (best) { SFX.tick(); if (best.i === sel) play(best.i); else go(best.i); }
  }
  function key(e) {
    if (state !== 'menu') return;
    if (e.key === 'ArrowLeft') go(sel - 1); else if (e.key === 'ArrowRight') go(sel + 1); else if (e.key === 'Enter' || e.key === ' ') play(sel);
  }
  return { draw, opt, down, move, up, key, focus() { sel = focus(); }, reset() { inited = false; } };
})();

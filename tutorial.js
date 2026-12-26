// Tutorial en pantalla (≈1 min): micrófono → tocar la nota en el foco → afinación → mantener y seguir el pulso.
// Poco texto, pato guía (sin nombre), botón «Saltar». Se lanza solo antes del primer nivel de cada alumno y se repite desde Opciones.
const Tut = (function () {
  const TOL = 25, HOLD = 0.5, PULSE_NEED = 2.5, BPM = 72;
  let step = 0, st = 0, ok = 0, heard = 0, done = 0, wrong = 0, noteX = 0, onEnd = null, lastBeat = -1, cheer = '', hintShown = '';
  const STEPS = [
    { id: 'mic', note: null },
    { id: 'note', note: 'G4' },
    { id: 'tune', note: 'A4' },
    { id: 'pulse', note: 'B4' }
  ];
  const SKIP = { x: 1280 - 190, y: 12, w: 170, h: 44 }, NEXT = { x: 1280 - 250, y: 640, w: 230, h: 56 };
  function seen() { try { const s = db().students[student]; return !!(s && s.tut); } catch (e) { return false; } }
  function mark() { if (!student) return; const d = db(), s = d.students[student] = d.students[student] || { levels: {} }; s.tut = 1; saveDb(d); }
  function pitch() {   // micrófono; con teclas de prueba (1 = nota perfecta, Q = alta, W = baja)
    const m = cur() && cur().note ? parse(cur().note).midi : 67;
    if (keys['1']) return { midi: m, cents: 0 };
    if (keys['q']) return { midi: m, cents: 40 };
    if (keys['w']) return { midi: m, cents: -40 };
    return currentPitch();
  }
  const cur = () => STEPS[step];
  function begin(cb) {
    onEnd = cb || null; state = 'tut'; who.style.display = 'none'; go(0);
  }
  function go(i) { step = i; st = 0; ok = 0; heard = 0; done = 0; wrong = 0; noteX = W + 30; lastBeat = -1; cheer = ''; hintShown = ''; }
  function finish() {
    mark(); const cb = onEnd; onEnd = null;
    if (cb) cb(); else toMenu();
  }
  function say() {   // texto de la viñeta según el paso
    const c = cur(), p = pitch();
    if (cheer) return cheer;
    if (c.id === 'mic') {
      if (micTried && !micOn) return 'No te oigo todavía. Mira si has dado permiso al micrófono o toca «Seguir».';
      return '¡Hola! Soy sin nombre 🦆 Toca una nota con tu oboe para que te oiga.';
    }
    const lab = SOLFEO[c.note[0]];
    if (c.id === 'note') {
      if (wrong > 1.2 && p) return 'Ahora suena ' + NOTE_NAMES[p.midi % 12] + '. ¡Busca el ' + lab + '!';
      return 'Cuando la nota llegue al foco, ¡tócala! Esta es un ' + lab + '.';
    }
    if (c.id === 'tune') {
      if (p && p.midi === parse(c.note).midi) { if (p.cents > TOL) return 'Muy alta ↓ Baja un poco.'; if (p.cents < -TOL) return 'Muy baja ↑ Sube un poco.'; return '¡Eso es! Mantenla en el centro verde.'; }
      return 'Mira el medidor: el punto debe quedar en el verde del centro. Toca el ' + lab + '.';
    }
    return 'Mantén el ' + lab + ' y sigue el pulso: ¡1, 2, 3, 4!';
  }
  function update(dt) {
    st += dt; const c = cur(), p = pitch();
    if (done > 0) { done -= dt; if (done <= 0) { if (step + 1 < STEPS.length) go(step + 1); else finish(); } return; }
    if (c.id === 'mic') {
      if (p) heard += dt; else heard = Math.max(0, heard - dt);
      if (heard >= 0.4) win('¡Te oigo! 🎶');
      return;
    }
    const target = parse(c.note).midi, tol = c.id === 'tune' ? TOL : 35;
    if (c.id !== 'pulse') noteX = Math.max(ZONE_C, noteX - 260 * dt); else noteX = ZONE_C;
    const inZone = noteX <= ZONE_X1, right = p && p.midi === target;
    const good = inZone && right && Math.abs(p.cents) <= (c.id === 'pulse' ? 30 : tol);
    if (inZone && p && !right) wrong += dt; else wrong = Math.max(0, wrong - dt);
    c.good = good; c.near = inZone && right && !good;
    if (c.id === 'pulse') {
      const b = Math.floor(st * BPM / 60);
      if (b !== lastBeat) { lastBeat = b; SFX.tick(); }
      if (good) ok += dt; else ok = Math.max(0, ok - dt * 0.5);
      if (ok >= PULSE_NEED) win('🎉 ¡Lo has conseguido! ¡A comer notas!');
    } else {
      if (good) ok += dt; else ok = Math.max(0, ok - dt * 0.5);
      if (ok >= (c.id === 'tune' ? 0.7 : HOLD)) win(c.id === 'note' ? '¡Muy bien! 🎯' : '¡Afinadísima! 🎯');
    }
  }
  function win(msg) {
    cheer = msg; done = 1.3; SFX.hit(); const y = cur().note ? noteY(parse(cur().note).step) : 200;
    if (!PX.hit(ZONE_C, y, true)) FX.burst(ZONE_C, y);
  }
  function staff(c) {
    PX.zone({ reading: true, x0: ZONE_X0, x1: ZONE_X1, inZone: noteX <= ZONE_X1, good: !!c.good, near: !!c.near });
    if (!PX.on()) { g.fillStyle = 'rgba(10,20,40,.55)'; g.beginPath(); g.roundRect(STAFF_X0 - 20, STAFF_BOTTOM - 4 * LINE_GAP - 80, STAFF_X1 - STAFF_X0 + 40, 4 * LINE_GAP + 170, 24); g.fill(); }
    g.strokeStyle = 'rgba(225,232,240,.62)'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) { const y = STAFF_BOTTOM - i * LINE_GAP; g.beginPath(); g.moveTo(STAFF_X0, y); g.lineTo(STAFF_X1, y); g.stroke(); }
    g.fillStyle = '#e9e2cf'; g.font = CLEF_SIZE + 'px Georgia, serif'; g.textAlign = 'center'; g.fillText('𝄞', STAFF_X0 + 56, STAFF_BOTTOM + CLEF_DY);
    g.fillStyle = 'rgba(244,239,224,.5)'; g.fillRect(ZONE_C - 1.5, STAFF_BOTTOM - 4 * LINE_GAP - 60, 3, 4 * LINE_GAP + 120);
  }
  function bubble(text) {
    g.font = '800 26px Nunito, system-ui, sans-serif';
    const maxW = 760, words = text.split(' '), lines = []; let line = '';
    for (const w of words) { const t2 = line ? line + ' ' + w : w; if (g.measureText(t2).width > maxW && line) { lines.push(line); line = w; } else line = t2; }
    lines.push(line);
    const w = Math.min(maxW + 40, Math.max(...lines.map(l => g.measureText(l).width)) + 44), h = lines.length * 34 + 22, x = 178, y = 664 - h - 20, tx = 176, ty = 664;
    const k = Math.min(1, st / 0.3), pop = 0.9 + 0.1 * (1 - Math.pow(1 - k, 3));
    g.save(); g.translate(tx, ty); g.scale(pop, pop); g.translate(-tx, -ty);
    g.shadowColor = 'rgba(0,30,60,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
    g.fillStyle = '#f4efe0'; g.strokeStyle = cheer ? '#4f9d84' : '#c9a552'; g.lineWidth = 3.5; g.lineJoin = 'round';
    g.beginPath(); g.roundRect(x, y, w, h, 20); g.moveTo(x + 22, y + h - 2); g.lineTo(tx, ty); g.lineTo(x + 52, y + h - 2); g.fill(); g.stroke();
    g.shadowBlur = 0; g.shadowOffsetY = 0; g.shadowColor = 'transparent';
    g.fillStyle = '#f4efe0'; g.beginPath(); g.moveTo(x + 26, y + h - 3); g.lineTo(tx + 1, ty - 6); g.lineTo(x + 48, y + h - 3); g.closePath(); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#1b2a36'; lines.forEach((l, i) => g.fillText(l, x + w / 2, y + 36 + i * 34));
    g.restore();
  }
  function btn(b, label, col) { g.fillStyle = col; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, b.h / 2); g.fill(); g.strokeStyle = 'rgba(212,179,94,.6)'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#f4efe0'; g.font = '700 22px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 8); }
  function pulseRow(c) {   // cuatro pulsos; el actual late
    const b = st * BPM / 60, cur = Math.floor(b) % 4, f = b - Math.floor(b);
    for (let i = 0; i < 4; i++) {
      const x = 640 + (i - 1.5) * 90, y = 200, on = i === cur, r = 24 + (on ? 14 * Math.pow(1 - f, 2) : 0);
      g.fillStyle = on ? '#e0bd62' : 'rgba(244,239,224,.28)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = '#1b2a36'; g.font = 'bold 26px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), x, y + 9);
    }
  }
  function draw(dt) {
    const c = cur(), p = pitch();
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '26px Nunito, system-ui, sans-serif'; g.fillText('Tutorial', 24, 40);
    for (let i = 0; i < STEPS.length; i++) { g.fillStyle = i < step ? '#7fd8be' : i === step ? '#e0bd62' : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(W / 2 - 45 + i * 30, 32, 8, 0, 7); g.fill(); }
    staff(c);
    Viz.strip(150, 64, STAFF_X1 - STAFF_X0 - 20, 66, c.id === 'tune' ? TOL : 35);
    if (c.note) {
      const n = parse(c.note), y = noteY(n.step), a = Math.min(1, Math.max(0, (W + 30 - noteX) / 120));
      if (c.id === 'pulse') pulseRow(c);
      const col = c.good ? '#7fd8be' : c.near ? '#e0bd62' : '#f4efe0';
      g.globalAlpha = Math.max(0.15, a); drawNote(noteX, y, col, n.step, true, n.acc, true);
      drawDuck(noteX, DUCK_Y + Math.sin(t * 2 + step) * 6, 1, -1, c.good ? '#7fd8be' : c.near ? '#e0bd62' : null, t * 12); g.globalAlpha = 1;
      if (noteX <= ZONE_X1) {   // barra de mantener la nota
        const need = c.id === 'pulse' ? PULSE_NEED : c.id === 'tune' ? 0.7 : HOLD;
        g.fillStyle = '#ffffff30'; g.fillRect(noteX - 40, y - 100, 80, 9); g.fillStyle = '#7fd8be'; g.fillRect(noteX - 40, y - 100, 80 * Math.min(1, ok / need), 9);
      }
    } else {   // paso 0: ondas que salen del oboe
      const r = (st * 0.8) % 1; g.strokeStyle = 'rgba(127,216,190,' + (0.5 * (1 - r)).toFixed(2) + ')'; g.lineWidth = 4; g.beginPath(); g.arc(ZONE_C, noteY(4), 40 + r * 90, 0, 7); g.stroke();
      g.fillStyle = heard > 0 ? '#7fd8be' : '#f4efe0'; g.font = '64px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🎶', ZONE_C, noteY(4) + 22);
    }
    Msg.pose(74, 672, 1.1, cheer ? 'cheer' : (c.good ? 'happy' : wrong > 1.2 ? 'oops' : 'idle'), t, true);
    bubble(say());
    btn(SKIP, 'Saltar ⏭', 'rgba(58,74,86,.85)');
    if (!done && (st > 12 || (c.id === 'mic' && micTried && !micOn))) btn(NEXT, 'Seguir ➡', 'rgba(47,111,112,.92)');
    FX.draw(g);
  }
  function click(p) {
    if (hit(SKIP, p)) { SFX.tick(); finish(); return; }
    if (!done && (st > 12 || (cur().id === 'mic' && micTried && !micOn)) && hit(NEXT, p)) { SFX.tick(); if (step + 1 < STEPS.length) go(step + 1); else finish(); }
  }
  return { begin, update, draw, click, seen };
})();

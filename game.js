// Hungry Oboe · núcleo del juego (paso 2)
const cv = document.getElementById('c'), g = cv.getContext('2d');
const W = cv.width, H = cv.height;
const A4 = 442;

// ---------- Notas ----------
const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SOLFEO = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
// Notas: letra + alteración opcional (# sostenido, b bemol) + octava. Ej.: 'G4', 'F#4', 'Bb4'. Sol♯ y La♭ suenan igual (mismo midi) pero se escriben distinto.
function parse(n) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n), l = m[1], acc = m[2], o = +m[3], d = acc === '#' ? 1 : acc === 'b' ? -1 : 0;
  return { id: n, acc, label: SOLFEO[l] + (d > 0 ? '♯' : d < 0 ? '♭' : ''), step: STEP[l] + 7 * (o - 4), midi: 12 * (o + 1) + SEMI[l] + d };
}

// ---------- Pentagrama ----------
const STAFF_X0 = 150, STAFF_X1 = W - 60, LINE_GAP = 26, STAFF_BOTTOM = 330; // línea inferior = Mi4 (step 2)
const CLEF_SIZE = 150, CLEF_DY = 10;   // clave de Sol: su espiral debe quedar centrada en la 2.ª línea
const noteY = step => STAFF_BOTTOM - (step - 2) * LINE_GAP / 2;
const MONSTER_X = 110, ZONE_X0 = 190, ZONE_X1 = 330;
const LINE_X = 330, PPB = 150;   // modo ritmo: línea de toque y píxeles por pulso

// ---------- Entrada de altura: micrófono o teclado (pruebas) ----------
let audioCtx, analyser, abuf, micOn = false;
const keys = {};
addEventListener('keydown', e => keys[e.key] = true);
addEventListener('keyup', e => keys[e.key] = false);
function currentPitch() {
  if (L && state === 'play') {
    for (let i = 0; i < bins.length; i++) if (keys[String(i + 1)]) return { midi: bins[i].midi, cents: 0 };
    if (keys['q']) return { midi: bins[0].midi, cents: 40 }; // primera nota desafinada
  }
  if (!micOn) return null;
  analyser.getFloatTimeDomainData(abuf);
  const r = detectPitch(abuf, audioCtx.sampleRate);
  return r ? freqToNote(r.freq, A4) : null;
}
async function startMic() {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    audioCtx = ensureAudio();
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 4096;
    audioCtx.createMediaStreamSource(s).connect(analyser); abuf = new Float32Array(4096); micOn = true;
  } catch (e) { micOn = false; }
}


// ---------- Progreso por alumno (localStorage) ----------
const KEY = 'hungry_oboe_v1';
function db() { try { return JSON.parse(localStorage.getItem(KEY)) || { students: {}, last: '' }; } catch (e) { return { students: {}, last: '' }; } }
function saveDb(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
function progress() { const d = db(); return (d.students[student] || { levels: {} }).levels; }
function saveResult(i, stars, sc) {
  if (fromConfig || !student) return;
  const d = db(); const st = d.students[student] = d.students[student] || { levels: {} };
  const prev = st.levels[i] || { stars: 0, best: 0 };
  st.levels[i] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, sc) };
  d.last = student; saveDb(d);
}
let unlockAll = (function () { try { return localStorage.getItem('hungry_oboe_unlock') === '1'; } catch (e) { return false; } })(), fromConfig = false;
function unlocked(i) { return unlockAll || i === 0 || (progress()[i - 1] || { stars: 0 }).stars >= 1; }
const starsFor = m => m <= 1 ? 3 : m <= 4 ? 2 : 1;

// ---------- Estado ----------
let state = 'menu', levelIdx = 0, L = null, score = 0, popups = [], student = '', notes, bins, flying, misses, t = 0, mouth = 0, chomp = 0, msg = '', last = 0;
function startLevel(i) {
  ensureStudent(); touchProfile();
  levelIdx = i; L = LEVELS[i];
  const parsed = L.notes.map(parse);
  bins = parsed.map(n => ({ ...n, count: 0 }));
  notes = []; flying = []; scared = []; misses = 0; score = 0; popups = []; spawnT = 1; state = 'play';
  nowBeat = -1; nextOnset = 4; beatFb = 0; accelMul = 1; Msg.reset();
  if (L.rhythm) { if (actx) startClock(L.bpm); else beatFb = -0.3 * L.bpm / 60; }
  else if (mixMode === 'base') startClock(84, true);   // en niveles de lectura la base suena de fondo (no afecta al juego)
}
let accelMul = 1, scared = [];
const ACCEL_STEP = 0.04, ACCEL_MAX = 1.6;   // +4 % por acierto, hasta ×1,6
const bpmNow = () => L.bpm * accelMul;
function bump() {
  if (!L.accel) return;
  accelMul = Math.min(ACCEL_MAX, rnd2(accelMul + ACCEL_STEP));
  if (L.rhythm && actx && clockTimer) setClockBpm(bpmNow());
}
const rnd2 = v => Math.round(v * 100) / 100;
let spawnT = 0, nowBeat = 0, nextOnset = 4, beatFb = 0;
function remaining(b) { return L.perNote - b.count - notes.filter(n => n.bin === b).length - flying.filter(n => n.bin === b).length; }
function spawn() {
  const open = bins.filter(b => remaining(b) > 0);
  if (!open.length) return;
  const b = open[Math.floor(Math.random() * open.length)];
  notes.push({ bin: b, x: W + 30, hold: 0, done: false, tIn: null, centsSum: 0, centsN: 0 });
}

function addScore(n) {
  const zoneTime = (ZONE_X1 - ZONE_X0) / (L.speed * accelMul), react = t - n.tIn;
  const speedF = Math.max(0, Math.min(1, 1 - (react - L.hold) / (zoneTime - L.hold))); // 1 = muy rápido
  const tuneF = Math.max(0, 1 - (n.centsSum / Math.max(1, n.centsN)) / L.tol);          // 1 = clavada
  const pts = Math.round(60 + 20 * speedF + 20 * tuneF);
  score += pts; popups.push({ x: n.x, y: noteY(n.bin.step) - 40, pts, t: 0 }); FX.burst(n.x, noteY(n.bin.step));
  onHit({ midi: n.bin.midi, cents: n.centsSum / Math.max(1, n.centsN), fast: react <= L.hold + 0.35 });
}

function spawnR() {
  const open = bins.filter(b => remaining(b) > 0);
  if (!open.length) return false;
  const b = open[Math.floor(Math.random() * open.length)], d = L.figs[Math.floor(Math.random() * L.figs.length)];
  const ahead = (W + 60 - LINE_X) / PPB; if (nowBeat >= 0 && nextOnset < nowBeat + ahead - 0.5) nextOnset = Math.ceil(nowBeat + ahead);   // si el flujo se vació (nota repetida), entra por la derecha, no en el pasado
  notes.push({ bin: b, onset: nextOnset, d, onTune: 0, resolved: false, failed: false, x: W + 60, done: false });
  nextOnset += d + (L.gap || 0); return true;
}
function updateRhythm(dt) {
  if (actx && clockTimer) nowBeat = beatNow(); else { beatFb += dt * bpmNow() / 60; nowBeat = beatFb; }
  const ahead = (W + 60 - LINE_X) / PPB;
  while (nextOnset - nowBeat < ahead && spawnR());
  const p = currentPitch(), spb = 60 / bpmNow();
  for (const n of notes) {
    n.x = LINE_X + (n.onset - nowBeat) * PPB;
    n.active = !n.resolved && nowBeat >= n.onset && nowBeat <= n.onset + n.d;
    n.good = n.active && p && p.midi === n.bin.midi && Math.abs(p.cents) <= L.tol;
    n.near = n.active && p && p.midi === n.bin.midi && !n.good;
    if (n.good && n.firstLag === undefined) n.firstLag = (nowBeat - n.onset) * 60 / bpmNow();
    if (n.good) { n.onTune += dt; n.centsSum = (n.centsSum || 0) + Math.abs(p.cents); n.centsN = (n.centsN || 0) + 1; }
    if (!n.resolved && nowBeat > n.onset + n.d) {
      n.resolved = true; n.cover = n.onTune / (n.d * spb);
      if (n.cover >= (L.cover || 0.65)) {
        const tuneF = Math.max(0, 1 - (n.centsSum / Math.max(1, n.centsN)) / L.tol), pts = Math.round(50 + 30 * Math.min(1, n.cover) + 20 * tuneF);
        score += pts; popups.push({ x: LINE_X, y: noteY(n.bin.step) - 40, pts, t: 0 }); FX.burst(LINE_X, noteY(n.bin.step));
        onHit({ midi: n.bin.midi, cents: n.centsSum / Math.max(1, n.centsN), precise: n.firstLag !== undefined && n.firstLag <= 0.18, whole: n.d >= 2 && n.cover >= 0.95, rhythm: true });
        n.done = true; bump(); flying.push({ bin: n.bin, x0: LINE_X, y0: DUCK_Y, t: 0 });
      } else n.failed = true;
    }
    if (n.failed && n.x < MONSTER_X + 40) { n.done = true; misses++; onMiss(); chomp = 0.35; scared.push({ x: MONSTER_X + 40, t: 0 }); FX.burst(MONSTER_X + 60, DUCK_Y, 10, '#ffe082'); }
  }
  notes = notes.filter(n => !n.done); checkLose();
  for (const f of flying) f.t += dt / 0.7;
  for (const f of flying.filter(f => f.t >= 1)) { f.bin.count++; f.bin.landT = t; FX.burst(binX(bins.indexOf(f.bin)), BIN_Y + 10, 14); }
  flying = flying.filter(f => f.t < 1);
  if (state === 'play' && bins.every(b => b.count >= L.perNote)) { state = 'win'; FX.confetti(W); stopClock(); winBest = (progress()[levelIdx] || {}).best || 0; saveResult(levelIdx, starsFor(misses), score); onLevelEnd(); }
  for (const q of popups) q.t += dt; popups = popups.filter(q => q.t < 1);
}

function checkLose() { if (L.lives && misses >= L.lives && state === 'play') { state = 'lose'; stopClock(); } }

function update(dt) {
  Viz.sample(dt);
  if (state === 'play') trackTime(dt);
  for (const q of scared) q.t += dt; scared = scared.filter(q => q.t < 0.9);
  FX.update(dt); t += dt; mouth = (Math.sin(t * 8) + 1) / 2; if (chomp > 0) chomp -= dt;
  if (state !== 'play') return;
  if (L.rhythm) { updateRhythm(dt); return; }
  // Flujo continuo: separación constante entre notas (en píxeles). Una nota repetida tras un fallo entra enseguida por la derecha.
  spawnT -= dt;
  if (spawnT <= 0 && notes.reduce((m, n) => Math.max(m, n.x), -1e9) <= W + 30 - L.speed * L.spawn) spawn();
  const p = currentPitch();
  for (const n of notes) {
    n.x -= L.speed * accelMul * dt;
    const inZone = n.x >= ZONE_X0 && n.x <= ZONE_X1;
    n.inZone = inZone;
    n.good = inZone && p && p.midi === n.bin.midi && Math.abs(p.cents) <= L.tol;
    n.near = inZone && p && p.midi === n.bin.midi && !n.good; // altura bien, afinación no
    if (inZone && n.tIn === null) n.tIn = t;
    if (n.good) { n.centsSum += Math.abs(p.cents); n.centsN++; }
    if (n.good) n.hold += dt; else if (inZone) n.hold = Math.max(0, n.hold - dt * 0.5);
    if (n.hold >= L.hold) { n.done = true; addScore(n); bump(); flying.push({ bin: n.bin, x0: n.x, y0: DUCK_Y, t: 0 }); }
    else if (n.x < MONSTER_X + 40) { n.done = true; misses++; onMiss(); chomp = 0.35; scared.push({ x: MONSTER_X + 40, t: 0 }); FX.burst(MONSTER_X + 60, DUCK_Y, 10, '#ffe082'); }
  }
  notes = notes.filter(n => !n.done); checkLose();
  for (const f of flying) f.t += dt / 0.7;
  for (const f of flying.filter(f => f.t >= 1)) { f.bin.count++; f.bin.landT = t; FX.burst(binX(bins.indexOf(f.bin)), BIN_Y + 10, 14); }
  flying = flying.filter(f => f.t < 1);
  if (state === 'play' && bins.every(b => b.count >= L.perNote)) { state = 'win'; FX.confetti(W); stopClock(); winBest = (progress()[levelIdx] || {}).best || 0; saveResult(levelIdx, starsFor(misses), score); onLevelEnd(); }
  for (const q of popups) q.t += dt; popups = popups.filter(q => q.t < 1);
}

// ---------- Dibujo ----------
const binGap = () => Math.min(220, 1180 / bins.length);
function binX(i) { return W / 2 + (i - (bins.length - 1) / 2) * binGap(); }
const BIN_Y = 560, DUCK_Y = 462;   // estanques y carril de vuelo de los patos (bajo el pentagrama)
function drawStaff() {
  g.fillStyle = 'rgba(10,20,40,.55)'; g.beginPath(); g.roundRect(STAFF_X0 - 20, STAFF_BOTTOM - 4 * LINE_GAP - 80, STAFF_X1 - STAFF_X0 + 40, 4 * LINE_GAP + 170, 24); g.fill();
  g.strokeStyle = '#e8e0ff'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const y = STAFF_BOTTOM - i * LINE_GAP; g.beginPath(); g.moveTo(STAFF_X0, y); g.lineTo(STAFF_X1, y); g.stroke(); }
  g.fillStyle = '#e8e0ff'; g.font = CLEF_SIZE + 'px Georgia, serif'; g.textAlign = 'center'; g.fillText('𝄞', STAFF_X0 + 56, STAFF_BOTTOM + CLEF_DY);
  if (L.rhythm) drawBeatGrid(); else g.fillStyle = 'rgba(105,240,174,.12)', g.fillRect(ZONE_X0, STAFF_BOTTOM - 4 * LINE_GAP - 60, ZONE_X1 - ZONE_X0, 4 * LINE_GAP + 120);
}
function drawBeatGrid() {
  const top = STAFF_BOTTOM - 4 * LINE_GAP - 40, bot = STAFF_BOTTOM + 40;
  for (let k = Math.floor(nowBeat); k < nowBeat + (W - LINE_X) / PPB + 1; k++) {
    const x = LINE_X + (k - nowBeat) * PPB; if (x < STAFF_X0 + 90 || x > STAFF_X1) continue;
    g.strokeStyle = k % 4 === 0 ? 'rgba(232,224,255,.45)' : 'rgba(232,224,255,.15)'; g.lineWidth = k % 4 === 0 ? 3 : 1;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke();
  }
  g.strokeStyle = '#69f0ae'; g.lineWidth = 4; g.beginPath(); g.moveTo(LINE_X, top - 20); g.lineTo(LINE_X, bot + 20); g.stroke();
}
function drawNote(x, y, color, step, hollow, acc, whole) {   // whole = redonda (hueca, sin plica)
  g.strokeStyle = '#e8e0ff'; g.lineWidth = 2;
  if (step !== undefined) { // líneas adicionales
    for (let s = 0; s >= step; s -= 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
    for (let s = 12; s <= step; s += 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
  }
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 3; g.shadowColor = color; g.shadowBlur = 14;
  if (acc) { g.font = 'bold 34px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(acc === '#' ? '♯' : '♭', x - 30, y + 11); }
  if (whole) { if (!R3.on()) { g.beginPath(); g.ellipse(x, y, 18, 12, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#244a6b'; g.beginPath(); g.ellipse(x, y, 6, 9.5, 0.9, 0, 7); g.fill(); } g.shadowBlur = 0; return; }
  if (!R3.on()) { g.beginPath(); g.ellipse(x, y, 14, 10, -0.35, 0, 7); if (hollow) { g.lineWidth = 4; g.stroke(); g.fillStyle = '#1b1238'; g.beginPath(); g.ellipse(x, y, 8, 5, -0.35, 0, 7); g.fill(); } else g.fill(); }
  g.shadowBlur = 0; g.lineWidth = 3; g.beginPath(); const up = step !== undefined && step < 6; // plica
  if (up) { g.moveTo(x + 12, y - 2); g.lineTo(x + 12, y - 70); } else { g.moveTo(x - 12, y + 2); g.lineTo(x - 12, y + 70); } g.stroke();
}
// Pato de goma amarillo. (x, y) = centro; dir = -1 mira a la izquierda; glow = color de resplandor opcional.
function drawDuck(x, y, sc, dir, glow, flap) {
  g.save(); g.translate(x, y); g.scale(sc * dir, sc);
  if (glow) { g.shadowColor = glow; g.shadowBlur = 22; }
  g.fillStyle = '#ffd54f'; g.beginPath(); g.ellipse(0, 4, 26, 17, 0, 0, 7); g.fill();            // cuerpo
  g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(-36, -8, -34, -20); g.quadraticCurveTo(-24, -10, -12, -6); g.fill();   // cola
  g.beginPath(); g.arc(18, -14, 13, 0, 7); g.fill();                                              // cabeza
  g.shadowBlur = 0;
  g.fillStyle = '#ff9800'; g.beginPath(); g.moveTo(28, -15); g.quadraticCurveTo(40, -16, 40, -11); g.quadraticCurveTo(34, -8, 28, -9); g.closePath(); g.fill();   // pico
  g.fillStyle = '#212121'; g.beginPath(); g.arc(21, -18, 2.6, 0, 7); g.fill();                    // ojo
  g.fillStyle = '#ffb300'; g.beginPath(); g.ellipse(-3, 3 - Math.sin(flap) * 7, 15, 8, -0.5 + Math.sin(flap) * 0.5, 0, 7); g.fill();   // ala
  g.restore();
}
const cl01 = v => Math.max(0, Math.min(1, v)), ease = k => k * k * (3 - 2 * k);
function drawDucks() {
  for (const n of notes) {
    if (!n.dk) n.dk = { ph: Math.random() * 6.28, amp: 4 + Math.random() * 10, f: 1.6 + Math.random() * 2.2, fl: 9 + Math.random() * 7, sc: 0.92 + Math.random() * 0.16, ph2: Math.random() * 6.28 };
    const d = n.dk, fin = ease(cl01((W + 30 - n.x) / 150)), fout = ease(cl01((n.x - (STAFF_X0 + 20)) / 130)), a = Math.min(fin, fout);   // entrada y salida suaves
    if (a <= 0) continue;
    const wob = Math.sin(t * d.f + d.ph) * d.amp + Math.sin(t * d.f * 2.3 + d.ph2) * 2.5;       // vaivén propio de cada pato
    const y = DUCK_Y + wob + (1 - fin) * -26 + (1 - fout) * -18, tilt = Math.cos(t * d.f + d.ph) * 0.1 * (d.amp / 14);
    const glow = n.good ? '#69f0ae' : n.near ? '#ffca28' : null;
    g.save(); g.globalAlpha = a; g.translate(n.x, y); g.rotate(tilt); g.translate(-n.x, -y);
    drawDuck(n.x, y, d.sc * (0.85 + 0.15 * a), -1, glow, t * d.fl + d.ph); g.restore();
  }
  for (const q of scared) {   // pato asustado: da una vuelta en el aire y se esfuma
    g.save(); g.globalAlpha = 1 - q.t / 0.9; g.translate(q.x, DUCK_Y - q.t * 90); g.rotate(-q.t * 14); g.translate(-q.x, -(DUCK_Y - q.t * 90));
    drawDuck(q.x, DUCK_Y - q.t * 90, 1, -1, null, t * 30); g.restore();
    g.globalAlpha = 1 - q.t / 0.9; g.fillStyle = '#fff'; g.font = 'bold 26px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('¡cuac!', q.x + 10, DUCK_Y - 40 - q.t * 40); g.globalAlpha = 1;
  }
}
function drawBins() {
  bins.forEach((b, i) => {
    const x = binX(i), full = b.count >= L.perNote, cy = BIN_Y + 40, rx = 95, ry = 40;
    g.fillStyle = full ? '#33691e' : '#0d5a7a'; g.beginPath(); g.ellipse(x, cy + 4, rx + 9, ry + 8, 0, 0, 7); g.fill();            // orilla
    const wg = g.createLinearGradient(0, cy - ry, 0, cy + ry); wg.addColorStop(0, full ? '#aed581' : '#4fc3f7'); wg.addColorStop(1, full ? '#689f38' : '#0277bd');
    g.fillStyle = wg; g.beginPath(); g.ellipse(x, cy, rx, ry, 0, 0, 7); g.fill();                                                      // agua
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (let k = 0; k < 2; k++) { const r = ((t * 0.4 + k * 0.5 + i * 0.2) % 1); g.globalAlpha = 1 - r; g.beginPath(); g.ellipse(x, cy, rx * (0.3 + 0.6 * r), ry * (0.3 + 0.6 * r), 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
    g.strokeStyle = '#2e7d32'; g.lineWidth = 4;                                                                                         // juncos
    for (const dx of [-rx - 2, rx + 4]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + dx + k * 6, cy + 8); g.lineTo(x + dx + k * 6 + (dx < 0 ? -6 : 6), cy - 34 - k * 8); g.stroke(); }
    for (let k = 0; k < Math.min(b.count, 8); k++) drawDuck(x - 66 + (k % 4) * 44 + Math.sin(t * 1.5 + k) * 4, cy - 8 + Math.floor(k / 4) * 20 + Math.cos(t * 1.2 + k) * 2, 0.42 * (k === b.count - 1 && b.landT ? Math.min(1, 0.4 + 1.9 * (t - b.landT)) + 0.25 * Math.sin(Math.min(1, (t - b.landT) / 0.4) * Math.PI) : 1), k % 2 ? 1 : -1, null, t * 4 + k);   // patos nadando
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 32px Nunito, system-ui, sans-serif'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 5;
    g.fillText(b.label + ' · ' + b.count + ' / ' + L.perNote, x, cy + ry + 44); g.shadowBlur = 0;
  });
}
function draw() {
  g.clearRect(0, 0, W, H);
  drawBackground();
  g.textAlign = 'center';
  if (state === 'config') { drawConfig(); drawVersion(); return; }
  if (state === 'ach') { drawAch(); drawVersion(); return; }
  if (state === 'create') { drawCreate(); drawVersion(); return; }
  if (state === 'profile') { if (!student) { toMenu(); return; } drawProfile(); drawVersion(); return; }
  if (state === 'viz') { Viz.full(20); g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(VIZBACK.x, VIZBACK.y, VIZBACK.w, VIZBACK.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('← Volver', VIZBACK.x + VIZBACK.w / 2, VIZBACK.y + 31); drawVersion(); return; }
  if (state === 'menu') {
    g.fillStyle = '#fff'; g.font = 'bold 64px Nunito, system-ui, sans-serif'; g.fillText('🎵 Hungry Oboe', W / 2, 70);
    g.font = '26px Nunito, system-ui, sans-serif'; g.fillText(student ? 'Hola, ' + avatarOf(student).e + ' ' + student + (S && loadedFor === student ? ' · ' + titleFor(achCount())[2] + ' ' + titleFor(achCount())[1] + ' · 🏆 ' + achCount() + '/' + ACH.length : '') + '. Elige un nivel' : 'Crea tu perfil para empezar', W / 2, 185);
    const pr = progress();
    LEVELS.forEach((lv, i) => {
      const r = levelBtn(i), ok = unlocked(i), res = pr[i];
      g.fillStyle = ok ? '#7c4dff' : '#3a3358'; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 18); g.fill();
      g.fillStyle = ok ? '#fff' : '#8d86a8'; g.textAlign = 'center';
      g.font = 'bold 30px Nunito, system-ui, sans-serif'; g.fillText((ok ? '' : '🔒 ') + 'Nivel ' + (i + 1), r.x + r.w / 2, r.y + 42);
      g.font = '20px Nunito, system-ui, sans-serif'; g.fillText(lv.name, r.x + r.w / 2, r.y + 72);
      if (res) { g.font = '24px Nunito, system-ui, sans-serif'; g.fillText('⭐'.repeat(res.stars) + '☆'.repeat(3 - res.stars) + '  ' + res.best + ' pts', r.x + r.w / 2, r.y + 106); }
    });
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(MIXBTN.x, MIXBTN.y, MIXBTN.w, MIXBTN.h, 14); g.fill(); g.fillStyle = '#fff'; g.font = '24px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🔊 Sonido: ' + MIX_NAMES[mixMode], MIXBTN.x + MIXBTN.w / 2, MIXBTN.y + 34);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(ACHBTN.x, ACHBTN.y, ACHBTN.w, ACHBTN.h, 14); g.fill(); g.fillStyle = '#fff'; g.fillText('🏆 Logros', ACHBTN.x + ACHBTN.w / 2, ACHBTN.y + 34);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(CFGBTN.x, CFGBTN.y, CFGBTN.w, CFGBTN.h, 14); g.fill(); g.fillStyle = '#fff'; g.fillText('⚙ Configurar niveles', CFGBTN.x + CFGBTN.w / 2, CFGBTN.y + 34);
    // Botones de desarrollo (discretos): borrar el perfil actual / borrar logros y estadísticas. Se confirman con un segundo toque.
    [[DEV1, 'perfil', '🛠 Borrar perfil'], [DEV2, 'logros', '🛠 Borrar logros']].forEach(([b, k, txt]) => {
      const arm = devArm.k === k && performance.now() - devArm.t < 3000;
      g.globalAlpha = 0.75; g.fillStyle = arm ? '#c62828' : '#2a2455'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 8); g.fill();
      g.fillStyle = '#fff'; g.font = '14px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(arm ? '¿Seguro? Otra vez' : txt, b.x + b.w / 2, b.y + 20); g.globalAlpha = 1;
    });
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(PROFBTN.x, PROFBTN.y, PROFBTN.w, PROFBTN.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('👤 Perfil', PROFBTN.x + PROFBTN.w / 2, PROFBTN.y + 28);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(VIEWBTN.x, VIEWBTN.y, VIEWBTN.w, VIEWBTN.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🧊 Vista 3D: ' + (view3d ? (R3.failed() ? 'no disponible' : 'sí') : 'no'), VIEWBTN.x + VIEWBTN.w / 2, VIEWBTN.y + 28);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(VIZBTN.x, VIZBTN.y, VIZBTN.w, VIZBTN.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🎙 Visor de sonido', VIZBTN.x + VIZBTN.w / 2, VIZBTN.y + 28);
    g.font = '16px Nunito, system-ui, sans-serif'; g.fillStyle = '#aaa'; g.textAlign = 'center';
    g.fillText('Teclas de prueba (sin oboe): 1, 2, 3… = notas del nivel de izquierda a derecha, Q = primera nota desafinada', W / 2, 716);
    drawVersion();
    return;
  }
  drawStaff(); drawDucks(); drawBins();
  g.fillStyle = '#fff'; g.font = '26px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('Nivel ' + (levelIdx + 1) + ' · ' + L.name, 24, 40);
  g.textAlign = 'right'; g.fillText('Puntos: ' + score, W - 24, 40);
  { const lv = L.lives ? Math.max(0, L.lives - misses) : -1; g.font = '24px Nunito, system-ui, sans-serif'; g.fillStyle = lv >= 0 && lv <= 2 ? '#ff5252' : '#ff8a80'; g.fillText(lv < 0 ? '❤ ∞' : '❤'.repeat(Math.min(lv, 10)) + (lv > 10 ? ' ×' + lv : ''), W - 24, 70); g.font = '26px Nunito, system-ui, sans-serif'; }
  if (L.accel) { g.fillStyle = '#ffca28'; g.font = '20px Nunito, system-ui, sans-serif'; g.fillText('⚡ Velocidad ×' + accelMul.toFixed(2), W - 24, 100); }
  g.fillStyle = '#ffffff22'; g.beginPath(); g.roundRect(W / 2 - 60, 12, 120, 40, 10); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '22px Nunito, system-ui, sans-serif'; g.fillText('Menú', W / 2, 40);
  for (const n of notes) {
    g.globalAlpha = Math.min(ease(cl01((1255 - n.x) / 70)), ease(cl01((n.x - 150) / 80)));
    const col = n.good ? '#69f0ae' : n.near ? '#ffca28' : n.failed ? '#ff8a80' : '#ffffff';
    if (L.rhythm) {   // cola con la duración y relleno según lo tocado
      const y = noteY(n.bin.step), len = n.d * PPB - 22, spb = 60 / bpmNow();
      g.fillStyle = '#ffffff25'; g.beginPath(); g.roundRect(n.x, y - 6, len, 12, 6); g.fill();
      g.fillStyle = '#69f0ae'; g.beginPath(); g.roundRect(n.x, y - 6, Math.max(0, len * Math.min(1, n.onTune / (n.d * spb))), 12, 6); g.fill();
      drawNote(n.x, y, col, n.bin.step, n.d >= 2, n.bin.acc);
    } else drawNote(n.x, noteY(n.bin.step), col, n.bin.step, true, n.bin.acc, true);
    if (!L.rhythm && n.inZone) { // barra de mantener la nota
      g.fillStyle = '#ffffff30'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60, 8);
      g.fillStyle = '#69f0ae'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60 * Math.min(1, n.hold / L.hold), 8);
    }
    g.globalAlpha = 1;
  }
  for (const f of flying) { // salto parabólico al contenedor
    const i = bins.indexOf(f.bin), tx = binX(i), ty = BIN_Y + 10, k = ease(Math.min(1, f.t));
    const x = f.x0 + (tx - f.x0) * k, y = f.y0 + (ty - f.y0) * k - Math.sin(Math.PI * k) * 120;
    FX.trail(x, y, '#fff59d'); if (!R3.on()) drawDuck(x, y, 1 - 0.4 * k, k < 0.5 ? -1 : 1, '#69f0ae', t * 20);
  }
  if (L.rhythm && nowBeat >= 0 && nowBeat < 4) { g.fillStyle = '#ffca28'; g.font = 'bold 120px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(Math.floor(nowBeat) + 1), W / 2, 200); }
  for (const q of popups) { g.globalAlpha = 1 - q.t; g.fillStyle = '#69f0ae'; g.font = 'bold 30px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('+' + q.pts, q.x, q.y - 40 * q.t); g.globalAlpha = 1; }
  Viz.strip(150, 64, STAFF_X1 - STAFF_X0 - 20, 66, L.tol);
  if (state === 'lose') {
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 60px Nunito, system-ui, sans-serif'; g.fillText('¡Te has quedado sin vidas!', W / 2, 270);
    g.font = '34px Nunito, system-ui, sans-serif'; g.fillText('💔 Puntos: ' + score, W / 2, 350);
    drawEndButtons();
  }
  if (state === 'win') {
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 72px Nunito, system-ui, sans-serif'; g.fillText('¡Nivel completado!', W / 2, 240);
    const stars = starsFor(misses); g.font = '80px Nunito, system-ui, sans-serif'; g.fillText('⭐'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, 340);
    g.font = '30px Nunito, system-ui, sans-serif'; g.fillText('Puntos: ' + score + ' · Récord: ' + Math.max(score, winBest) + (score > winBest ? '  🎉 ¡Nuevo récord!' : '') + ' · Vidas perdidas: ' + misses, W / 2, 410);
    g.font = '24px Nunito, system-ui, sans-serif'; g.fillStyle = '#ffe082'; g.fillText('¿Quieres repetirlo para conseguir más puntos?', W / 2, 460);
    drawEndButtons();
  }
  if (state === 'play') Msg.draw(frameDt);
  FX.draw(g);
  drawVersion();
}

// Botones al terminar un nivel: ganar = repetir / siguiente / menú; perder = reintentar / menú
let winBest = 0;
function endButtons() {
  const hasNext = state === 'win' && levelIdx + 1 < LEVELS.length, y = 500, h = 70, w = 300, gap = 30;
  const list = [{ t: state === 'win' ? '🔁 Repetir' : '🔁 Reintentar', fn: () => startLevel(levelIdx), col: '#7c4dff' }];
  if (hasNext) list.push({ t: '➡ Siguiente nivel', fn: () => startLevel(levelIdx + 1), col: '#00acc1' });
  list.push({ t: '🏠 Menú', fn: leaveLevel, col: '#546e7a' });
  const x0 = (W - (list.length * w + (list.length - 1) * gap)) / 2;
  return list.map((b, i) => Object.assign(b, { x: x0 + i * (w + gap), y, w, h }));
}
function drawEndButtons() {
  for (const b of endButtons()) { g.fillStyle = b.col; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 16); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 28px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(b.t, b.x + b.w / 2, b.y + 45); }
}
function endClick(p) { for (const b of endButtons()) if (hit(b, p)) { b.fn(); return; } }
function drawBackground() {
  const gr = g.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, '#2196f3'); gr.addColorStop(1, '#b3e5fc');   // cielo azul
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const sg = g.createRadialGradient(1100, 90, 10, 1100, 90, 170); sg.addColorStop(0, 'rgba(255,241,118,.95)'); sg.addColorStop(1, 'rgba(255,241,118,0)');
  g.fillStyle = sg; g.fillRect(900, 0, 380, 300);
  g.fillStyle = 'rgba(255,255,255,.55)';   // nubes
  for (let k = 0; k < 4; k++) { const cx = ((k * 360 + t * 12) % (W + 300)) - 150, cy = 90 + (k % 2) * 60; for (const [dx, dy, rr] of [[0, 0, 34], [36, -10, 42], [76, 2, 30]]) { g.beginPath(); g.arc(cx + dx, cy + dy, rr, 0, 7); g.fill(); } }
  // colinas verdes, solo en la parte baja (donde están los estanques)
  g.fillStyle = '#43a047'; g.beginPath(); g.moveTo(0, 520); for (let xx = 0; xx <= W; xx += 40) g.lineTo(xx, 520 - Math.sin(xx / 170) * 22); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  g.fillStyle = '#2e7d32'; g.beginPath(); g.moveTo(0, 580); for (let xx = 0; xx <= W; xx += 40) g.lineTo(xx, 565 + Math.sin(xx / 110 + 1) * 20); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  for (let k = 0; k < 14; k++) { const fx = (k * 97 + 40) % W, fy = 690 + (k * 37) % 25, c = ['#ff80ab', '#ffeb3b', '#ff9800', '#b388ff'][k % 4]; g.fillStyle = c; for (let p = 0; p < 5; p++) { g.beginPath(); g.arc(fx + Math.cos(p * 1.256) * 6, fy + Math.sin(p * 1.256) * 6, 4, 0, 7); g.fill(); } g.fillStyle = '#fff59d'; g.beginPath(); g.arc(fx, fy, 3, 0, 7); g.fill(); }
}
function drawVersion() { g.font = '16px Nunito, system-ui, sans-serif'; g.fillStyle = '#9a93b8'; g.textAlign = 'right'; g.fillText('v' + VERSION, W - 12, H - 10); }

// ---------- Bucle y entrada táctil ----------
// Coloca los campos de texto HTML sobre el canvas respetando el escalado y las bandas negras
function placeUI() {
  const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H), ox = r.left + (r.width - W * k) / 2, oy = r.top + (r.height - H * k) / 2;
  if (who.style.display !== 'none') { who.style.top = (oy + 84 * k) + 'px'; whoIn.style.fontSize = (22 * k) + 'px'; }
  if (newName.style.display !== 'none') {
    Object.assign(newName.style, { left: (ox + 440 * k) + 'px', top: (oy + 112 * k) + 'px', width: (400 * k) + 'px', height: (54 * k) + 'px', fontSize: (26 * k) + 'px' });
  }
  if (cfgName.style.display !== 'none') {
    Object.assign(cfgName.style, { left: (ox + 160 * k) + 'px', top: (oy + 136 * k) + 'px', width: (500 * k) + 'px', height: (46 * k) + 'px', fontSize: (20 * k) + 'px' });
  }
}
let frameDt = 0.016;
function frame(ts) { placeUI(); const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; frameDt = dt; update(dt); draw(); drawToasts(dt); R3.render(t); requestAnimationFrame(frame); }
function levelBtn(i) { const c = i % 4, r = Math.floor(i / 4), n = Math.min(4, LEVELS.length - r * 4); const x0 = (W - (n * 310 - 30)) / 2; return { x: x0 + c * 310, y: 215 + r * 165, w: 280, h: 140 }; }
const MIXBTN = { x: 140, y: 600, w: 380, h: 52 }, ACHBTN = { x: 540, y: 600, w: 250, h: 52 }, CFGBTN = { x: 810, y: 600, w: 330, h: 52 }, DEV1 = { x: 1000, y: 12, w: 126, h: 30 }, DEV2 = { x: 1134, y: 12, w: 126, h: 30 }, PROFBTN = { x: 270, y: 664, w: 250, h: 40 }, VIEWBTN = { x: 540, y: 664, w: 250, h: 40 }, VIZBTN = { x: 810, y: 664, w: 250, h: 40 }, VIZBACK = { x: 20, y: 18, w: 150, h: 46 };
const hit = (b, p) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
const who = document.getElementById('who'), whoIn = document.getElementById('whoIn'), list = document.getElementById('students');
function setStudent(n) { student = n.trim(); if (student) loadStudent(); else { S = null; A = null; loadedFor = null; } sessionSecs = 0; }
function refreshList() { const d = db(); list.innerHTML = Object.keys(d.students).map(n => '<option value="' + n.replace(/"/g, '&quot;') + '">').join(''); }
refreshList(); whoIn.value = db().last || ''; setStudent(whoIn.value);
whoIn.addEventListener('input', () => setStudent(whoIn.value));
who.style.display = 'none';   // el nombre ahora se escribe al crear el perfil
function leaveLevel() { if (fromConfig) { fromConfig = false; stopClock(); openConfig(); } else toMenu(); }
let devArm = { k: null, t: 0 };
function devAction(k) {   // solo para pruebas: pide confirmar con un segundo toque
  if (!student) { openCreate(); return; }
  if (!(devArm.k === k && performance.now() - devArm.t < 3000)) { devArm = { k, t: performance.now() }; return; }
  devArm = { k: null, t: 0 };
  if (k === 'perfil') { deleteProfile(student); toMenu(); }
  else { ensureStudent(); A = {}; S = newStats(); sessionSecs = 0; toasts = []; saveStudent(); }
}
function toMenu() {
  stopClock(); who.style.display = 'none'; refreshList();
  if (!student) { const n = recentStudent(); if (n) switchStudent(n); else { openCreate(); return; } }
  state = 'menu';
}
function canvasPoint(e) {
  const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H);
  return { x: (e.clientX - r.left - (r.width - W * k) / 2) / k, y: (e.clientY - r.top - (r.height - H * k) / 2) / k };
}
cv.addEventListener('pointerdown', async e => {
  const p = canvasPoint(e);
  ensureAudio();
  if (!micOn && !micTried) { micTried = true; await startMic(); }
  if (state === 'menu') {
    if (hit(MIXBTN, p)) { cycleMix(); previewMix(); return; }
    if (hit(VIEWBTN, p)) { R3.toggle(); return; }
    if (hit(VIZBTN, p)) { who.style.display = 'none'; state = 'viz'; return; }
    for (const [b, k] of [[DEV1, 'perfil'], [DEV2, 'logros']]) if (hit(b, p)) { devAction(k); return; }
    if (hit(PROFBTN, p)) { if (!student) { openCreate(); return; } ensureStudent(); who.style.display = 'none'; state = 'profile'; return; }
    if (hit(CFGBTN, p)) { openConfig(); return; }
    if (hit(ACHBTN, p)) { if (!student) { openCreate(); return; } ensureStudent(); who.style.display = 'none'; state = 'ach'; return; }
    if (!student) { openCreate(); return; }
    LEVELS.forEach((_, i) => { const r = levelBtn(i); if (unlocked(i) && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { who.style.display = 'none'; startLevel(i); } });
  } else if (state === 'play') { if (p.x > W / 2 - 60 && p.x < W / 2 + 60 && p.y < 54) leaveLevel(); }
  else if (state === 'win' || state === 'lose') endClick(p);
  else if (state === 'viz') { if (hit(VIZBACK, p)) toMenu(); }
  else if (state === 'config') configClick(p);
  else if (state === 'ach') { if (hit(achBack, p)) { if (profileFrom) { profileFrom = false; state = 'profile'; } else toMenu(); } }
  else if (state === 'profile') profileClick(p);
  else if (state === 'create') createClick(p);
});
let micTried = false;
if (!student) { const n = recentStudent(); if (n) switchStudent(n); else openCreate(); }
requestAnimationFrame(frame);

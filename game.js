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
  ensureStudent();
  levelIdx = i; L = LEVELS[i];
  const parsed = L.notes.map(parse);
  bins = parsed.map(n => ({ ...n, count: 0 }));
  notes = []; flying = []; misses = 0; score = 0; popups = []; spawnT = 1; state = 'play';
  nowBeat = -1; nextOnset = 4; beatFb = 0; accelMul = 1;
  if (L.rhythm) { if (actx) startClock(L.bpm); else beatFb = -0.3 * L.bpm / 60; }
}
let accelMul = 1;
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
        n.done = true; bump(); flying.push({ bin: n.bin, x0: LINE_X, y0: noteY(n.bin.step), t: 0 });
      } else n.failed = true;
    }
    if (n.failed && n.x < MONSTER_X + 40) { n.done = true; misses++; onMiss(); chomp = 0.35; FX.burst(MONSTER_X + 60, STAFF_BOTTOM - 2 * LINE_GAP, 10, '#ff8a65'); }
  }
  notes = notes.filter(n => !n.done); checkLose();
  for (const f of flying) f.t += dt / 0.7;
  for (const f of flying.filter(f => f.t >= 1)) { f.bin.count++; FX.burst(binX(bins.indexOf(f.bin)), BIN_Y - 40, 14); }
  flying = flying.filter(f => f.t < 1);
  if (state === 'play' && bins.every(b => b.count >= L.perNote)) { state = 'win'; FX.confetti(W); stopClock(); saveResult(levelIdx, starsFor(misses), score); onLevelEnd(); }
  for (const q of popups) q.t += dt; popups = popups.filter(q => q.t < 1);
}

function checkLose() { if (L.maxMisses && misses > L.maxMisses && state === 'play') { state = 'lose'; stopClock(); } }

function update(dt) {
  Viz.sample(dt);
  if (state === 'play') trackTime(dt);
  FX.update(dt); t += dt; mouth = (Math.sin(t * 8) + 1) / 2; if (chomp > 0) chomp -= dt;
  if (state !== 'play') return;
  if (L.rhythm) { updateRhythm(dt); return; }
  spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = L.spawn / accelMul; }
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
    if (n.hold >= L.hold) { n.done = true; addScore(n); bump(); flying.push({ bin: n.bin, x0: n.x, y0: noteY(n.bin.step), t: 0 }); }
    else if (n.x < MONSTER_X + 40) { n.done = true; misses++; onMiss(); chomp = 0.35; FX.burst(MONSTER_X + 60, STAFF_BOTTOM - 2 * LINE_GAP, 10, '#ff8a65'); }
  }
  notes = notes.filter(n => !n.done); checkLose();
  for (const f of flying) f.t += dt / 0.7;
  for (const f of flying.filter(f => f.t >= 1)) { f.bin.count++; FX.burst(binX(bins.indexOf(f.bin)), BIN_Y - 40, 14); }
  flying = flying.filter(f => f.t < 1);
  if (state === 'play' && bins.every(b => b.count >= L.perNote)) { state = 'win'; FX.confetti(W); stopClock(); saveResult(levelIdx, starsFor(misses), score); onLevelEnd(); }
  for (const q of popups) q.t += dt; popups = popups.filter(q => q.t < 1);
}

// ---------- Dibujo ----------
const binGap = () => Math.min(220, 1180 / bins.length);
function binX(i) { return W / 2 + (i - (bins.length - 1) / 2) * binGap(); }
const BIN_Y = 560;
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
function drawNote(x, y, color, step, hollow, acc) {
  g.strokeStyle = '#e8e0ff'; g.lineWidth = 2;
  if (step !== undefined) { // líneas adicionales
    for (let s = 0; s >= step; s -= 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
    for (let s = 12; s <= step; s += 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
  }
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 3; g.shadowColor = color; g.shadowBlur = 14;
  if (acc) { g.font = 'bold 34px system-ui'; g.textAlign = 'center'; g.fillText(acc === '#' ? '♯' : '♭', x - 30, y + 11); }
  if (!R3.on()) { g.beginPath(); g.ellipse(x, y, 14, 10, -0.35, 0, 7); if (hollow) { g.lineWidth = 4; g.stroke(); g.fillStyle = '#1b1238'; g.beginPath(); g.ellipse(x, y, 8, 5, -0.35, 0, 7); g.fill(); } else g.fill(); }
  g.shadowBlur = 0; g.lineWidth = 3; g.beginPath(); const up = step !== undefined && step < 6; // plica
  if (up) { g.moveTo(x + 12, y - 2); g.lineTo(x + 12, y - 70); } else { g.moveTo(x - 12, y + 2); g.lineTo(x - 12, y + 70); } g.stroke();
}
function drawMonster() {
  if (R3.on()) return;
  const x = MONSTER_X, by = STAFF_BOTTOM - 2 * LINE_GAP, r = 70, open = (chomp > 0 ? 1 : mouth);
  const bob = Math.sin(t * 5) * 4, y = by + bob, sad = chomp > 0;
  // sombra
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, by + r + 14, r * 0.8, 10, 0, 0, 7); g.fill();
  // hojitas / antenas
  g.strokeStyle = '#5d4037'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 6, y - r + 6); g.quadraticCurveTo(x - 10, y - r - 18, x + 4, y - r - 26); g.stroke();
  g.fillStyle = '#66bb6a'; g.beginPath(); g.ellipse(x + 16, y - r - 26, 18, 9, -0.4, 0, 7); g.fill();
  // cuerpo (degradado dulce)
  const bg = g.createRadialGradient(x - 20, y - 30, 8, x, y, r + 10);
  if (sad) { bg.addColorStop(0, '#ff8a65'); bg.addColorStop(1, '#e64a19'); } else { bg.addColorStop(0, '#ff80ab'); bg.addColorStop(1, '#d81b60'); }
  g.fillStyle = bg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r - 6, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
  // boca que mira a la derecha (hacia las notas)
  const m = 0.12 + open * 0.5, mx = x + 8;
  g.fillStyle = '#4a0d2b'; g.beginPath(); g.moveTo(mx, y + 8); g.arc(mx, y + 8, r - 6, -m, m); g.closePath(); g.fill();
  g.fillStyle = '#fff'; for (const sgn of [-1, 1]) { const a = sgn * m, tx = mx + Math.cos(a) * (r - 8), ty = y + 8 + Math.sin(a) * (r - 8); g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - 22, ty - sgn * 4); g.lineTo(tx - 12, ty - sgn * 22); g.closePath(); g.fill(); }
  // ojos grandes
  for (const ex of [x - 12, x + 24]) {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, y - 28, 15, 18, 0, 0, 7); g.fill();
    g.fillStyle = '#212121'; g.beginPath(); g.arc(ex + 4, y - 26 + (sad ? 4 : 0), 8, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + 7, y - 31, 3, 0, 7); g.fill();
  }
  if (sad) { g.strokeStyle = '#4a0d2b'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 28, y - 56); g.lineTo(x - 2, y - 48); g.moveTo(x + 40, y - 56); g.lineTo(x + 12, y - 48); g.stroke(); }
}
function drawBins() {
  bins.forEach((b, i) => {
    const x = binX(i), full = b.count >= L.perNote, top = BIN_Y - 50, hh = 130;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, top + hh + 6, 88, 10, 0, 0, 7); g.fill();
    const cg = g.createLinearGradient(0, top, 0, top + hh); if (full) { cg.addColorStop(0, '#9ccc65'); cg.addColorStop(1, '#558b2f'); } else { cg.addColorStop(0, '#ffb74d'); cg.addColorStop(1, '#ef6c00'); }
    g.fillStyle = cg; g.strokeStyle = full ? '#33691e' : '#bf360c'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(x - 85, top, 170, hh, 22); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x - 80, top + k * 32); g.lineTo(x + 80, top + k * 32); g.stroke(); }
    g.fillStyle = full ? '#aed581' : '#ffe0b2'; g.strokeStyle = full ? '#33691e' : '#bf360c'; g.lineWidth = 4; g.beginPath(); g.roundRect(x - 95, top - 12, 190, 22, 11); g.fill(); g.stroke();
    // frutitas que se acumulan
    for (let k = 0; k < Math.min(b.count, 8); k++) { g.fillStyle = ['#ff5252', '#ffeb3b', '#69f0ae', '#40c4ff'][k % 4]; g.beginPath(); g.arc(x - 70 + k * 20, top - 14 - (k % 2) * 6, 9, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 34px system-ui'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 4; g.fillText(b.label, x, BIN_Y + 10);
    g.font = '28px system-ui'; g.fillText(b.count + ' / ' + L.perNote, x, BIN_Y + 52); g.shadowBlur = 0;
  });
}
function draw() {
  g.clearRect(0, 0, W, H);
  drawBackground();
  g.textAlign = 'center';
  if (state === 'config') { drawConfig(); drawVersion(); return; }
  if (state === 'ach') { drawAch(); drawVersion(); return; }
  if (state === 'viz') { Viz.full(20); g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(VIZBACK.x, VIZBACK.y, VIZBACK.w, VIZBACK.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px system-ui'; g.textAlign = 'center'; g.fillText('← Volver', VIZBACK.x + VIZBACK.w / 2, VIZBACK.y + 31); drawVersion(); return; }
  if (state === 'menu') {
    g.fillStyle = '#fff'; g.font = 'bold 64px system-ui'; g.fillText('🎵 Hungry Oboe', W / 2, 70);
    g.font = '26px system-ui'; g.fillText(student ? 'Hola, ' + student + (S && loadedFor === student ? ' · ' + titleFor(achCount())[2] + ' ' + titleFor(achCount())[1] + ' · 🏆 ' + achCount() + '/' + ACH.length : '') + '. Elige un nivel' : 'Escribe tu nombre arriba para guardar tu progreso', W / 2, 185);
    const pr = progress();
    LEVELS.forEach((lv, i) => {
      const r = levelBtn(i), ok = unlocked(i), res = pr[i];
      g.fillStyle = ok ? '#7c4dff' : '#3a3358'; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 18); g.fill();
      g.fillStyle = ok ? '#fff' : '#8d86a8'; g.textAlign = 'center';
      g.font = 'bold 30px system-ui'; g.fillText((ok ? '' : '🔒 ') + 'Nivel ' + (i + 1), r.x + r.w / 2, r.y + 42);
      g.font = '20px system-ui'; g.fillText(lv.name, r.x + r.w / 2, r.y + 72);
      if (res) { g.font = '24px system-ui'; g.fillText('⭐'.repeat(res.stars) + '☆'.repeat(3 - res.stars) + '  ' + res.best + ' pts', r.x + r.w / 2, r.y + 106); }
    });
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(MIXBTN.x, MIXBTN.y, MIXBTN.w, MIXBTN.h, 14); g.fill(); g.fillStyle = '#fff'; g.font = '24px system-ui'; g.textAlign = 'center'; g.fillText('🔊 Sonido en ritmos: ' + MIX_NAMES[mixMode], MIXBTN.x + MIXBTN.w / 2, MIXBTN.y + 34);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(ACHBTN.x, ACHBTN.y, ACHBTN.w, ACHBTN.h, 14); g.fill(); g.fillStyle = '#fff'; g.fillText('🏆 Logros', ACHBTN.x + ACHBTN.w / 2, ACHBTN.y + 34);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(CFGBTN.x, CFGBTN.y, CFGBTN.w, CFGBTN.h, 14); g.fill(); g.fillStyle = '#fff'; g.fillText('⚙ Configurar niveles', CFGBTN.x + CFGBTN.w / 2, CFGBTN.y + 34);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(VIEWBTN.x, VIEWBTN.y, VIEWBTN.w, VIEWBTN.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px system-ui'; g.textAlign = 'center'; g.fillText('🧊 Vista 3D: ' + (view3d ? (R3.failed() ? 'no disponible' : 'sí') : 'no'), VIEWBTN.x + VIEWBTN.w / 2, VIEWBTN.y + 28);
    g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(VIZBTN.x, VIZBTN.y, VIZBTN.w, VIZBTN.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px system-ui'; g.textAlign = 'center'; g.fillText('🎙 Visor de sonido', VIZBTN.x + VIZBTN.w / 2, VIZBTN.y + 28);
    g.font = '16px system-ui'; g.fillStyle = '#aaa'; g.textAlign = 'center';
    g.fillText('Teclas de prueba (sin oboe): 1, 2, 3… = notas del nivel de izquierda a derecha, Q = primera nota desafinada', W / 2, 716);
    drawVersion();
    return;
  }
  drawStaff(); drawMonster(); drawBins();
  g.fillStyle = '#fff'; g.font = '26px system-ui'; g.textAlign = 'left'; g.fillText('Nivel ' + (levelIdx + 1) + ' · ' + L.name, 24, 40);
  g.textAlign = 'right'; g.fillText('Puntos: ' + score + ' · Fallos: ' + misses + (L.maxMisses ? ' / ' + L.maxMisses : ''), W - 24, 40);
  if (L.accel) { g.fillStyle = '#ffca28'; g.font = '20px system-ui'; g.fillText('⚡ Velocidad ×' + accelMul.toFixed(2), W - 24, 68); }
  g.fillStyle = '#ffffff22'; g.beginPath(); g.roundRect(W / 2 - 60, 12, 120, 40, 10); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '22px system-ui'; g.fillText('Menú', W / 2, 40);
  for (const n of notes) {
    const col = n.good ? '#69f0ae' : n.near ? '#ffca28' : n.failed ? '#ff8a80' : '#ffffff';
    if (L.rhythm) {   // cola con la duración y relleno según lo tocado
      const y = noteY(n.bin.step), len = n.d * PPB - 22, spb = 60 / bpmNow();
      g.fillStyle = '#ffffff25'; g.beginPath(); g.roundRect(n.x, y - 6, len, 12, 6); g.fill();
      g.fillStyle = '#69f0ae'; g.beginPath(); g.roundRect(n.x, y - 6, Math.max(0, len * Math.min(1, n.onTune / (n.d * spb))), 12, 6); g.fill();
      drawNote(n.x, y, col, n.bin.step, n.d >= 2, n.bin.acc);
    } else drawNote(n.x, noteY(n.bin.step), col, n.bin.step, false, n.bin.acc);
    if (!L.rhythm && n.inZone) { // barra de mantener la nota
      g.fillStyle = '#ffffff30'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60, 8);
      g.fillStyle = '#69f0ae'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60 * Math.min(1, n.hold / L.hold), 8);
    }
  }
  for (const f of flying) { // salto parabólico al contenedor
    const i = bins.indexOf(f.bin), tx = binX(i), ty = BIN_Y - 40, k = f.t;
    const x = f.x0 + (tx - f.x0) * k, y = f.y0 + (ty - f.y0) * k - Math.sin(Math.PI * k) * 120;
    FX.trail(x, y, '#69f0ae'); if (!R3.on()) { g.shadowColor = '#69f0ae'; g.shadowBlur = 18; g.fillStyle = '#69f0ae'; g.beginPath(); g.ellipse(x, y, 14, 10, -0.35, 0, 7); g.fill(); g.shadowBlur = 0; }
  }
  if (L.rhythm && nowBeat >= 0 && nowBeat < 4) { g.fillStyle = '#ffca28'; g.font = 'bold 120px system-ui'; g.textAlign = 'center'; g.fillText(String(Math.floor(nowBeat) + 1), W / 2, 200); }
  for (const q of popups) { g.globalAlpha = 1 - q.t; g.fillStyle = '#69f0ae'; g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.fillText('+' + q.pts, q.x, q.y - 40 * q.t); g.globalAlpha = 1; }
  Viz.strip(150, 428, STAFF_X1 - STAFF_X0 - 20, 66, L.tol);
  if (state === 'lose') {
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 64px system-ui'; g.fillText('¡Casi! Demasiados fallos', W / 2, 300);
    g.font = '32px system-ui'; g.fillText('Fallos permitidos: ' + L.maxMisses + ' · Puntos: ' + score, W / 2, 380);
    g.font = '28px system-ui'; g.fillStyle = '#ffca28'; g.fillText('Toca para volver al menú', W / 2, 460);
  }
  if (state === 'win') {
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 72px system-ui'; g.fillText('¡Nivel completado!', W / 2, 300);
    const stars = starsFor(misses); g.font = '80px system-ui'; g.fillText('⭐'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, 400);
    g.font = '30px system-ui'; g.fillText('Puntos: ' + score + ' · Fallos: ' + misses, W / 2, 470);
    g.font = '26px system-ui'; g.fillText('Toca para volver al menú', W / 2, 530);
  }
  FX.draw(g);
  drawVersion();
}

function drawBackground() {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0b6e7a'); gr.addColorStop(0.6, '#0e8a6d'); gr.addColorStop(1, '#14532d');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // sol suave
  const sg = g.createRadialGradient(1100, 90, 10, 1100, 90, 170); sg.addColorStop(0, 'rgba(255,241,118,.9)'); sg.addColorStop(1, 'rgba(255,241,118,0)');
  g.fillStyle = sg; g.fillRect(900, 0, 380, 300);
  // nubes
  g.fillStyle = 'rgba(255,255,255,.12)';
  for (let k = 0; k < 4; k++) { const cx = ((k * 360 + t * 12) % (W + 300)) - 150, cy = 90 + (k % 2) * 60; for (const [dx, dy, rr] of [[0, 0, 34], [36, -10, 42], [76, 2, 30]]) { g.beginPath(); g.arc(cx + dx, cy + dy, rr, 0, 7); g.fill(); } }
  // colinas
  g.fillStyle = '#0a6b45'; g.beginPath(); g.moveTo(0, 480); for (let xx = 0; xx <= W; xx += 40) g.lineTo(xx, 470 - Math.sin(xx / 170) * 30); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  g.fillStyle = '#0d5a2c'; g.beginPath(); g.moveTo(0, 560); for (let xx = 0; xx <= W; xx += 40) g.lineTo(xx, 560 + Math.sin(xx / 110 + 1) * 24); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  // flores y puntitos de luz
  for (let k = 0; k < 14; k++) { const fx = (k * 97 + 40) % W, fy = 650 + (k * 37) % 55, c = ['#ff80ab', '#ffeb3b', '#ff9800', '#b388ff'][k % 4]; g.fillStyle = c; for (let p = 0; p < 5; p++) { g.beginPath(); g.arc(fx + Math.cos(p * 1.256) * 6, fy + Math.sin(p * 1.256) * 6, 4, 0, 7); g.fill(); } g.fillStyle = '#fff59d'; g.beginPath(); g.arc(fx, fy, 3, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,200,.7)'; for (let k = 0; k < 18; k++) { const px = (k * 211) % W, py = 120 + (k * 83) % 400 + Math.sin(t * 1.5 + k) * 8; g.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + k); g.beginPath(); g.arc(px, py, 2.5, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
function drawVersion() { g.font = '16px system-ui'; g.fillStyle = '#9a93b8'; g.textAlign = 'right'; g.fillText('v' + VERSION, W - 12, H - 10); }

// ---------- Bucle y entrada táctil ----------
// Coloca los campos de texto HTML sobre el canvas respetando el escalado y las bandas negras
function placeUI() {
  const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H), ox = r.left + (r.width - W * k) / 2, oy = r.top + (r.height - H * k) / 2;
  if (who.style.display !== 'none') { who.style.top = (oy + 84 * k) + 'px'; whoIn.style.fontSize = (22 * k) + 'px'; }
  if (cfgName.style.display !== 'none') {
    Object.assign(cfgName.style, { left: (ox + 340 * k) + 'px', top: (oy + 150 * k) + 'px', width: (470 * k) + 'px', height: (46 * k) + 'px', fontSize: (20 * k) + 'px' });
  }
}
function frame(ts) { placeUI(); const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; update(dt); draw(); drawToasts(dt); R3.render(t); requestAnimationFrame(frame); }
function levelBtn(i) { const c = i % 4, r = Math.floor(i / 4), n = Math.min(4, LEVELS.length - r * 4); const x0 = (W - (n * 310 - 30)) / 2; return { x: x0 + c * 310, y: 215 + r * 165, w: 280, h: 140 }; }
const MIXBTN = { x: 140, y: 600, w: 380, h: 52 }, ACHBTN = { x: 540, y: 600, w: 250, h: 52 }, CFGBTN = { x: 810, y: 600, w: 330, h: 52 }, VIEWBTN = { x: 540, y: 664, w: 250, h: 40 }, VIZBTN = { x: 810, y: 664, w: 250, h: 40 }, VIZBACK = { x: 20, y: 18, w: 150, h: 46 };
const hit = (b, p) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
const who = document.getElementById('who'), whoIn = document.getElementById('whoIn'), list = document.getElementById('students');
function setStudent(n) { student = n.trim(); if (student) loadStudent(); else { S = null; A = null; loadedFor = null; } sessionSecs = 0; }
function refreshList() { const d = db(); list.innerHTML = Object.keys(d.students).map(n => '<option value="' + n.replace(/"/g, '&quot;') + '">').join(''); }
refreshList(); whoIn.value = db().last || ''; setStudent(whoIn.value);
whoIn.addEventListener('input', () => setStudent(whoIn.value));
who.style.display = 'block';
function leaveLevel() { if (fromConfig) { fromConfig = false; stopClock(); openConfig(); } else toMenu(); }
function toMenu() { stopClock(); state = 'menu'; who.style.display = 'block'; refreshList(); }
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
    if (hit(CFGBTN, p)) { openConfig(); return; }
    if (hit(ACHBTN, p)) { if (!student) { whoIn.focus(); return; } ensureStudent(); who.style.display = 'none'; state = 'ach'; return; }
    if (!student) { whoIn.focus(); return; }
    LEVELS.forEach((_, i) => { const r = levelBtn(i); if (unlocked(i) && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { who.style.display = 'none'; startLevel(i); } });
  } else if (state === 'play') { if (p.x > W / 2 - 60 && p.x < W / 2 + 60 && p.y < 54) leaveLevel(); }
  else if (state === 'win' || state === 'lose') leaveLevel();
  else if (state === 'viz') { if (hit(VIZBACK, p)) toMenu(); }
  else if (state === 'config') configClick(p);
  else if (state === 'ach') { if (hit(achBack, p)) toMenu(); }
});
let micTried = false;
requestAnimationFrame(frame);

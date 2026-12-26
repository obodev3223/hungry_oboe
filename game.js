// Hungry Oboe · núcleo del juego (paso 2)
const cv = document.getElementById('c'), g = cv.getContext('2d');
const W = cv.width, H = cv.height;
let A4 = (function () { try { return Math.max(430, Math.min(450, +localStorage.getItem('hungry_oboe_a4') || 442)); } catch (e) { return 442; } })();   // La de referencia (Hz), se cambia en Opciones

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
// Clave de Sol dibujada como trazado vectorial (no depende de la fuente del sistema: en Windows el glifo salía diminuto).
// Altura ≈ 7,4 intervalos del pentagrama; la espiral (glifo y=CLEF_G) cae sobre la 2.ª línea (Sol).
const CLEF_PATH = new Path2D('M434 2Q464 -103 464 -170Q464 -223 427.0 -257.0Q390 -291 337 -291Q287 -291 250.0 -261.5Q213 -232 213 -190Q213 -160 233.5 -133.5Q254 -107 283.5 -107.0Q313 -107 331.5 -128.5Q350 -150 350 -178Q350 -240 280 -240Q298 -268 338 -268Q353 -268 368.5 -263.5Q384 -259 401.0 -248.0Q418 -237 428.5 -213.5Q439 -190 439 -157Q439 -136 411 -6Q389 -12 356 -12Q259 -12 189.5 60.0Q120 132 120 232Q120 267 131.5 303.0Q143 339 157.5 366.5Q172 394 200.5 428.5Q229 463 248.5 483.5Q268 504 303 539Q280 621 280 689Q280 779 313.0 839.5Q346 900 379 900Q389 900 401.5 887.0Q414 874 426.0 851.0Q438 828 446.5 790.5Q455 753 455 710Q455 551 342 447L368 329Q384 332 397 332Q458 332 500.0 282.5Q542 233 542 162Q542 44 434 2ZM426 746Q426 801 394 801Q358 801 333.0 748.0Q308 695 308 630Q308 588 321 557Q359 580 392.5 639.5Q426 699 426 746ZM498 128Q498 183 466.0 216.0Q434 249 383 249L428 23Q498 52 498 128ZM407 17 361 247Q334 241 311.5 214.0Q289 187 289 158Q289 143 295.0 128.5Q301 114 309.5 104.0Q318 94 327.0 86.0Q336 78 342.0 74.5Q348 71 348 71L340 66Q307 75 277.5 106.0Q248 137 248 184Q248 231 277.5 270.5Q307 310 343 323L325 430Q168 299 168 177Q168 104 223.0 55.0Q278 6 348 6Q365 6 407 17Z');
const CLEF_SCALE = 7.4 * LINE_GAP / 1191, CLEF_G = 150, CLEF_CX = 330;
function drawClef(g) { g.save(); g.translate(STAFF_X0 + 52, STAFF_BOTTOM - LINE_GAP); g.scale(CLEF_SCALE, -CLEF_SCALE); g.translate(-CLEF_CX, -CLEF_G); g.fillStyle = '#e9e2cf'; g.fill(CLEF_PATH); g.restore(); }
const noteY = step => STAFF_BOTTOM - (step - 2) * LINE_GAP / 2;
const MONSTER_X = 110, ZONE_X0 = 280, ZONE_X1 = 420;   // zona de acierto: a la derecha de la clave de Sol
const LINE_X = 330, PPB = 150;   // modo ritmo: línea de toque y píxeles por pulso

// ---------- Nubes (memoria visual): tapan la parte derecha del pentagrama, por donde salen las notas ----------
const CLOUD_X0 = 560, CLOUD_SPAN = W + 40 - CLOUD_X0, CLOUD_SPEED = 28;   // límite izquierdo, recorrido y px/s (más lentas que las notas)
let cloudT = 0, cloudImg = null;
function cloudSprite() {   // se dibuja una sola vez: nube alta que tapa la nota, su plica y las líneas adicionales
  const c = document.createElement('canvas'); c.width = 190; c.height = 280; const q = c.getContext('2d');
  const puffs = [[95, 45, 42], [58, 80, 50], [132, 82, 50], [95, 110, 66], [52, 145, 48], [138, 148, 48], [95, 180, 66], [58, 210, 50], [132, 212, 48], [95, 236, 42]];
  const gr = q.createLinearGradient(0, 0, 0, 280); gr.addColorStop(0, '#dfe7ee'); gr.addColorStop(1, '#8ea2b6'); q.fillStyle = gr;
  q.beginPath(); for (const [x, y, r] of puffs) { q.moveTo(x + r, y); q.arc(x, y, r, 0, 7); } q.fill();
  return c;
}
function drawClouds() {
  const n = L.clouds || 0; if (!n) return;
  cloudImg = cloudImg || cloudSprite();
  for (let i = 0; i < n; i++) {
    const x = CLOUD_X0 + (((i * CLOUD_SPAN / n - cloudT * CLOUD_SPEED) % CLOUD_SPAN) + CLOUD_SPAN) % CLOUD_SPAN;
    g.globalAlpha = Math.min(1, (x - CLOUD_X0) / 90);   // se deshacen al llegar a la izquierda
    g.drawImage(cloudImg, x - 95, STAFF_BOTTOM - 2 * LINE_GAP - 140 + Math.sin(cloudT * 0.8 + i * 2) * 8);
  }
  g.globalAlpha = 1;
}

// ---------- Entrada de altura: micrófono o teclado (pruebas) ----------
let audioCtx, analyser, abuf, micOn = false;
const keys = {};
// Desarrollo: al pulsar la tecla de una nota (1, 2, 3… o Q) suena su entonación mientras se mantiene, para oírla junto a la base.
let keySound = (function () { try { return localStorage.getItem('hungry_oboe_keysound') === '1'; } catch (e) { return false; } })();
function setKeySound(on) { keySound = on; if (!on) stopKeyTones(); try { localStorage.setItem('hungry_oboe_keysound', on ? '1' : '0'); } catch (e) {} }
const keyTones = {};
function keyMidi(k) {
  if (!(L && state === 'play') || !bins) return null;
  if (/^[1-9]$/.test(k) && bins[+k - 1]) return bins[+k - 1].midi + 0;
  if (k === 'q' && bins[0]) return bins[0].midi + 0.4; // desafinada +40 cents
  return null;
}
function startKeyTone(k) {
  const m = keyMidi(k); if (m === null || !keySound || !actx || actx.state !== 'running' || keyTones[k]) return;
  const t = actx.currentTime, o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
  o.type = 'triangle'; o.frequency.value = A4 * Math.pow(2, (m - 69) / 12); f.type = 'lowpass'; f.frequency.value = 2200;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.03);
  o.connect(f).connect(g).connect(actx.destination); o.start(t); keyTones[k] = { o, g };
}
function stopKeyTone(k) {
  const n = keyTones[k]; if (!n) return; delete keyTones[k]; const t = actx.currentTime;
  n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(Math.max(n.g.gain.value, 0.0002), t); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); n.o.stop(t + 0.08);
}
function stopKeyTones() { Object.keys(keyTones).forEach(stopKeyTone); }
addEventListener('keydown', e => { keys[e.key] = true; if (!e.repeat) startKeyTone(e.key); });
addEventListener('keyup', e => { keys[e.key] = false; stopKeyTone(e.key); });
addEventListener('blur', stopKeyTones);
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
// Estado del micrófono para el diagnóstico (mictest.js): último error, flujo activo y dispositivo elegido.
let micErr = null, micStream = null, micSrc = null, micDeviceId = '';
async function startMic(deviceId) {
  micTried = true; micErr = null;
  if (deviceId !== undefined) micDeviceId = deviceId;
  if (micStream) { micStream.getTracks().forEach(tr => tr.stop()); micStream = null; }
  if (micSrc) { try { micSrc.disconnect(); } catch (e) {} micSrc = null; }
  micOn = false;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { micErr = { name: window.isSecureContext === false ? 'Insecure' : 'NoAPI' }; return; }
  try {
    const a = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    if (micDeviceId) a.deviceId = { exact: micDeviceId };
    const s = await navigator.mediaDevices.getUserMedia({ audio: a });
    micStream = s; audioCtx = ensureAudio();
    if (!analyser) { analyser = audioCtx.createAnalyser(); analyser.fftSize = 4096; abuf = new Float32Array(4096); }
    micSrc = audioCtx.createMediaStreamSource(s); micSrc.connect(analyser); micOn = true;
    s.getAudioTracks().forEach(tr => { tr.onended = () => { if (micStream === s) { micOn = false; micErr = { name: 'Ended' }; } }; });
  } catch (e) { micOn = false; micErr = { name: e.name || 'Error', msg: e.message }; if (micDeviceId && e.name === 'OverconstrainedError') micDeviceId = ''; }
}


// ---------- Progreso por alumno (localStorage) ----------
const KEY = 'hungry_oboe_v1';
function db() { try { return JSON.parse(localStorage.getItem(KEY)) || { students: {}, last: '' }; } catch (e) { return { students: {}, last: '' }; } }
function saveDb(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
function progress() { const d = db(); return (d.students[student] || { levels: {} }).levels; }
function record(i, df) { const r = progress()[i]; return (df === 1 ? r : r && r.d && r.d[df]) || { stars: 0, best: 0 }; }
function saveResult(i, stars, sc) {
  if (fromConfig || !student) return;
  const d = db(); const st = d.students[student] = d.students[student] || { levels: {} };
  const lv = st.levels[i] = st.levels[i] || { stars: 0, best: 0 };
  const rec = diff === 1 ? lv : ((lv.d = lv.d || {})[diff] = lv.d[diff] || { stars: 0, best: 0 });
  rec.stars = Math.max(rec.stars, stars); rec.best = Math.max(rec.best, sc);
  d.last = student; saveDb(d);
}
let unlockAll = (function () { try { return localStorage.getItem('hungry_oboe_unlock') === '1'; } catch (e) { return false; } })(), fromConfig = false;
function unlocked(i) { return unlockAll || i === 0 || (progress()[i - 1] || { stars: 0 }).stars >= 1; }
// Cada dificultad se desbloquea al completar la anterior en ese nivel
function unlockedDiff(i, df) { return df === 1 || unlockAll || record(i, df - 1).stars >= 1; }
const starsFor = m => m <= 1 ? 3 : m <= 4 ? 2 : 1;

// ---------- Estado ----------
let state = 'menu', levelIdx = 0, L = null, score = 0, popups = [], student = '', notes, bins, flying, misses, t = 0, mouth = 0, chomp = 0, msg = '', last = 0;
let diff = 1, paused = false;
// Pausa (Esc en ordenador): congela el juego y el reloj de audio; se reanuda donde estaba
function setPause(v) {
  v = !!v && state === 'play'; if (v === paused) return; paused = v;
  if (typeof actx !== 'undefined' && actx) { if (v) actx.suspend(); else actx.resume(); }
}
const pauseBtns = () => [{ t: '▶ Continuar', fn: () => setPause(false), col: '#2f6f70' }, { t: '🔁 Reiniciar', fn: () => { setPause(false); startLevel(levelIdx, diff); }, col: '#8a6d2f' }, { t: '🏠 Menú', fn: () => { setPause(false); leaveLevel(); }, col: '#3a4a56' }]
  .map((b, i) => Object.assign(b, { x: W / 2 - 160, y: 330 + i * 90, w: 320, h: 70 }));
function drawPause() {
  g.fillStyle = 'rgba(6,14,24,.72)'; g.fillRect(0, 0, W, H); g.fillStyle = '#f4efe0'; g.textAlign = 'center';
  g.font = 'bold 64px Nunito, system-ui, sans-serif'; g.fillText('Pausa', W / 2, 250);
  for (const b of pauseBtns()) { g.fillStyle = b.col; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 16); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 28px Nunito, system-ui, sans-serif'; g.fillText(b.t, b.x + b.w / 2, b.y + 45); }
  g.font = '20px Nunito, system-ui, sans-serif'; g.fillStyle = 'rgba(244,239,224,.7)'; g.fillText('Esc para continuar', W / 2, 620);
}
function startLevel(i, df) {
  ensureStudent(); touchProfile();
  setPause(false); levelIdx = i; diff = df || 1; L = levelFor(LEVELS[i], diff);
  const parsed = L.notes.map(parse);
  bins = parsed.map(n => ({ ...n, count: 0 }));
  notes = []; flying = []; scared = []; earlyT = 0; earlyCount = 0; lastHitT = -9; misses = 0; score = 0; popups = []; spawnT = 1; state = 'play';
  nowBeat = -1; nextOnset = 4; beatFb = 0; accelMul = 1; Msg.reset(); Harm.reset();
  baseStyle = baseFor(L, i);
  if (L.rhythm) { if (actx) startClock(L.bpm); else beatFb = -0.3 * L.bpm / 60; }
  else {   // lectura: las notas cruzan el foco justo en un pulso del metrónomo / la base (siempre hay reloj, aunque no suene)
    if (actx || mixMode !== 'off') startClock(bpmNow(), true); else beatFb = -0.3 * bpmNow() / 60;
    nextArr = bar4(-1 + (W + 30 - ZONE_C) / pxBeat());
  }
}
let accelMul = 1, scared = [], earlyT = 0, earlyCount = 0, lastHitT = -9;
const EARLY_MAX = 3;   // avisos seguidos por tocar antes de tiempo antes de perder una vida
const ACCEL_STEP = 0.04, ACCEL_MAX = 1.6;   // +4 % por acierto, hasta ×1,6
const bpmNow = () => (L.rhythm ? L.bpm : READ_BPM * (L.tempoMul || 1)) * accelMul;
const READ_BPM = 84, ZONE_C = (ZONE_X0 + ZONE_X1) / 2;   // lectura: tempo base y centro del foco
const pxBeat = () => L.speed * 60 / READ_BPM;              // píxeles por pulso (la velocidad escala con el tempo)
const readGap = () => Math.max(2, L.beats || 2 * Math.round(L.spawn * READ_BPM / 120));   // pulsos entre notas (par: siempre dentro del compás de 4)
const bar4 = x => Math.ceil(x / 4) * 4;   // primer tiempo del compás
function bump() {
  if (!L.accel) return;
  accelMul = Math.min(ACCEL_MAX, rnd2(accelMul + ACCEL_STEP));
  if (actx && clockTimer) setClockBpm(bpmNow());
}
const rnd2 = v => Math.round(v * 100) / 100;
let spawnT = 0, nowBeat = 0, nextOnset = 4, beatFb = 0, nextArr = 0;
function remaining(b) { return L.perNote - b.count - notes.filter(n => n.bin === b).length - flying.filter(n => n.bin === b).length; }
function spawn() {
  const open = bins.filter(b => remaining(b) > 0);
  if (!open.length) return false;
  const b = open[Math.floor(Math.random() * open.length)];
  const arr = nextArr; nextArr += readGap();   // arr = pulso en el que la nota llega al centro del foco
  Harm.note(arr, b.midi);
  notes.push({ bin: b, arr, x: ZONE_C + (arr - nowBeat) * pxBeat(), hold: 0, done: false, tIn: null, centsSum: 0, centsN: 0 });
  return true;
}

function addScore(n) {
  lastHitT = t; earlyCount = 0;
  const zoneTime = (ZONE_X1 - ZONE_X0) / (L.speed * (L.tempoMul || 1) * accelMul), react = t - n.tIn;
  const speedF = Math.max(0, Math.min(1, 1 - (react - L.hold) / (zoneTime - L.hold))); // 1 = muy rápido
  const tuneF = Math.max(0, 1 - (n.centsSum / Math.max(1, n.centsN)) / L.tol);          // 1 = clavada
  const pts = Math.round(60 + 20 * speedF + 20 * tuneF);
  score += pts; popups.push({ x: n.x, y: noteY(n.bin.step) - 40, pts, t: 0 }); if (!PX.hit(n.x, noteY(n.bin.step), tuneF > 0.8)) FX.burst(n.x, noteY(n.bin.step));
  onHit({ midi: n.bin.midi, cents: n.centsSum / Math.max(1, n.centsN), fast: react <= L.hold + 0.35 });
}

function spawnR() {
  const open = bins.filter(b => remaining(b) > 0);
  if (!open.length) return false;
  const b = open[Math.floor(Math.random() * open.length)], d = L.figs[Math.floor(Math.random() * L.figs.length)];
  const ahead = (W + 60 - LINE_X) / PPB; if (nowBeat >= 0 && nextOnset < nowBeat + ahead - 0.5) nextOnset = Math.ceil(nowBeat + ahead);   // si el flujo se vació (nota repetida), entra por la derecha, no en el pasado
  Harm.note(nextOnset, b.midi);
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
        score += pts; popups.push({ x: LINE_X, y: noteY(n.bin.step) - 40, pts, t: 0 }); if (!PX.hit(LINE_X, noteY(n.bin.step), tuneF > 0.8)) FX.burst(LINE_X, noteY(n.bin.step));
        onHit({ midi: n.bin.midi, cents: n.centsSum / Math.max(1, n.centsN), precise: n.firstLag !== undefined && n.firstLag <= 0.18, whole: n.d >= 2 && n.cover >= 0.95, rhythm: true });
        n.done = true; bump(); SFX.fly(); flying.push({ bin: n.bin, x0: LINE_X, y0: DUCK_Y, t: 0 });
      } else n.failed = true;
    }
    if (n.failed && n.x < MONSTER_X + 40) { n.done = true; misses++; onMiss(); chomp = 0.35; scared.push({ x: MONSTER_X + 40, t: 0 }); FX.burst(MONSTER_X + 60, DUCK_Y, 10, '#ffe082'); }
  }
  notes = notes.filter(n => !n.done); checkLose();
  for (const f of flying) f.t += dt / 0.7;
  for (const f of flying.filter(f => f.t >= 1)) { f.bin.count++; f.bin.landT = t; SFX.splash(); FX.burst(binX(bins.indexOf(f.bin)), BIN_Y + 10, 14); }
  flying = flying.filter(f => f.t < 1);
  if (state === 'play' && bins.every(b => b.count >= L.perNote)) { state = 'win'; FX.confetti(W); stopClock(); SFX.win(); winBest = record(levelIdx, diff).best; saveResult(levelIdx, starsFor(misses), score); onLevelEnd(); }
  for (const q of popups) q.t += dt; popups = popups.filter(q => q.t < 1);
}

function checkLose() { if (L.lives && misses >= L.lives && state === 'play') { state = 'lose'; stopClock(); SFX.lose(); } }

function update(dt) {
  if (paused) return;
  Viz.sample(dt);
  if (state === 'play') trackTime(dt);
  for (const q of scared) q.t += dt; scared = scared.filter(q => q.t < 0.9);
  FX.update(dt); t += dt; mouth = (Math.sin(t * 8) + 1) / 2; if (chomp > 0) chomp -= dt;
  if (state === 'tut') { Tut.update(dt); return; }
  if (state !== 'play') return;
  cloudT += dt;
  if (L.rhythm) { updateRhythm(dt); return; }
  // Flujo continuo: separación constante entre notas (en píxeles). Una nota repetida tras un fallo entra enseguida por la derecha.
  if (actx && clockTimer) nowBeat = beatNow(); else { beatFb += dt * bpmNow() / 60; nowBeat = beatFb; }
  const pxb = pxBeat(), ahead = (W + 30 - ZONE_C) / pxb;
  if (nextArr < nowBeat + ahead - 0.5) nextArr = bar4(nowBeat + ahead);   // flujo vacío (nota repetida): entra por la derecha, siempre en el primer tiempo de un compás
  while (nextArr - nowBeat < ahead && spawn());
  const p = currentPitch();
  for (const n of notes) {
    n.x = ZONE_C + (n.arr - nowBeat) * pxb;
    const inZone = n.x >= ZONE_X0 && n.x <= ZONE_X1;
    n.inZone = inZone;
    n.good = inZone && p && p.midi === n.bin.midi && Math.abs(p.cents) <= L.tol;
    n.near = inZone && p && p.midi === n.bin.midi && !n.good; // altura bien, afinación no
    if (inZone && n.tIn === null) n.tIn = t;
    if (n.good) { n.centsSum += Math.abs(p.cents); n.centsN++; }
    if (n.good) n.hold += dt; else if (inZone) n.hold = Math.max(0, n.hold - dt * 0.5);
    if (n.hold >= L.hold) { n.done = true; addScore(n); bump(); SFX.fly(); flying.push({ bin: n.bin, x0: n.x, y0: DUCK_Y, t: 0 }); }
    else if (n.x < MONSTER_X + 40) { n.done = true; misses++; onMiss(); chomp = 0.35; scared.push({ x: MONSTER_X + 40, t: 0 }); FX.burst(MONSTER_X + 60, DUCK_Y, 10, '#ffe082'); }
  }
  // Tocar antes de tiempo: suena la nota que viene, pero aún no está en la zona
  const incoming = notes.some(n => n.x > ZONE_X1 && n.x < ZONE_X1 + 420 && p && p.midi === n.bin.midi), inZ = notes.some(n => n.inZone);
  if (incoming && !inZ && t - lastHitT > 1.2) earlyT += dt; else earlyT = Math.max(Math.min(0, earlyT), earlyT - dt * 2);
  if (earlyT >= 0.4) {
    earlyCount++;
    if (earlyCount >= EARLY_MAX) { earlyCount = 0; earlyT = -2.5; misses++; onMiss(); chomp = 0.35; Msg.early(0); }
    else { earlyT = -1.0; Msg.early(earlyCount); }
  }
  notes = notes.filter(n => !n.done); checkLose();
  for (const f of flying) f.t += dt / 0.7;
  for (const f of flying.filter(f => f.t >= 1)) { f.bin.count++; f.bin.landT = t; SFX.splash(); FX.burst(binX(bins.indexOf(f.bin)), BIN_Y + 10, 14); }
  flying = flying.filter(f => f.t < 1);
  if (state === 'play' && bins.every(b => b.count >= L.perNote)) { state = 'win'; FX.confetti(W); stopClock(); SFX.win(); winBest = record(levelIdx, diff).best; saveResult(levelIdx, starsFor(misses), score); onLevelEnd(); }
  for (const q of popups) q.t += dt; popups = popups.filter(q => q.t < 1);
}

// ---------- Dibujo ----------
const binGap = () => Math.min(220, 920 / bins.length);   // los estanques dejan libre la esquina del pato guía
function binX(i) { return 770 + (i - (bins.length - 1) / 2) * binGap(); }
const BIN_Y = 560, DUCK_Y = 462;   // estanques y carril de vuelo de los patos (bajo el pentagrama)
function drawStaff() {
  const px = PX.on();
  PX.zone({ reading: !L.rhythm, rhythm: !!L.rhythm, x0: ZONE_X0, x1: ZONE_X1, lineX: LINE_X, y0: STAFF_BOTTOM - 4 * LINE_GAP - 56, y1: STAFF_BOTTOM + 56, lines: [0, 1, 2, 3, 4].map(i => STAFF_BOTTOM - i * LINE_GAP), beat: nowBeat, inZone: notes.some(n => n.inZone), good: notes.some(n => n.good), near: notes.some(n => n.near) });
  if (!px) { g.fillStyle = 'rgba(10,20,40,.55)'; g.beginPath(); g.roundRect(STAFF_X0 - 20, STAFF_BOTTOM - 4 * LINE_GAP - 80, STAFF_X1 - STAFF_X0 + 40, 4 * LINE_GAP + 170, 24); g.fill(); }
  g.strokeStyle = 'rgba(225,232,240,.62)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const y = STAFF_BOTTOM - i * LINE_GAP; g.beginPath(); g.moveTo(STAFF_X0, y); g.lineTo(STAFF_X1, y); g.stroke(); }
  drawClef(g);
  if (!L.rhythm) { const f = nowBeat - Math.floor(nowBeat), a = 0.25 + 0.45 * Math.pow(1 - f, 3); g.fillStyle = 'rgba(244,239,224,' + a.toFixed(2) + ')'; g.fillRect(ZONE_C - 1.5, STAFF_BOTTOM - 4 * LINE_GAP - 60, 3, 4 * LINE_GAP + 120); }   // línea del foco: late con cada pulso
  if (L.rhythm) drawBeatGrid(); else if (!px) g.fillStyle = 'rgba(105,240,174,.12)', g.fillRect(ZONE_X0, STAFF_BOTTOM - 4 * LINE_GAP - 60, ZONE_X1 - ZONE_X0, 4 * LINE_GAP + 120);
}
function drawBeatGrid() {
  const top = STAFF_BOTTOM - 4 * LINE_GAP - 40, bot = STAFF_BOTTOM + 40;
  for (let k = Math.floor(nowBeat); k < nowBeat + (W - LINE_X) / PPB + 1; k++) {
    const x = LINE_X + (k - nowBeat) * PPB; if (x < STAFF_X0 + 90 || x > STAFF_X1) continue;
    g.strokeStyle = k % 4 === 0 ? 'rgba(232,224,255,.45)' : 'rgba(232,224,255,.15)'; g.lineWidth = k % 4 === 0 ? 3 : 1;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke();
  }
  g.strokeStyle = '#7fd8be'; g.lineWidth = 4; g.beginPath(); g.moveTo(LINE_X, top - 20); g.lineTo(LINE_X, bot + 20); g.stroke();
}
function drawNote(x, y, color, step, hollow, acc, whole) {   // whole = redonda (hueca, sin plica)
  g.strokeStyle = 'rgba(225,232,240,.62)'; g.lineWidth = 2;
  if (step !== undefined) { // líneas adicionales
    for (let s = 0; s >= step; s -= 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
    for (let s = 12; s <= step; s += 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
  }
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 3; g.shadowColor = color; g.shadowBlur = 14;
  if (acc) { g.font = 'bold 34px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(acc === '#' ? '♯' : '♭', x - 30, y + 11); }
  if (whole) { if (!R3.on()) { g.beginPath(); g.ellipse(x, y, 18, 12, 0, 0, 7); g.ellipse(x, y, 6, 9.5, 0.9, 0, 7, true); g.fill('evenodd'); } g.shadowBlur = 0; return; }
  if (!R3.on()) { g.beginPath(); g.ellipse(x, y, 14, 10, -0.35, 0, 7); if (hollow) { g.lineWidth = 4; g.stroke(); g.fillStyle = '#0d1b2a'; g.beginPath(); g.ellipse(x, y, 8, 5, -0.35, 0, 7); g.fill(); } else g.fill(); }
  g.shadowBlur = 0; g.lineWidth = 3; g.beginPath(); const up = step !== undefined && step < 6; // plica
  if (up) { g.moveTo(x + 12, y - 2); g.lineTo(x + 12, y - 70); } else { g.moveTo(x - 12, y + 2); g.lineTo(x - 12, y + 70); } g.stroke();
}
// Pato de goma amarillo. (x, y) = centro; dir = -1 mira a la izquierda; glow = color de resplandor opcional.
function drawDuck(x, y, sc, dir, glow, flap) {
  g.save(); g.translate(x, y); g.scale(sc * dir, sc);
  if (glow) { g.shadowColor = glow; g.shadowBlur = 22; }
  g.fillStyle = '#e9cf8e'; g.beginPath(); g.ellipse(0, 4, 26, 17, 0, 0, 7); g.fill();            // cuerpo
  g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(-36, -8, -34, -20); g.quadraticCurveTo(-24, -10, -12, -6); g.fill();   // cola
  g.beginPath(); g.arc(18, -14, 13, 0, 7); g.fill();                                              // cabeza
  g.shadowBlur = 0;
  g.fillStyle = '#d98a4a'; g.beginPath(); g.moveTo(28, -15); g.quadraticCurveTo(40, -16, 40, -11); g.quadraticCurveTo(34, -8, 28, -9); g.closePath(); g.fill();   // pico
  g.fillStyle = '#1b2a36'; g.beginPath(); g.arc(21, -18, 2.6, 0, 7); g.fill();                    // ojo
  g.fillStyle = '#c9a552'; g.beginPath(); g.ellipse(-3, 3 - Math.sin(flap) * 7, 15, 8, -0.5 + Math.sin(flap) * 0.5, 0, 7); g.fill();   // ala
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
    const glow = n.good ? '#7fd8be' : n.near ? '#e0bd62' : null;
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
    const x = binX(i), full = b.count >= L.perNote, cy = BIN_Y + 40, rx = Math.min(95, binGap() / 2 - 6), ry = rx * 0.42, sc = rx / 95;
    g.fillStyle = full ? '#1f3320' : '#0a2028'; g.beginPath(); g.ellipse(x, cy + 4, rx + 9, ry + 8, 0, 0, 7); g.fill();            // orilla
    const wg = g.createLinearGradient(0, cy - ry, 0, cy + ry); wg.addColorStop(0, full ? '#7f9a5a' : '#3f7f88'); wg.addColorStop(1, full ? '#2f4a2a' : '#10303a');
    g.fillStyle = wg; g.beginPath(); g.ellipse(x, cy, rx, ry, 0, 0, 7); g.fill();                                                      // agua
    g.strokeStyle = 'rgba(232,217,176,.3)'; g.lineWidth = 1.5;
    for (let k = 0; k < 2; k++) { const r = ((t * 0.4 + k * 0.5 + i * 0.2) % 1); g.globalAlpha = 1 - r; g.beginPath(); g.ellipse(x, cy, rx * (0.3 + 0.6 * r), ry * (0.3 + 0.6 * r), 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
    g.strokeStyle = '#2c4a3a'; g.lineWidth = 3;                                                                                         // juncos
    for (const dx of [-rx - 2, rx + 4]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + dx + k * 6, cy + 8); g.lineTo(x + dx + k * 6 + (dx < 0 ? -6 : 6), cy - 34 - k * 8); g.stroke(); }
    for (let k = 0; k < Math.min(b.count, 8); k++) drawDuck(x - 66 * sc + (k % 4) * 44 * sc + Math.sin(t * 1.5 + k) * 4, cy - 8 + Math.floor(k / 4) * 20 * sc + Math.cos(t * 1.2 + k) * 2, 0.42 * sc * (k === b.count - 1 && b.landT ? Math.min(1, 0.4 + 1.9 * (t - b.landT)) + 0.25 * Math.sin(Math.min(1, (t - b.landT) / 0.4) * Math.PI) : 1), k % 2 ? 1 : -1, null, t * 4 + k);   // patos nadando
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold ' + (binGap() < 170 ? 24 : 32) + 'px Nunito, system-ui, sans-serif'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 5;
    g.fillText(b.label + ' · ' + b.count + ' / ' + L.perNote, x, cy + ry + 44); g.shadowBlur = 0;
  });
}
function draw() {
  g.clearRect(0, 0, W, H);
  PX.show(true, state === 'play' || state === 'win' || state === 'lose' || state === 'tut' ? 'play' : 'menu');   // capa PixiJS de fondo (en juego, con el panel del pentagrama)
  if (!PX.on()) drawBackground();
  g.textAlign = 'center';
  if (state === 'config') { drawConfig(); drawVersion(); return; }
  if (state === 'ach') { drawAch(); drawVersion(); return; }
  if (state === 'create') { drawCreate(); drawVersion(); return; }
  if (state === 'profile') { if (!student) { toMenu(); return; } drawProfile(); drawVersion(); return; }
  if (state === 'viz') { Viz.full(20); g.fillStyle = '#1f3442'; g.beginPath(); g.roundRect(VIZBACK.x, VIZBACK.y, VIZBACK.w, VIZBACK.h, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('← Volver', VIZBACK.x + VIZBACK.w / 2, VIZBACK.y + 31); drawVersion(); return; }
  if (state === 'mic') { MicTest.draw(frameDt); drawVersion(); return; }
  if (state === 'tut') { Tut.draw(frameDt); drawVersion(); return; }
  if (state === 'menu') { Menu.draw(frameDt); drawVersion(); return; }
  if (state === 'options') { Menu.opt(); drawVersion(); return; }
  drawStaff(); drawDucks(); drawBins();
  g.fillStyle = '#fff'; g.font = '26px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('Nivel ' + (levelIdx + 1) + ' · ' + L.name + (diff > 1 ? ' · ' + DIFF_NAMES[diff] : ''), 24, 40);
  g.textAlign = 'right'; g.fillText('Puntos: ' + score, W - 24, 40);
  { const lv = L.lives ? Math.max(0, L.lives - misses) : -1; g.font = '24px Nunito, system-ui, sans-serif'; g.fillStyle = lv >= 0 && lv <= 2 ? '#d9534f' : '#d9776f'; g.fillText(lv < 0 ? '❤ ∞' : '❤'.repeat(Math.min(lv, 10)) + (lv > 10 ? ' ×' + lv : ''), W - 24, 70); g.font = '26px Nunito, system-ui, sans-serif'; }
  if (L.accel) { g.fillStyle = '#ffca28'; g.font = '20px Nunito, system-ui, sans-serif'; g.fillText('⚡ Velocidad ×' + accelMul.toFixed(2), W - 24, 100); }
  g.fillStyle = '#ffffff22'; g.beginPath(); g.roundRect(W / 2 - 60, 12, 120, 40, 10); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '22px Nunito, system-ui, sans-serif'; g.fillText('Menú', W / 2, 40);
  for (const n of notes) {
    g.globalAlpha = Math.min(ease(cl01((1255 - n.x) / 70)), ease(cl01((n.x - 150) / 80)));
    const col = n.good ? '#7fd8be' : n.near ? '#e0bd62' : n.failed ? '#d9776f' : '#f4efe0';
    if (L.rhythm) {   // cola con la duración y relleno según lo tocado
      const y = noteY(n.bin.step), len = n.d * PPB - 22, spb = 60 / bpmNow();
      g.fillStyle = '#ffffff25'; g.beginPath(); g.roundRect(n.x, y - 6, len, 12, 6); g.fill();
      g.fillStyle = '#7fd8be'; g.beginPath(); g.roundRect(n.x, y - 6, Math.max(0, len * Math.min(1, n.onTune / (n.d * spb))), 12, 6); g.fill();
      drawNote(n.x, y, col, n.bin.step, n.d >= 2, n.bin.acc);
    } else drawNote(n.x, noteY(n.bin.step), col, n.bin.step, true, n.bin.acc, true);
    if (!L.rhythm && n.inZone) { // barra de mantener la nota
      g.fillStyle = '#ffffff30'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60, 8);
      g.fillStyle = '#7fd8be'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60 * Math.min(1, n.hold / L.hold), 8);
    }
    g.globalAlpha = 1;
  }
  drawClouds();   // encima de las notas, debajo de puntos y avisos
  for (const f of flying) { // salto parabólico al contenedor
    const i = bins.indexOf(f.bin), tx = binX(i), ty = BIN_Y + 10, k = ease(Math.min(1, f.t));
    const x = f.x0 + (tx - f.x0) * k, y = f.y0 + (ty - f.y0) * k - Math.sin(Math.PI * k) * 120;
    FX.trail(x, y, '#fff59d'); if (!R3.on()) drawDuck(x, y, 1 - 0.4 * k, k < 0.5 ? -1 : 1, '#69f0ae', t * 20);
  }
  if (L.rhythm && nowBeat >= 0 && nowBeat < 4) { g.fillStyle = '#ffca28'; g.font = 'bold 120px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(Math.floor(nowBeat) + 1), W / 2, 200); }
  for (const q of popups) { g.globalAlpha = 1 - q.t; g.fillStyle = '#e8d9b0'; g.font = 'bold 30px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('+' + q.pts, q.x, q.y - 40 * q.t); g.globalAlpha = 1; }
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
  if (paused) drawPause();
  drawVersion();
}

// Botones al terminar un nivel: ganar = repetir / siguiente / menú; perder = reintentar / menú
let winBest = 0;
function endButtons() {
  const hasNext = state === 'win' && levelIdx + 1 < LEVELS.length, y = 500, h = 70, w = 280, gap = 24;
  const list = [{ t: state === 'win' ? '🔁 Repetir' : '🔁 Reintentar', fn: () => startLevel(levelIdx, diff), col: '#2f6f70' }];
  if (state === 'win' && diff < 3) list.push({ t: '⬆ ' + DIFF_NAMES[diff + 1], fn: () => startLevel(levelIdx, diff + 1), col: '#8a6d2f' });
  if (hasNext) list.push({ t: '➡ Siguiente nivel', fn: () => startLevel(levelIdx + 1), col: '#3f7f88' });
  list.push({ t: '🏠 Menú', fn: leaveLevel, col: '#3a4a56' });
  const x0 = (W - (list.length * w + (list.length - 1) * gap)) / 2;
  return list.map((b, i) => Object.assign(b, { x: x0 + i * (w + gap), y, w, h }));
}
function drawEndButtons() {
  for (const b of endButtons()) { g.fillStyle = b.col; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 16); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 28px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(b.t, b.x + b.w / 2, b.y + 45); }
}
function endClick(p) { for (const b of endButtons()) if (hit(b, p)) { SFX.tick(); b.fn(); return; } }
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
function drawVersion() { g.font = '16px Nunito, system-ui, sans-serif'; g.fillStyle = '#8a96a0'; g.textAlign = 'right'; g.fillText('v' + VERSION, W - 12, H - 10); }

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
let prevState = '', transT = 0;
function frame(ts) { placeUI(); const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; frameDt = dt; update(dt); draw(); drawToasts(dt);
  if (state !== prevState) { prevState = state; transT = 0.28; }
  if (transT > 0) { g.fillStyle = 'rgba(14,110,140,' + (transT / 0.28 * 0.75) + ')'; g.fillRect(0, 0, W, H); transT -= dt; } R3.render(t); requestAnimationFrame(frame); }
function levelBtn(i) { const c = i % 4, r = Math.floor(i / 4), n = Math.min(4, LEVELS.length - r * 4); const x0 = (W - (n * 310 - 30)) / 2; return { x: x0 + c * 310, y: 215 + r * 165, w: 280, h: 140 }; }
const MIXBTN = { x: 140, y: 600, w: 380, h: 52 }, ACHBTN = { x: 540, y: 600, w: 250, h: 52 }, CFGBTN = { x: 810, y: 600, w: 330, h: 52 }, DEV1 = { x: 1000, y: 12, w: 126, h: 30 }, DEV2 = { x: 1134, y: 12, w: 126, h: 30 }, PROFBTN = { x: 270, y: 664, w: 250, h: 40 }, VIEWBTN = { x: 540, y: 664, w: 250, h: 40 }, VIZBTN = { x: 810, y: 664, w: 250, h: 40 }, VIZBACK = { x: 20, y: 18, w: 150, h: 46 };
const hit = (b, p) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
const who = document.getElementById('who'), whoIn = document.getElementById('whoIn'), list = document.getElementById('students');
function setStudent(n) { student = n.trim(); if (student) loadStudent(); else { S = null; A = null; loadedFor = null; } sessionSecs = 0; }
function refreshList() { const d = db(); list.innerHTML = Object.keys(d.students).map(n => '<option value="' + n.replace(/"/g, '&quot;') + '">').join(''); }
refreshList(); whoIn.value = db().last || ''; setStudent(whoIn.value);
whoIn.addEventListener('input', () => setStudent(whoIn.value));
who.style.display = 'none';   // el nombre ahora se escribe al crear el perfil
function leaveLevel() { setPause(false); if (fromConfig) { fromConfig = false; stopClock(); openConfig(); } else toMenu(); }
let devArm = { k: null, t: 0 };
function devAction(k) {   // solo para pruebas: pide confirmar con un segundo toque
  if (!student) { openCreate(); return; }
  if (!(devArm.k === k && performance.now() - devArm.t < 3000)) { devArm = { k, t: performance.now() }; return; }
  devArm = { k: null, t: 0 };
  if (k === 'perfil') { deleteProfile(student); toMenu(); }
  else { ensureStudent(); A = {}; S = newStats(); sessionSecs = 0; toasts = []; saveStudent(); }
}
function toMenu() {
  setPause(false); stopClock(); who.style.display = 'none'; cfgName.style.display = 'none'; refreshList();
  if (!student) { const n = recentStudent(); if (n) switchStudent(n); else { openCreate(); return; } }
  state = 'menu'; Menu.focus();
}
function canvasPoint(e) {
  const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H);
  return { x: (e.clientX - r.left - (r.width - W * k) / 2) / k, y: (e.clientY - r.top - (r.height - H * k) / 2) / k };
}
cv.addEventListener('pointerdown', async e => {
  const p = canvasPoint(e);
  if (paused) { for (const b of pauseBtns()) if (hit(b, p)) { SFX.tick(); b.fn(); break; } return; }
  if (state === 'menu' || state === 'options') Menu.down(p);
  ensureAudio();
  if (!micOn && !micTried && state !== 'mic') { micTried = true; await startMic(); }
  if (state === 'menu' || state === 'options') { /* gestionado por Menu (down/up) */  } else if (state === 'play') { if (p.x > W / 2 - 60 && p.x < W / 2 + 60 && p.y < 54) leaveLevel(); }
  else if (state === 'mic') MicTest.click(p);
  else if (state === 'tut') Tut.click(p);
  else if (state === 'win' || state === 'lose') endClick(p);
  else if (state === 'viz') { if (hit(VIZBACK, p)) toMenu(); }
  else if (state === 'config') configClick(p);
  else if (state === 'ach') { if (hit(achBack, p)) { if (profileFrom) { profileFrom = false; state = 'profile'; } else toMenu(); } }
  else if (state === 'profile') profileClick(p);
  else if (state === 'create') createClick(p);
});
cv.addEventListener('pointermove', e => Menu.move(canvasPoint(e)));
cv.addEventListener('pointerup', e => Menu.up(canvasPoint(e)));
cv.addEventListener('pointercancel', () => Menu.up({ x: -999, y: -999 }));
addEventListener('keydown', e => { if (e.key === 'Escape' && !e.repeat && state === 'play') { setPause(!paused); e.preventDefault(); return; } Menu.key(e); });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });   // al cambiar de pestaña se pausa
let micTried = false;
if (!student) { const n = recentStudent(); if (n) switchStudent(n); else openCreate(); }
requestAnimationFrame(frame);

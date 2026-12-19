// Hungry Oboe · núcleo del juego (paso 2)
const cv = document.getElementById('c'), g = cv.getContext('2d');
const W = cv.width, H = cv.height;
const A4 = 442;

// ---------- Notas ----------
const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SOLFEO = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
function parse(n) { const l = n[0], o = +n[n.length - 1]; return { id: n, label: SOLFEO[l], step: STEP[l] + 7 * (o - 4), midi: 12 * (o + 1) + SEMI[l] }; }

// ---------- Pentagrama ----------
const STAFF_X0 = 150, STAFF_X1 = W - 60, LINE_GAP = 26, STAFF_BOTTOM = 330; // línea inferior = Mi4 (step 2)
const noteY = step => STAFF_BOTTOM - (step - 2) * LINE_GAP / 2;
const MONSTER_X = 110, ZONE_X0 = 190, ZONE_X1 = 330;

// ---------- Entrada de altura: micrófono o teclado (pruebas) ----------
let audioCtx, analyser, abuf, micOn = false;
const keys = {};
addEventListener('keydown', e => keys[e.key] = true);
addEventListener('keyup', e => keys[e.key] = false);
function currentPitch() {
  if (keys['1']) return { midi: 67, cents: 0 }; if (keys['2']) return { midi: 69, cents: 0 };
  if (keys['3']) return { midi: 71, cents: 0 };
  if (keys['q']) return { midi: 69, cents: 40 }; // La desafinado
  if (!micOn) return null;
  analyser.getFloatTimeDomainData(abuf);
  const r = detectPitch(abuf, audioCtx.sampleRate);
  return r ? freqToNote(r.freq, A4) : null;
}
async function startMic() {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)(); await audioCtx.resume();
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 4096;
    audioCtx.createMediaStreamSource(s).connect(analyser); abuf = new Float32Array(4096); micOn = true;
  } catch (e) { micOn = false; }
}

// ---------- Estado ----------
let state = 'menu', levelIdx = 0, L, notes, bins, flying, misses, t = 0, mouth = 0, chomp = 0, msg = '', last = 0;
function startLevel(i) {
  levelIdx = i; L = LEVELS[i];
  const parsed = L.notes.map(parse);
  bins = parsed.map(n => ({ ...n, count: 0 }));
  notes = []; flying = []; misses = 0; spawnT = 1; state = 'play';
}
let spawnT = 0;
function remaining(b) { return L.perNote - b.count - notes.filter(n => n.bin === b).length - flying.filter(n => n.bin === b).length; }
function spawn() {
  const open = bins.filter(b => remaining(b) > 0);
  if (!open.length) return;
  const b = open[Math.floor(Math.random() * open.length)];
  notes.push({ bin: b, x: W + 30, hold: 0, done: false });
}

function update(dt) {
  t += dt; mouth = (Math.sin(t * 8) + 1) / 2; if (chomp > 0) chomp -= dt;
  if (state !== 'play') return;
  spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = L.spawn; }
  const p = currentPitch();
  for (const n of notes) {
    n.x -= L.speed * dt;
    const inZone = n.x >= ZONE_X0 && n.x <= ZONE_X1;
    n.inZone = inZone;
    n.good = inZone && p && p.midi === n.bin.midi && Math.abs(p.cents) <= L.tol;
    n.near = inZone && p && p.midi === n.bin.midi && !n.good; // altura bien, afinación no
    if (n.good) n.hold += dt; else if (inZone) n.hold = Math.max(0, n.hold - dt * 0.5);
    if (n.hold >= L.hold) { n.done = true; flying.push({ bin: n.bin, x0: n.x, y0: noteY(n.bin.step), t: 0 }); }
    else if (n.x < MONSTER_X + 40) { n.done = true; misses++; chomp = 0.35; }
  }
  notes = notes.filter(n => !n.done);
  for (const f of flying) f.t += dt / 0.7;
  for (const f of flying.filter(f => f.t >= 1)) f.bin.count++;
  flying = flying.filter(f => f.t < 1);
  if (bins.every(b => b.count >= L.perNote)) { state = 'win'; }
}

// ---------- Dibujo ----------
function binX(i) { return W / 2 + (i - (bins.length - 1) / 2) * 220; }
const BIN_Y = 560;
function drawStaff() {
  g.strokeStyle = '#e8e0ff'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const y = STAFF_BOTTOM - i * LINE_GAP; g.beginPath(); g.moveTo(STAFF_X0, y); g.lineTo(STAFF_X1, y); g.stroke(); }
  g.fillStyle = '#e8e0ff'; g.font = 'italic 110px Georgia, serif'; g.textAlign = 'center'; g.fillText('𝄞', STAFF_X0 + 40, STAFF_BOTTOM + 10);
  g.fillStyle = 'rgba(105,240,174,.12)'; g.fillRect(ZONE_X0, STAFF_BOTTOM - 4 * LINE_GAP - 60, ZONE_X1 - ZONE_X0, 4 * LINE_GAP + 120);
}
function drawNote(x, y, color, step) {
  g.strokeStyle = '#e8e0ff'; g.lineWidth = 2;
  if (step !== undefined) { // líneas adicionales
    for (let s = 0; s >= step; s -= 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
    for (let s = 12; s <= step; s += 2) { const ly = noteY(s); g.beginPath(); g.moveTo(x - 20, ly); g.lineTo(x + 20, ly); g.stroke(); }
  }
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 3;
  g.beginPath(); g.ellipse(x, y, 14, 10, -0.35, 0, 7); g.fill();
  g.beginPath(); const up = step !== undefined && step < 6; // plica
  if (up) { g.moveTo(x + 12, y - 2); g.lineTo(x + 12, y - 70); } else { g.moveTo(x - 12, y + 2); g.lineTo(x - 12, y + 70); } g.stroke();
}
function drawMonster() {
  const x = MONSTER_X, y = STAFF_BOTTOM - 2 * LINE_GAP, r = 70, m = (chomp > 0 ? 1 : mouth) * 0.55;
  g.fillStyle = chomp > 0 ? '#ff7043' : '#ffca28'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, m, Math.PI * 2 - m); g.closePath(); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(x - 5, y - 38, 8, 0, 7); g.fill();
}
function drawBins() {
  bins.forEach((b, i) => {
    const x = binX(i), full = b.count >= L.perNote;
    g.fillStyle = full ? '#2e7d32' : '#3a2f66'; g.strokeStyle = '#b388ff'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x - 85, BIN_Y - 50, 170, 130, 16); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 34px system-ui'; g.fillText(b.label, x, BIN_Y);
    g.font = '28px system-ui'; g.fillText(b.count + ' / ' + L.perNote, x, BIN_Y + 45);
  });
}
function draw() {
  g.clearRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a1b5a'); gr.addColorStop(1, '#120d24');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  if (state === 'menu') {
    g.fillStyle = '#fff'; g.font = 'bold 72px system-ui'; g.fillText('🎵 Hungry Oboe', W / 2, 260);
    g.font = '32px system-ui'; g.fillText('Toca la nota que se acerca para que el monstruo no se la coma', W / 2, 330);
    g.fillStyle = '#7c4dff'; g.beginPath(); g.roundRect(W / 2 - 160, 400, 320, 90, 20); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 36px system-ui'; g.fillText('Empezar', W / 2, 458);
    g.font = '18px system-ui'; g.fillStyle = '#aaa'; g.fillText('Teclas de prueba: 1 = Sol, 2 = La, 3 = Si, Q = La desafinado', W / 2, 560);
    return;
  }
  drawStaff(); drawMonster(); drawBins();
  g.fillStyle = '#fff'; g.font = '26px system-ui'; g.textAlign = 'left'; g.fillText(L.name, 24, 40);
  g.textAlign = 'right'; g.fillText('Fallos: ' + misses, W - 24, 40);
  for (const n of notes) {
    const col = n.good ? '#69f0ae' : n.near ? '#ffca28' : '#ffffff';
    drawNote(n.x, noteY(n.bin.step), col, n.bin.step);
    if (n.inZone) { // barra de mantener la nota
      g.fillStyle = '#ffffff30'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60, 8);
      g.fillStyle = '#69f0ae'; g.fillRect(n.x - 30, noteY(n.bin.step) - 100, 60 * Math.min(1, n.hold / L.hold), 8);
    }
  }
  for (const f of flying) { // salto parabólico al contenedor
    const i = bins.indexOf(f.bin), tx = binX(i), ty = BIN_Y - 40, k = f.t;
    const x = f.x0 + (tx - f.x0) * k, y = f.y0 + (ty - f.y0) * k - Math.sin(Math.PI * k) * 120;
    g.fillStyle = '#69f0ae'; g.beginPath(); g.ellipse(x, y, 14, 10, -0.35, 0, 7); g.fill();
  }
  const p = currentPitch(); // indicador de lo que oye el juego
  g.textAlign = 'center'; g.font = '28px system-ui'; g.fillStyle = '#ddd';
  g.fillText(p ? ['Do','Do#','Re','Re#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si'][p.midi % 12] + ' ' + (p.cents > 0 ? '+' : '') + Math.round(p.cents) + '¢' : micOn ? 'Escuchando…' : 'Micrófono apagado', W / 2, 700);
  if (state === 'win') {
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 72px system-ui'; g.fillText('¡Nivel completado!', W / 2, 300);
    const stars = misses <= 1 ? 3 : misses <= 4 ? 2 : 1; g.font = '80px system-ui'; g.fillText('⭐'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, 400);
    g.font = '30px system-ui'; g.fillText('Fallos: ' + misses + ' · Toca para repetir', W / 2, 480);
  }
}

// ---------- Bucle y entrada táctil ----------
function frame(ts) { const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; update(dt); draw(); requestAnimationFrame(frame); }
cv.addEventListener('pointerdown', async () => {
  if (state === 'menu') { await startMic(); startLevel(0); }
  else if (state === 'win') startLevel(levelIdx);
});
requestAnimationFrame(frame);

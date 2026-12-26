// Pantalla "Configurar niveles": interfaz inmediata dibujada en el canvas.
let cfgIdx = 0, cfgBtns = [], cfgMsg = '', cfgDiff = 1;
const CFG_NOTES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'];
const CFG_ALT = ['C#4', 'Eb4', 'F#4', 'G#4', 'Ab4', 'Bb4', 'C#5', 'Eb5', 'F#5', 'G#5', 'Ab5', 'Bb5'];
const SUP = { 4: '', 5: '⁵', 6: '⁶' };
const NOTE_LABEL = n => parse(n).label + (SUP[n[n.length - 1]] || '');
const cfgName = document.getElementById('cfgName'), io = document.getElementById('io'), ioText = document.getElementById('ioText');
const rnd = (v, d) => Math.round(v * d) / d;

function openConfig() { cfgIdx = Math.min(cfgIdx, LEVELS.length - 1); state = 'config'; who.style.display = 'none'; cfgName.style.display = 'block'; cfgName.value = LEVELS[cfgIdx].name; cfgMsg = ''; }
function closeConfig() { cfgName.style.display = 'none'; io.style.display = 'none'; saveLevels(); toMenu(); }
cfgName.addEventListener('input', () => { LEVELS[cfgIdx].name = cfgName.value; saveLevels(); });
function cfgGo(i) { cfgIdx = (i + LEVELS.length) % LEVELS.length; cfgName.value = LEVELS[cfgIdx].name; }

function newLevel(src) {
  if (LEVELS.length >= 8) { cfgMsg = 'Máximo 8 niveles.'; return; }
  const l = src ? JSON.parse(JSON.stringify(src)) : { name: 'Nivel nuevo', notes: ['G4', 'A4', 'B4'], perNote: 5, tol: 30, hold: 0.5, speed: 90, spawn: 3.2, lives: 6 };
  if (src) l.name += ' (copia)';
  LEVELS.splice(cfgIdx + 1, 0, l); cfgGo(cfgIdx + 1); saveLevels();
}
function delLevel() {
  if (LEVELS.length <= 1) { cfgMsg = 'Tiene que quedar al menos un nivel.'; return; }
  LEVELS.splice(cfgIdx, 1); cfgGo(Math.min(cfgIdx, LEVELS.length - 1)); saveLevels(); cfgMsg = 'Nivel borrado. El progreso guardado sigue el número de nivel.';
}
function setRhythm(on) {
  const l = LEVELS[cfgIdx]; if (!!l.rhythm === on) return;
  if (on) Object.assign(l, { rhythm: true, bpm: 60, figs: [1, 1, 2], cover: 0.65, gap: 0, hold: 0, speed: 0, spawn: 0 });
  else { delete l.rhythm; delete l.bpm; delete l.figs; delete l.cover; delete l.gap; Object.assign(l, { hold: 0.5, speed: 90, spawn: 3.2 }); }
  saveLevels();
}
function toggleNote(n) {
  const l = LEVELS[cfgIdx], i = l.notes.indexOf(n);
  if (i >= 0) { if (l.notes.length > 1) l.notes.splice(i, 1); else cfgMsg = 'Al menos una nota.'; }
  else if (l.notes.length < 6) l.notes.push(n); else { cfgMsg = 'Máximo 6 notas por nivel.'; return; }
  l.notes.sort((a, b) => parse(a).midi - parse(b).midi); saveLevels();
}
function toggleFig(f) {
  const l = LEVELS[cfgIdx], has = l.figs.includes(f), only = l.figs.filter(x => x === f).length === l.figs.length;
  if (has && only) { cfgMsg = 'Al menos una figura.'; return; }
  l.figs = has ? l.figs.filter(x => x !== f) : l.figs.concat([f]); saveLevels();
}
function button(x, y, w, h, text, fn, on, size) {
  g.fillStyle = on ? '#2f6f70' : '#1f3442'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = (size || 22) + 'px Nunito, system-ui, sans-serif'; g.fillText(text, x + w / 2, y + h / 2 + 8);
  cfgBtns.push({ x, y, w, h, fn });
}
function stepper(label, key, min, max, step, fmt, x, y, zero, obj, done) {
  const l = obj || LEVELS[cfgIdx], v = l[key] === undefined ? min : l[key];
  g.fillStyle = '#ddd'; g.textAlign = 'left'; g.font = '22px Nunito, system-ui, sans-serif'; g.fillText(label, x, y + 30);
  const bx = x + 290;
  button(bx, y, 50, 44, '−', () => { l[key] = Math.max(min, rnd(v - step, 100)); if (done) done(); saveLevels(); });
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 24px Nunito, system-ui, sans-serif'; g.fillText(zero !== undefined && v === zero ? 'sin límite' : fmt(v), bx + 110, y + 30);
  button(bx + 170, y, 50, 44, '+', () => { l[key] = Math.min(max, rnd(v + step, 100)); if (done) done(); saveLevels(); });
}
function section(text, y) {
  g.fillStyle = '#c9a552'; g.textAlign = 'left'; g.font = 'bold 18px Nunito, system-ui, sans-serif'; g.fillText(text.toUpperCase(), 70, y);
  g.strokeStyle = 'rgba(212,179,94,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(70 + g.measureText(text.toUpperCase()).width + 14, y - 6); g.lineTo(1210, y - 6); g.stroke();
}
function drawConfig() {
  cfgBtns = []; const l = LEVELS[cfgIdx], C1 = 70, C2 = 670;
  g.fillStyle = 'rgba(10,22,34,.8)'; g.beginPath(); g.roundRect(10, 8, W - 20, H - 16, 20); g.fill();   // fondo oscuro para que se lea sobre el cielo
  g.fillStyle = '#fff'; g.font = 'bold 38px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('Configurar niveles', W / 2, 54);
  button(30, 18, 150, 46, '← Volver', closeConfig);
  button(W - 270, 18, 240, 46, 'Exportar / Importar', () => { ioText.value = JSON.stringify(LEVELS, null, 1); io.style.display = 'block'; cfgMsg = ''; });
  // Nivel: selector y acciones, nombre y modo
  button(C1, 78, 50, 46, '◀', () => cfgGo(cfgIdx - 1));
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 26px Nunito, system-ui, sans-serif'; g.fillText('Nivel ' + (cfgIdx + 1) + ' de ' + LEVELS.length, 250, 110);
  button(380, 78, 50, 46, '▶', () => cfgGo(cfgIdx + 1));
  button(480, 78, 150, 46, '+ Nuevo', () => newLevel());
  button(640, 78, 140, 46, 'Copiar', () => newLevel(l));
  button(790, 78, 130, 46, 'Borrar', delLevel);
  g.fillStyle = '#ddd'; g.font = '22px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('Nombre', C1, 168);   // el campo de texto está encima
  g.fillText('Modo', 700, 168);
  button(780, 136, 170, 46, 'Lectura', () => setRhythm(false), !l.rhythm);
  button(960, 136, 150, 46, 'Ritmo', () => setRhythm(true), !!l.rhythm);
  // Notas
  section('Notas del nivel (de 1 a 6)', 214);
  CFG_NOTES.forEach((n, i) => button(C1 + i * 76, 224, 70, 44, NOTE_LABEL(n), () => toggleNote(n), l.notes.includes(n)));
  CFG_ALT.forEach((n, i) => button(C1 + i * 76, 276, 70, 44, NOTE_LABEL(n), () => toggleNote(n), l.notes.includes(n)));
  // Ajustes numéricos (tres filas fijas)
  section('Ajustes', 350);
  [1, 2, 3].forEach((d, i) => button(200 + i * 160, 328, 150, 30, DIFF_NAMES[d], () => { cfgDiff = d; }, d === cfgDiff, 18));
  const r1 = 360, r2 = 414, r3 = 468;
  if (cfgDiff > 1) {
    const x = diffOf(l, cfgDiff), keep = () => { (l.diff = l.diff || {})[cfgDiff] = x; }, e = levelFor(l, cfgDiff);
    stepper('Aciertos extra por nota', 'hits', 0, 10, 1, v => '+' + v, C1, r1, undefined, x, keep);
    stepper(l.rhythm ? 'Más tempo (%)' : 'Más velocidad (%)', 'speed', 0, 60, 5, v => '+' + v, C2, r1, undefined, x, keep);
    stepper('Margen más estrecho (cents)', 'tol', 0, 25, 1, v => '−' + v, C1, r2, undefined, x, keep);
    stepper('Nubes extra', 'clouds', 0, MAX_CLOUDS, 1, v => '+' + v, C2, r2, undefined, x, keep);
    g.fillStyle = '#c9a552'; g.textAlign = 'left'; g.font = '22px Nunito, system-ui, sans-serif';
    g.fillText('Queda así: ' + e.perNote + ' aciertos por nota · margen ±' + e.tol + ' · ' + (l.rhythm ? e.bpm + ' pulsos/min' : 'velocidad ' + Math.round(e.speed * (e.tempoMul || 1))) + ' · ' + e.clouds + ' nubes · vidas como en la base', C1, r3 + 30);
  } else {
  stepper('Aciertos por nota', 'perNote', 1, 12, 1, v => v, C1, r1);
  stepper('Vidas', 'lives', 0, 15, 1, v => v, C2, r1, 0);
  stepper('Margen afinación (cents)', 'tol', 5, 50, 1, v => '±' + v, C1, r2);
  if (!l.rhythm) {
    stepper('Mantener la nota (s)', 'hold', 0.2, 2, 0.1, v => v.toFixed(1), C2, r2);
    stepper('Velocidad', 'speed', 40, 200, 10, v => v, C1, r3);
    stepper('Segundos entre notas', 'spawn', 1.5, 6, 0.2, v => v.toFixed(1), C2, r3);
  } else {
    stepper('Tempo (pulsos/min)', 'bpm', 40, 120, 4, v => v, C2, r2);
    stepper('Mínimo tocado (%)', 'cover', 0.3, 0.95, 0.05, v => Math.round(v * 100), C1, r3);
    g.fillStyle = '#ddd'; g.textAlign = 'left'; g.font = '22px Nunito, system-ui, sans-serif'; g.fillText('Figuras', C2, r3 + 30);
    button(C2 + 290, r3, 105, 44, 'Negra', () => toggleFig(1), l.figs.includes(1));
    button(C2 + 405, r3, 105, 44, 'Blanca', () => toggleFig(2), l.figs.includes(2));
  }
  }
  button(C1, 524, 350, 44, 'Acelerar al acertar (hasta ×1,6): ' + (l.accel ? 'Sí' : 'No'), () => { l.accel = !l.accel; saveLevels(); }, !!l.accel, 18);
  button(435, 524, 220, 44, '☁ Nubes (base): ' + (l.clouds || 0) + '  ▸', () => { l.clouds = ((l.clouds || 0) + 1) % (MAX_CLOUDS + 1); saveLevels(); }, !!l.clouds, 18);
  { const cur = l.base || 'auto', opts = [['auto', 'Automática (' + BASE_STYLES[cfgIdx % BASE_STYLES.length][1] + ')']].concat(BASE_STYLES), k = opts.findIndex(o => o[0] === cur);
    button(C2, 524, 530, 44, '🎵 Base musical: ' + opts[Math.max(0, k)][1] + '  ▸', () => { const nx = opts[(Math.max(0, k) + 1) % opts.length][0]; if (nx === 'auto') delete l.base; else l.base = nx; saveLevels(); if (actx && mixMode === 'base') { baseStyle = baseFor(l, cfgIdx); previewMix(); } }, false, 20); }
  // Acciones
  section('Acciones', 600);
  button(C1, 612, 360, 50, '▶ Probar este nivel', () => { cfgName.style.display = 'none'; saveLevels(); startLevel(cfgIdx, cfgDiff); fromConfig = true; }, true);
  button(C2, 612, 340, 50, 'Restablecer todos', () => { LEVELS = JSON.parse(JSON.stringify(DEFAULT_LEVELS)); saveLevels(); cfgGo(0); cfgMsg = 'Niveles originales restaurados.'; });
  g.fillStyle = '#ffca28'; g.textAlign = 'center'; g.font = '20px Nunito, system-ui, sans-serif'; g.fillText(cfgMsg, W / 2, 686);
  g.fillStyle = '#8a96a0'; g.font = '16px Nunito, system-ui, sans-serif'; g.fillText('Los cambios se guardan solos en este dispositivo. Usa Exportar/Importar para pasarlos a otro iPad.', W / 2, 706);
}
function configClick(p) {
  for (const b of cfgBtns) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
}
document.getElementById('ioLoad').onclick = () => {
  try { const a = JSON.parse(ioText.value); if (!validLevels(a)) throw 0; LEVELS = migrateLevels(a); saveLevels(); cfgGo(0); io.style.display = 'none'; cfgMsg = 'Niveles importados (' + a.length + ').'; }
  catch (e) { ioText.style.outline = '3px solid #ff5252'; setTimeout(() => ioText.style.outline = '', 1500); }
};
document.getElementById('ioClose').onclick = () => io.style.display = 'none';

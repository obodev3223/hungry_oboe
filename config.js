// Pantalla "Configurar niveles": interfaz inmediata dibujada en el canvas.
let cfgIdx = 0, cfgBtns = [], cfgMsg = '';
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
  const l = src ? JSON.parse(JSON.stringify(src)) : { name: 'Nivel nuevo', notes: ['G4', 'A4', 'B4'], perNote: 5, tol: 30, hold: 0.5, speed: 90, spawn: 3.2, maxMisses: 6 };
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
function button(x, y, w, h, text, fn, on) {
  g.fillStyle = on ? '#7c4dff' : '#3a2f66'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '22px system-ui'; g.fillText(text, x + w / 2, y + h / 2 + 8);
  cfgBtns.push({ x, y, w, h, fn });
}
function stepper(label, key, min, max, step, fmt, x, y, zero) {
  const l = LEVELS[cfgIdx], v = l[key] === undefined ? min : l[key];
  g.fillStyle = '#ddd'; g.textAlign = 'left'; g.font = '22px system-ui'; g.fillText(label, x, y + 32);
  const bx = x + 300;
  button(bx, y, 50, 46, '−', () => { l[key] = Math.max(min, rnd(v - step, 100)); saveLevels(); });
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 24px system-ui'; g.fillText(zero !== undefined && v === zero ? 'sin límite' : fmt(v), bx + 135, y + 32);
  button(bx + 220, y, 50, 46, '+', () => { l[key] = Math.min(max, rnd(v + step, 100)); saveLevels(); });
}
function drawConfig() {
  cfgBtns = []; const l = LEVELS[cfgIdx];
  g.fillStyle = '#fff'; g.font = 'bold 40px system-ui'; g.textAlign = 'center'; g.fillText('Configurar niveles', W / 2, 52);
  button(20, 18, 150, 46, '← Volver', closeConfig);
  button(W - 250, 18, 230, 46, 'Exportar / Importar', () => { ioText.value = JSON.stringify(LEVELS, null, 1); io.style.display = 'block'; cfgMsg = ''; });
  // selector de nivel y acciones
  button(250, 80, 50, 46, '◀', () => cfgGo(cfgIdx - 1));
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 26px system-ui'; g.fillText('Nivel ' + (cfgIdx + 1) + ' de ' + LEVELS.length, 430, 112);
  button(560, 80, 50, 46, '▶', () => cfgGo(cfgIdx + 1));
  button(660, 80, 160, 46, '+ Nuevo', () => newLevel());
  button(830, 80, 140, 46, 'Copiar', () => newLevel(l));
  button(980, 80, 130, 46, 'Borrar', delLevel);
  g.fillStyle = '#aaa'; g.font = '18px system-ui'; g.textAlign = 'left'; g.fillText('Nombre:', 250, 180);   // el campo de texto está encima
  // modo
  button(830, 150, 190, 46, 'Lectura', () => setRhythm(false), !l.rhythm);
  button(1030, 150, 150, 46, 'Ritmo', () => setRhythm(true), !!l.rhythm);
  // notas
  g.fillStyle = '#ddd'; g.font = '20px system-ui'; g.textAlign = 'left'; g.fillText('Notas del nivel (de 1 a 6):', 110, 232);
  CFG_NOTES.forEach((n, i) => button(70 + i * 76, 244, 70, 46, NOTE_LABEL(n), () => toggleNote(n), l.notes.includes(n)));
  CFG_ALT.forEach((n, i) => button(70 + i * 76, 298, 70, 46, NOTE_LABEL(n), () => toggleNote(n), l.notes.includes(n)));
  // parámetros
  const col1 = 110, col2 = 690; let y = 366;
  stepper('Aciertos por nota', 'perNote', 1, 12, 1, v => v, col1, y);
  stepper('Fallos permitidos', 'maxMisses', 0, 30, 1, v => v, col2, y, 0);
  y += 64; stepper('Margen afinación (cents)', 'tol', 5, 50, 1, v => '±' + v, col1, y);
  if (!l.rhythm) {
    stepper('Mantener la nota (s)', 'hold', 0.2, 2, 0.1, v => v.toFixed(1), col2, y);
    y += 64; stepper('Velocidad', 'speed', 40, 200, 10, v => v, col1, y);
    stepper('Segundos entre notas', 'spawn', 1.5, 6, 0.2, v => v.toFixed(1), col2, y);
  } else {
    stepper('Tempo (pulsos/min)', 'bpm', 40, 120, 4, v => v, col2, y);
    y += 64; stepper('Mínimo tocado (%)', 'cover', 0.3, 0.95, 0.05, v => Math.round(v * 100), col1, y);
    g.fillStyle = '#ddd'; g.textAlign = 'left'; g.font = '22px system-ui'; g.fillText('Figuras', col2, y + 32);
    button(col2 + 300, y, 120, 46, 'Negra', () => toggleFig(1), l.figs.includes(1));
    button(col2 + 430, y, 120, 46, 'Blanca', () => toggleFig(2), l.figs.includes(2));
  }
  button(110, 500, 640, 46, 'Acelerar con los aciertos (+4 % cada uno, hasta ×1,6): ' + (l.accel ? 'Sí' : 'No'), () => { l.accel = !l.accel; saveLevels(); }, !!l.accel);
  y += 64;
  button(110, 580, 400, 46, 'Desbloquear todos los niveles: ' + (unlockAll ? 'Sí' : 'No'), () => { unlockAll = !unlockAll; try { localStorage.setItem('hungry_oboe_unlock', unlockAll ? '1' : '0'); } catch (e) {} }, unlockAll);
  button(530, 580, 300, 46, '▶ Probar este nivel', () => { cfgName.style.display = 'none'; saveLevels(); startLevel(cfgIdx); fromConfig = true; });
  button(850, 580, 320, 46, 'Restablecer todos', () => { LEVELS = JSON.parse(JSON.stringify(DEFAULT_LEVELS)); saveLevels(); cfgGo(0); cfgMsg = 'Niveles originales restaurados.'; });
  g.fillStyle = '#ffca28'; g.textAlign = 'center'; g.font = '22px system-ui'; g.fillText(cfgMsg, W / 2, 660);
  g.fillStyle = '#8d86a8'; g.font = '17px system-ui'; g.fillText('Los cambios se guardan solos en este dispositivo. Usa Exportar/Importar para pasarlos a otro iPad.', W / 2, 690);
}
function configClick(p) {
  for (const b of cfgBtns) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
}
document.getElementById('ioLoad').onclick = () => {
  try { const a = JSON.parse(ioText.value); if (!validLevels(a)) throw 0; LEVELS = a; saveLevels(); cfgGo(0); io.style.display = 'none'; cfgMsg = 'Niveles importados (' + a.length + ').'; }
  catch (e) { ioText.style.outline = '3px solid #ff5252'; setTimeout(() => ioText.style.outline = '', 1500); }
};
document.getElementById('ioClose').onclick = () => io.style.display = 'none';

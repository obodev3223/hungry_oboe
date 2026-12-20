// Perfil de alumno: avatar ilustrado, instrumento, título, medallas, logros y estadísticas.
const AVATARS = [
  { id: 'duck', e: '🦆', c: '#ffb300' }, { id: 'frog', e: '🐸', c: '#66bb6a' }, { id: 'fox', e: '🦊', c: '#ff7043' }, { id: 'panda', e: '🐼', c: '#90a4ae' },
  { id: 'tiger', e: '🐯', c: '#ffa726' }, { id: 'owl', e: '🦉', c: '#a1887f' }, { id: 'octo', e: '🐙', c: '#ba68c8' }, { id: 'unicorn', e: '🦄', c: '#f48fb1' },
  { id: 'rabbit', e: '🐰', c: '#f06292' }, { id: 'monkey', e: '🐵', c: '#bcaaa4' }, { id: 'penguin', e: '🐧', c: '#4fc3f7' }, { id: 'turtle', e: '🐢', c: '#26a69a' },
];
// Instrumentos ilustrados. Por ahora el juego se toca con oboe; el instrumento queda guardado como dato del perfil.
const INSTR = [
  { id: 'oboe', n: 'Oboe', c: '#546e7a', draw: 'oboe' }, { id: 'sax', n: 'Saxofón', e: '🎷', c: '#ffb300' }, { id: 'trumpet', n: 'Trompeta', e: '🎺', c: '#ff8f00' },
  { id: 'violin', n: 'Violín', e: '🎻', c: '#8d6e63' }, { id: 'guitar', n: 'Guitarra', e: '🎸', c: '#ef5350' }, { id: 'piano', n: 'Piano', e: '🎹', c: '#7e57c2' },
  { id: 'drums', n: 'Batería', e: '🥁', c: '#26a69a' },
];
const instrOf = id => INSTR.find(i => i.id === id) || INSTR[0];
const newName = document.getElementById('newName');
let draft = { avatar: 'duck', instrument: 'oboe' }, createMsg = '', createBtns = [];
function drawOboeIcon(cx, cy, r) {   // oboe dibujado: cuerpo oscuro, llaves doradas, pabellón y lengüeta
  g.save(); g.translate(cx, cy); g.rotate(-Math.PI / 4);
  const L2 = r * 1.5, w = r * 0.2;
  g.fillStyle = '#d7a86e'; g.beginPath(); g.roundRect(-r * 0.04, -L2 / 2 - r * 0.34, r * 0.08, r * 0.38, 2); g.fill();   // lengüeta
  g.fillStyle = '#212121'; g.beginPath(); g.roundRect(-w / 2, -L2 / 2, w, L2, w / 2); g.fill();                         // cuerpo
  g.beginPath(); g.moveTo(-w / 2, L2 / 2 - r * 0.25); g.lineTo(-w * 1.15, L2 / 2 + r * 0.12); g.lineTo(w * 1.15, L2 / 2 + r * 0.12); g.lineTo(w / 2, L2 / 2 - r * 0.25); g.fill(); // pabellón
  g.fillStyle = '#ffd54f';
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(0, -L2 / 2 + r * 0.3 + i * r * 0.25, w * 0.42, 0, 7); g.fill(); }
  g.fillRect(w * 0.45, -L2 / 2 + r * 0.45, w * 0.35, r * 0.7);
  g.restore();
}
function instrCircle(cx, cy, r, ins, ring) {
  g.fillStyle = ins.c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  if (ring) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); }
  if (ins.draw === 'oboe') drawOboeIcon(cx, cy, r * 1.05);
  else { g.font = Math.round(r * 1.1) + 'px Nunito, system-ui, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(ins.e, cx, cy + r * 0.38); }
}
const recentStudent = () => Object.keys(db().students).sort((a, b) => (db().students[b].lastPlayed || 0) - (db().students[a].lastPlayed || 0))[0] || '';
function setInstrument(id) { if (!student) return; touchProfile(); const d = db(); d.students[student].instrument = id; saveDb(d); }
function openCreate() {
  draft = { avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)].id, instrument: 'oboe' }; createMsg = '';
  newName.value = ''; newName.style.display = 'block'; who.style.display = 'none'; state = 'create';
  setTimeout(() => newName.focus(), 50);
}
function finishCreate() {
  const name = newName.value.trim();
  if (!name) { createMsg = 'Escribe tu nombre para continuar'; newName.focus(); return; }
  if (db().students[name]) { createMsg = 'Ya hay un alumno con ese nombre'; return; }
  newName.style.display = 'none'; student = name; whoIn.value = name;
  const d = db(); d.students[name] = { levels: {}, avatar: draft.avatar, instrument: draft.instrument, created: Date.now(), lastPlayed: Date.now() }; d.last = name; saveDb(d);
  loadStudent(); sessionSecs = 0; refreshList(); state = 'menu';
}
function drawCreate() {
  createBtns = [];
  g.fillStyle = 'rgba(18,14,48,.86)'; g.beginPath(); g.roundRect(120, 30, 1040, 670, 24); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 44px Nunito, system-ui, sans-serif'; g.fillText('🎵 ¡Crea tu perfil!', W / 2, 90);
  g.font = '22px Nunito, system-ui, sans-serif'; g.fillStyle = '#cfc8ff'; g.fillText('¿Cómo te llamas?', W / 2, 138 - 0);
  // el campo de nombre (HTML) queda sobre el hueco y=112..166; se baja el resto
  g.fillStyle = '#fff'; g.font = 'bold 24px Nunito, system-ui, sans-serif'; g.fillText('Elige tu avatar', W / 2, 215);
  AVATARS.forEach((a, i) => {
    const cx = 330 + (i % 6) * 124, cy = 270 + Math.floor(i / 6) * 84;
    avatarCircle(cx, cy, 34, a, a.id === draft.avatar); createBtns.push({ x: cx - 36, y: cy - 36, w: 72, h: 72, fn: () => draft.avatar = a.id });
  });
  g.fillStyle = '#fff'; g.font = 'bold 24px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('Elige tu instrumento', W / 2, 410);
  INSTR.forEach((ins, i) => {
    const cx = 220 + i * 140 + 0, cy = 480;
    instrCircle(cx + 40, cy, 42, ins, ins.id === draft.instrument); createBtns.push({ x: cx - 4, y: cy - 46, w: 88, h: 92, fn: () => draft.instrument = ins.id });
    g.fillStyle = ins.id === draft.instrument ? '#ffca28' : '#cfc8ff'; g.font = '17px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(ins.n, cx + 40, cy + 72);
  });
  g.fillStyle = '#ffca28'; g.font = '20px Nunito, system-ui, sans-serif'; g.fillText(createMsg, W / 2, 586);
  g.fillStyle = '#43a047'; g.beginPath(); g.roundRect(W / 2 - 150, 600, 300, 64, 18); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 30px Nunito, system-ui, sans-serif'; g.fillText('¡Empezar!', W / 2, 642);
  createBtns.push({ x: W / 2 - 150, y: 600, w: 300, h: 64, fn: finishCreate });
  if (Object.keys(db().students).length) { g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(20, 18, 150, 46, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px Nunito, system-ui, sans-serif'; g.fillText('← Volver', 95, 48); createBtns.push({ x: 20, y: 18, w: 150, h: 46, fn: () => { newName.style.display = 'none'; toMenu(); } }); }
}
function createClick(p) { for (const b of createBtns) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; } }
newName.addEventListener('keydown', e => { if (e.key === 'Enter') finishCreate(); });
let profBtns = [], profDel = null;
const hashName = n => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function avatarOf(name) { const s = db().students[name], id = s && s.avatar; return AVATARS.find(a => a.id === id) || AVATARS[hashName(name || '') % AVATARS.length]; }
function profData(name) { return db().students[name] || null; }
function touchProfile() {   // crea o actualiza los datos de perfil (se llama al jugar o al elegir avatar)
  if (!student) return;
  const d = db(), s = d.students[student] = d.students[student] || { levels: {} };
  s.created = s.created || Date.now(); s.instrument = s.instrument || 'oboe'; s.avatar = s.avatar || avatarOf(student).id; s.lastPlayed = Date.now();
  d.last = student; saveDb(d);
}
function setAvatar(id) { if (!student) return; touchProfile(); const d = db(); d.students[student].avatar = id; saveDb(d); }
function switchStudent(name) { student = name; whoIn.value = name; loadStudent(); sessionSecs = 0; profDel = null; }
function deleteProfile(name) {
  const d = db(); delete d.students[name]; if (d.last === name) d.last = ''; saveDb(d);
  if (student === name) { student = ''; whoIn.value = ''; S = null; A = null; loadedFor = null; }
  profDel = null; refreshList();
}
function medalColors(stars) { return stars >= 3 ? ['#ffd54f', '#ff8f00'] : stars === 2 ? ['#eceff1', '#90a4ae'] : stars === 1 ? ['#d7915a', '#8d5524'] : null; }

function pbtn(x, y, w, h, text, fn, opt = {}) {
  g.fillStyle = opt.fill || '#3a2f66'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = (opt.font || 20) + 'px Nunito, system-ui, sans-serif'; g.fillText(text, x + w / 2, y + h / 2 + 7);
  profBtns.push({ x, y, w, h, fn });
}
function avatarCircle(cx, cy, r, av, ring) {
  g.fillStyle = av.c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  if (ring) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); }
  g.font = Math.round(r * 1.1) + 'px Nunito, system-ui, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(av.e, cx, cy + r * 0.38);
}
function drawProfile() {
  profBtns = [];
  ensureStudent(); touchOnce();
  const av = avatarOf(student), pd = profData(student) || {}, n = achCount(), tt = titleFor(n), pr = progress();
  g.fillStyle = 'rgba(18,14,48,.86)'; g.beginPath(); g.roundRect(40, 80, 1200, 640, 20); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 40px Nunito, system-ui, sans-serif'; g.fillText('👤 Perfil', W / 2, 54);
  pbtn(20, 18, 150, 46, '← Volver', () => toMenu());
  // columna izquierda
  avatarCircle(250, 205, 84, av, true);
  g.fillStyle = '#fff'; g.font = 'bold 36px Nunito, system-ui, sans-serif'; g.fillText(student, 250, 335);
  g.font = '22px Nunito, system-ui, sans-serif'; g.fillStyle = '#cfc8ff';
  g.fillText('Instrumento: ' + instrOf(pd.instrument).n, 250, 372);
  g.fillText(tt[2] + ' ' + tt[1], 250, 404);
  g.fillText('🏆 ' + n + ' / ' + ACH.length + ' logros', 250, 436);
  g.fillText('Desde: ' + (pd.created ? new Date(pd.created).toLocaleDateString('es-ES') : 'hoy'), 250, 468);
  // selector de avatar
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 22px Nunito, system-ui, sans-serif'; g.fillText('Elige tu avatar', 480, 118);
  AVATARS.forEach((a, i) => {
    const cx = 520 + (i % 6) * 120, cy = 160 + Math.floor(i / 6) * 76;
    avatarCircle(cx, cy, 31, a, a.id === av.id); profBtns.push({ x: cx - 34, y: cy - 34, w: 68, h: 68, fn: () => setAvatar(a.id) });
  });
  // instrumento
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 22px Nunito, system-ui, sans-serif'; g.fillText('Instrumento', 480, 292);
  INSTR.forEach((ins, i) => { const cx = 520 + i * 84, cy = 330; instrCircle(cx, cy, 26, ins, ins.id === (pd.instrument || 'oboe')); profBtns.push({ x: cx - 28, y: cy - 28, w: 56, h: 56, fn: () => setInstrument(ins.id) }); });
  // estadísticas
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 22px Nunito, system-ui, sans-serif'; g.fillText('Estadísticas', 480, 394);
  g.font = '20px Nunito, system-ui, sans-serif'; g.fillStyle = '#cfc8ff';
  g.fillText('Esta sesión: ' + Math.round(sessionSecs / 60) + ' min · Últimos 7 días: ' + Math.round(weekSecs() / 60) + ' min · Días seguidos: ' + dayStreak(), 480, 422);
  g.fillText('Notas acertadas: ' + S.hits + ' · Clavadas: ' + S.perfect + ' · Mejor racha: ' + S.bestStreak + ' · Niveles completados: ' + levelsDone() + '/' + LEVELS.length, 480, 450);
  // medallas de nivel
  g.fillStyle = '#fff'; g.font = 'bold 22px Nunito, system-ui, sans-serif'; g.fillText('Medallas de nivel', 480, 488);
  LEVELS.forEach((lv, i) => {
    const cx = 510 + i * 64, cy = 528, res = pr[i], col = res && medalColors(res.stars);
    if (col) { g.fillStyle = col[1]; g.beginPath(); g.arc(cx, cy, 25, 0, 7); g.fill(); g.fillStyle = col[0]; g.beginPath(); g.arc(cx, cy, 19, 0, 7); g.fill(); g.fillStyle = '#3b2a10'; }
    else { g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, 25, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; }
    g.textAlign = 'center'; g.font = 'bold 22px Nunito, system-ui, sans-serif'; g.fillText(i + 1, cx, cy + 8);
  });
  g.textAlign = 'left'; g.fillStyle = '#aaa'; g.font = '15px Nunito, system-ui, sans-serif'; g.fillText('🥉 1 estrella · 🥈 2 estrellas · 🥇 3 estrellas', 480, 572);
  // logros recientes
  g.fillStyle = '#fff'; g.font = 'bold 22px Nunito, system-ui, sans-serif'; g.fillText('Últimos logros', 480, 602);
  const got = ACH.filter(a => A[a.id]).sort((a, b) => A[b.id] - A[a.id]).slice(0, 10);
  if (!got.length) { g.fillStyle = '#aaa'; g.font = '18px Nunito, system-ui, sans-serif'; g.fillText('Aún no hay logros: ¡a tocar!', 480, 640); }
  got.forEach((a, i) => { g.font = '34px Nunito, system-ui, sans-serif'; g.fillText(a.icon, 480 + i * 58, 656); });
  pbtn(1010, 620, 200, 40, '🏆 Ver logros', () => { state = 'ach'; profileFrom = true; });
  // alumnos: cambiar, nuevo, borrar
  g.fillStyle = 'rgba(18,14,48,.9)'; g.fillRect(0, 676, W, 44);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '18px Nunito, system-ui, sans-serif'; g.fillText('Alumnos:', 60, 703);
  const names = Object.keys(db().students).sort((a, b) => (db().students[b].lastPlayed || 0) - (db().students[a].lastPlayed || 0)).slice(0, 5);
  names.forEach((nm, i) => {
    const x = 150 + i * 150, a = avatarOf(nm);
    g.fillStyle = nm === student ? '#7c4dff' : '#3a2f66'; g.beginPath(); g.roundRect(x, 684, 142, 34, 10); g.fill();
    g.fillStyle = a.c; g.beginPath(); g.arc(x + 17, 701, 13, 0, 7); g.fill(); g.font = '16px Nunito, system-ui, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(a.e, x + 17, 707);
    g.textAlign = 'left'; g.font = '16px Nunito, system-ui, sans-serif'; g.fillText(nm.length > 10 ? nm.slice(0, 9) + '…' : nm, x + 36, 707);
    profBtns.push({ x, y: 684, w: 142, h: 34, fn: () => switchStudent(nm) });
  });
  pbtn(910, 684, 150, 34, '+ Nuevo alumno', () => { openCreate(); }, { font: 16 });
  const arm = profDel && profDel === student && performance.now() - profDelT < 4000;
  pbtn(1070, 684, 160, 34, arm ? '¿Seguro? Pulsa otra vez' : '🗑 Borrar perfil', () => { if (arm) deleteProfile(student); else { profDel = student; profDelT = performance.now(); } }, { font: 15, fill: arm ? '#c62828' : '#3a2f66' });
}
let profDelT = 0, touchedFor = null, profileFrom = false;
function touchOnce() { if (touchedFor !== student && profData(student)) touchedFor = student; }
function profileClick(p) {
  for (const b of profBtns) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
}

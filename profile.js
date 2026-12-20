// Perfil de alumno: avatar ilustrado, instrumento, título, medallas, logros y estadísticas.
const AVATARS = [
  { id: 'duck', e: '🦆', c: '#ffb300' }, { id: 'frog', e: '🐸', c: '#66bb6a' }, { id: 'fox', e: '🦊', c: '#ff7043' }, { id: 'panda', e: '🐼', c: '#90a4ae' },
  { id: 'tiger', e: '🐯', c: '#ffa726' }, { id: 'owl', e: '🦉', c: '#a1887f' }, { id: 'octo', e: '🐙', c: '#ba68c8' }, { id: 'unicorn', e: '🦄', c: '#f48fb1' },
  { id: 'rabbit', e: '🐰', c: '#f06292' }, { id: 'monkey', e: '🐵', c: '#bcaaa4' }, { id: 'penguin', e: '🐧', c: '#4fc3f7' }, { id: 'turtle', e: '🐢', c: '#26a69a' },
];
const INSTRUMENTS = { oboe: 'Oboe' };   // por ahora siempre oboe; el dato queda guardado para añadir más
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
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = (opt.font || 20) + 'px system-ui'; g.fillText(text, x + w / 2, y + h / 2 + 7);
  profBtns.push({ x, y, w, h, fn });
}
function avatarCircle(cx, cy, r, av, ring) {
  g.fillStyle = av.c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  if (ring) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); }
  g.font = Math.round(r * 1.1) + 'px system-ui'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(av.e, cx, cy + r * 0.38);
}
function drawProfile() {
  profBtns = [];
  ensureStudent(); touchOnce();
  const av = avatarOf(student), pd = profData(student) || {}, n = achCount(), tt = titleFor(n), pr = progress();
  g.fillStyle = 'rgba(18,14,48,.86)'; g.beginPath(); g.roundRect(40, 80, 1200, 640, 20); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 40px system-ui'; g.fillText('👤 Perfil', W / 2, 54);
  pbtn(20, 18, 150, 46, '← Volver', () => toMenu());
  // columna izquierda
  avatarCircle(250, 205, 84, av, true);
  g.fillStyle = '#fff'; g.font = 'bold 36px system-ui'; g.fillText(student, 250, 335);
  g.font = '22px system-ui'; g.fillStyle = '#cfc8ff';
  g.fillText('Instrumento: ' + (INSTRUMENTS[pd.instrument || 'oboe'] || 'Oboe'), 250, 372);
  g.fillText(tt[2] + ' ' + tt[1], 250, 404);
  g.fillText('🏆 ' + n + ' / ' + ACH.length + ' logros', 250, 436);
  g.fillText('Desde: ' + (pd.created ? new Date(pd.created).toLocaleDateString('es-ES') : 'hoy'), 250, 468);
  // selector de avatar
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 22px system-ui'; g.fillText('Elige tu avatar', 480, 118);
  AVATARS.forEach((a, i) => {
    const cx = 520 + (i % 6) * 120, cy = 170 + Math.floor(i / 6) * 88;
    avatarCircle(cx, cy, 38, a, a.id === av.id); profBtns.push({ x: cx - 40, y: cy - 40, w: 80, h: 80, fn: () => setAvatar(a.id) });
  });
  // estadísticas
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 22px system-ui'; g.fillText('Estadísticas', 480, 338);
  g.font = '20px system-ui'; g.fillStyle = '#cfc8ff';
  g.fillText('Esta sesión: ' + Math.round(sessionSecs / 60) + ' min · Últimos 7 días: ' + Math.round(weekSecs() / 60) + ' min · Días seguidos: ' + dayStreak(), 480, 368);
  g.fillText('Notas acertadas: ' + S.hits + ' · Clavadas: ' + S.perfect + ' · Mejor racha: ' + S.bestStreak + ' · Niveles completados: ' + levelsDone() + '/' + LEVELS.length, 480, 398);
  // medallas de nivel
  g.fillStyle = '#fff'; g.font = 'bold 22px system-ui'; g.fillText('Medallas de nivel', 480, 444);
  LEVELS.forEach((lv, i) => {
    const cx = 510 + i * 64, cy = 490, res = pr[i], col = res && medalColors(res.stars);
    if (col) { g.fillStyle = col[1]; g.beginPath(); g.arc(cx, cy, 27, 0, 7); g.fill(); g.fillStyle = col[0]; g.beginPath(); g.arc(cx, cy, 21, 0, 7); g.fill(); g.fillStyle = '#3b2a10'; }
    else { g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, 27, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; }
    g.textAlign = 'center'; g.font = 'bold 22px system-ui'; g.fillText(i + 1, cx, cy + 8);
  });
  g.textAlign = 'left'; g.fillStyle = '#aaa'; g.font = '15px system-ui'; g.fillText('🥉 1 estrella · 🥈 2 estrellas · 🥇 3 estrellas', 480, 538);
  // logros recientes
  g.fillStyle = '#fff'; g.font = 'bold 22px system-ui'; g.fillText('Últimos logros', 480, 574);
  const got = ACH.filter(a => A[a.id]).sort((a, b) => A[b.id] - A[a.id]).slice(0, 10);
  if (!got.length) { g.fillStyle = '#aaa'; g.font = '18px system-ui'; g.fillText('Aún no hay logros: ¡a tocar!', 480, 612); }
  got.forEach((a, i) => { g.font = '40px system-ui'; g.fillText(a.icon, 480 + i * 66, 618); });
  pbtn(1010, 590, 200, 40, '🏆 Ver logros', () => { state = 'ach'; profileFrom = true; });
  // alumnos: cambiar, nuevo, borrar
  g.fillStyle = 'rgba(18,14,48,.9)'; g.fillRect(0, 676, W, 44);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '18px system-ui'; g.fillText('Alumnos:', 60, 703);
  const names = Object.keys(db().students).sort((a, b) => (db().students[b].lastPlayed || 0) - (db().students[a].lastPlayed || 0)).slice(0, 5);
  names.forEach((nm, i) => {
    const x = 150 + i * 150, a = avatarOf(nm);
    g.fillStyle = nm === student ? '#7c4dff' : '#3a2f66'; g.beginPath(); g.roundRect(x, 684, 142, 34, 10); g.fill();
    g.fillStyle = a.c; g.beginPath(); g.arc(x + 17, 701, 13, 0, 7); g.fill(); g.font = '16px system-ui'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(a.e, x + 17, 707);
    g.textAlign = 'left'; g.font = '16px system-ui'; g.fillText(nm.length > 10 ? nm.slice(0, 9) + '…' : nm, x + 36, 707);
    profBtns.push({ x, y: 684, w: 142, h: 34, fn: () => switchStudent(nm) });
  });
  pbtn(910, 684, 150, 34, '+ Nuevo alumno', () => { student = ''; whoIn.value = ''; S = null; A = null; loadedFor = null; toMenu(); whoIn.focus(); }, { font: 16 });
  const arm = profDel && profDel === student && performance.now() - profDelT < 4000;
  pbtn(1070, 684, 160, 34, arm ? '¿Seguro? Pulsa otra vez' : '🗑 Borrar perfil', () => { if (arm) deleteProfile(student); else { profDel = student; profDelT = performance.now(); } }, { font: 15, fill: arm ? '#c62828' : '#3a2f66' });
}
let profDelT = 0, touchedFor = null, profileFrom = false;
function touchOnce() { if (touchedFor !== student && profData(student)) touchedFor = student; }
function profileClick(p) {
  for (const b of profBtns) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
}

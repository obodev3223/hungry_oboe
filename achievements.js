// Logros y estadísticas por alumno. Se guardan junto al progreso (localStorage).
let S = null, A = null, loadedFor = null, sessionSecs = 0, saveT = 0, achT = 0, toasts = [];
const newStats = () => ({ hits: 0, perfect: 0, fast: 0, streak: 0, bestStreak: 0, onsets: 0, high: 0, top: 0, days: {}, f: {} });
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const tracking = () => !fromConfig && student && S;

function loadStudent() {
  const s = db().students[student];
  S = Object.assign(newStats(), s && s.stats); S.days = S.days || {}; S.f = S.f || {};
  A = Object.assign({}, s && s.ach); loadedFor = student;
}
function saveStudent() {
  if (!student || !S) return;
  const d = db(), s = d.students[student] = d.students[student] || { levels: {} };
  s.stats = S; s.ach = A; d.last = student; saveDb(d);
}
function ensureStudent() { if (loadedFor !== student || !S) loadStudent(); }

// ---- Derivados ----
function levelsDone() { const pr = progress(); return LEVELS.filter((_, i) => (pr[i] || { stars: 0 }).stars >= 1).length; }
function daysPlayed() { return Object.keys(S.days).filter(k => S.days[k] >= 30).length; }
function dayStreak() {   // días seguidos con al menos 30 s de juego, hasta hoy (o hasta ayer si hoy aún no)
  const ok = dt => (S.days[dayKey(dt)] || 0) >= 30, d = new Date(); let n = 0;
  if (!ok(d)) d.setDate(d.getDate() - 1);
  while (ok(d)) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function weekSecs() { let s = 0; const d = new Date(); for (let i = 0; i < 7; i++) { s += S.days[dayKey(d)] || 0; d.setDate(d.getDate() - 1); } return s; }

const ACH = [
  // Progreso
  { id: 'first_level', icon: '🥇', name: 'Primer paso', desc: 'Completa un nivel con 2 estrellas o más', t: () => Object.values(progress()).some(r => r.stars >= 2) },
  { id: 'three_levels', icon: '🗺️', name: 'Camino largo', desc: 'Completa 4 niveles', t: () => levelsDone() >= 4 },
  { id: 'all_levels', icon: '🏔️', name: 'Cima alcanzada', desc: 'Completa todos los niveles', t: () => levelsDone() >= LEVELS.length },
  // Precisión
  { id: 'no_miss', icon: '💎', name: 'Impecable', desc: 'Completa un nivel sin perder ninguna vida', t: () => S.f.noMiss },
  { id: 'three_stars', icon: '🌟', name: 'Estrella brillante', desc: 'Consigue 3 estrellas en 3 niveles distintos', t: () => Object.values(progress()).filter(r => r.stars >= 3).length >= 3 },
  { id: 'streak10', icon: '🔥', name: 'Racha de 15', desc: '15 notas seguidas sin fallar', t: () => S.bestStreak >= 15 },
  { id: 'streak25', icon: '☄️', name: 'Racha de 40', desc: '40 notas seguidas sin fallar', t: () => S.bestStreak >= 40 },
  // Afinación
  { id: 'perfect1', icon: '🎯', name: 'Clavada', desc: '10 notas con menos de 5 cents de desviación', t: () => S.perfect >= 10 },
  { id: 'perfect25', icon: '🔔', name: 'Afinación de cristal', desc: '100 notas clavadas (menos de 5 cents)', t: () => S.perfect >= 100 },
  { id: 'tight_level', icon: '👂', name: 'Oído fino', desc: 'Nivel completado con margen de ±20 cents', t: () => S.f.tight },
  { id: 'hits100', icon: '💯', name: 'Muchas notas', desc: 'Acierta 250 notas en total', t: () => S.hits >= 250 },
  { id: 'hits500', icon: '🎼', name: 'Mil notas', desc: 'Acierta 1000 notas en total', t: () => S.hits >= 1000 },
  // Rapidez
  { id: 'fast1', icon: '⚡', name: 'Rayo', desc: '10 notas acertadas nada más llegar a la zona', t: () => S.fast >= 10 },
  { id: 'fast15', icon: '🌩️', name: 'Relámpago', desc: '50 notas acertadas muy rápido', t: () => S.fast >= 50 },
  { id: 'accel_level', icon: '🚀', name: 'Acelerón', desc: 'Completa un nivel acelerado llegando a ×1,5', t: () => S.f.accel },
  // Ritmo
  { id: 'rhythm_first', icon: '🥁', name: 'Al compás', desc: 'Completa un nivel de ritmo', t: () => S.f.rhythm },
  { id: 'onset10', icon: '⏱️', name: 'Pulso exacto', desc: '30 entradas en el pulso justo', t: () => S.onsets >= 30 },
  { id: 'whole', icon: '🌬️', name: 'Aliento largo', desc: 'Mantén una blanca entera afinada', t: () => S.f.whole },
  { id: 'rhythm_clean', icon: '🎶', name: 'Ritmo limpio', desc: 'Nivel de ritmo sin perder ninguna vida', t: () => S.f.rhythmClean },
  // Agudos
  { id: 'high1', icon: '🕊️', name: 'Subiendo', desc: 'Acierta un Re agudo o más alto', t: () => S.f.re5 },
  { id: 'high25', icon: '🪽', name: 'Agudos', desc: '50 notas agudas (Do agudo o más)', t: () => S.high >= 50 },
  { id: 'top10', icon: '🏆', name: 'En lo más alto', desc: '25 notas de Mi agudo o más', t: () => S.top >= 25 },
  // Constancia y tiempo
  { id: 'days3', icon: '📅', name: 'Constante', desc: 'Toca en 3 días distintos', t: () => daysPlayed() >= 3 },
  { id: 'days7', icon: '🗓️', name: 'Una semana seguida', desc: '7 días seguidos tocando', t: () => dayStreak() >= 7 },
  { id: 'session10', icon: '⏳', name: 'Sesión larga', desc: '15 minutos de juego en una sesión', t: () => sessionSecs >= 900 },
  { id: 'week60', icon: '💪', name: 'Semana trabajadora', desc: '2 horas de juego en 7 días', t: () => weekSecs() >= 7200 },
];
const TITLES = [[0, 'Aprendiz', '🎵'], [4, 'Músico', '🎶'], [10, 'Solista', '🎷'], [18, 'Maestro', '🎖️'], [ACH.length, 'Gran Maestro', '👑']];
function titleFor(n) { let t = TITLES[0]; for (const x of TITLES) if (n >= x[0]) t = x; return t; }
const achCount = () => (A ? Object.keys(A).length : 0);

function checkAch() {
  if (!tracking()) return;
  for (const a of ACH) if (!A[a.id] && a.t()) {
    A[a.id] = Date.now(); toasts.push({ a, t: 0 });
    const before = titleFor(achCount() - 1)[1], now = titleFor(achCount());
    if (now[1] !== before) toasts.push({ title: now, t: 0 });
  }
  saveStudent();
}

// ---- Eventos del juego ----
function onHit(i) {   // i: { midi, cents, fast, precise, whole, rhythm }
  Msg.onHit(i);
  if (!tracking()) return;
  S.hits++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
  if (i.cents < 5) S.perfect++;
  if (i.fast) S.fast++;
  if (i.precise) S.onsets++;
  if (i.whole) S.f.whole = true;
  if (i.midi >= 72) S.high++;
  if (i.midi >= 74) S.f.re5 = true;
  if (i.midi >= 76) S.top++;
  checkAch();
}
function onMiss() { Msg.onMiss(); if (tracking()) { S.streak = 0; } }
function onLevelEnd() {
  if (!tracking()) return;
  if (misses === 0) S.f.noMiss = true;
  if (L.tol <= 20) S.f.tight = true;
  if (L.accel && accelMul >= 1.5) S.f.accel = true;
  if (L.rhythm) { S.f.rhythm = true; if (misses === 0) S.f.rhythmClean = true; }
  checkAch();
}
function trackTime(dt) {   // tiempo de juego real (solo en partida)
  if (!tracking()) return;
  sessionSecs += dt; const k = dayKey(); S.days[k] = (S.days[k] || 0) + dt;
  saveT += dt; achT += dt;
  if (achT > 3) { achT = 0; checkAch(); }
  if (saveT > 10) { saveT = 0; saveStudent(); }
}

// ---- Avisos y pantalla de logros ----
function drawToasts(dt) {
  if (!toasts.length) return;
  const q = toasts[0]; q.t += dt;
  const k = q.t < 0.4 ? q.t / 0.4 : q.t > 3.6 ? Math.max(0, (4 - q.t) / 0.4) : 1;
  const y = -90 + 150 * k;
  g.save(); g.globalAlpha = Math.min(1, k * 1.5);
  g.fillStyle = '#2b2160'; g.strokeStyle = q.title ? '#ffca28' : '#69f0ae'; g.lineWidth = 4;
  g.beginPath(); g.roundRect(W / 2 - 300, y - 40, 600, 84, 18); g.fill(); g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#fff';
  if (q.title) { g.font = '48px Nunito, system-ui, sans-serif'; g.fillText(q.title[2], W / 2 - 280, y + 18); g.font = 'bold 28px Nunito, system-ui, sans-serif'; g.fillText('¡Nuevo título: ' + q.title[1] + '!', W / 2 - 205, y + 12); }
  else { g.font = '48px Nunito, system-ui, sans-serif'; g.fillText(q.a.icon, W / 2 - 280, y + 18); g.font = 'bold 26px Nunito, system-ui, sans-serif'; g.fillText('¡Logro: ' + q.a.name + '!', W / 2 - 205, y - 6); g.font = '19px Nunito, system-ui, sans-serif'; g.fillStyle = '#cfc8ff'; g.fillText(q.a.desc, W / 2 - 205, y + 26); }
  g.restore();
  if (q.t >= 4) toasts.shift();
}
function drawAch() {
  ensureStudent(); const n = achCount(), tt = titleFor(n);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 40px Nunito, system-ui, sans-serif'; g.fillText('🏆 Logros', W / 2, 54);
  g.font = '24px Nunito, system-ui, sans-serif'; g.fillText((student || '') + ' · ' + tt[2] + ' ' + tt[1] + ' · ' + n + ' / ' + ACH.length, W / 2, 92);
  const mins = Math.round(weekSecs() / 60), ses = Math.round(sessionSecs / 60);
  g.font = '18px Nunito, system-ui, sans-serif'; g.fillStyle = '#aaa'; g.fillText('Esta sesión: ' + ses + ' min · Últimos 7 días: ' + mins + ' min · Notas acertadas: ' + S.hits + ' · Mejor racha: ' + S.bestStreak, W / 2, 118);
  achBack = { x: 20, y: 18, w: 150, h: 46 };
  g.fillStyle = '#3a2f66'; g.beginPath(); g.roundRect(20, 18, 150, 46, 12); g.fill(); g.fillStyle = '#fff'; g.font = '22px Nunito, system-ui, sans-serif'; g.fillText('← Volver', 95, 48);
  const cols = 3, cw = 400, ch = 54, x0 = (W - cols * cw - 2 * 14) / 2;
  ACH.forEach((a, i) => {
    const c = i % cols, r = Math.floor(i / cols), x = x0 + c * (cw + 14), y = 132 + r * (ch + 5), got = !!A[a.id];
    g.fillStyle = got ? '#34286e' : '#1d1740'; g.strokeStyle = got ? '#69f0ae' : '#2e2760'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(x, y, cw, ch, 12); g.fill(); g.stroke();
    g.globalAlpha = got ? 1 : 0.35; g.font = '30px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(a.icon, x + 12, y + 38);
    g.font = 'bold 18px Nunito, system-ui, sans-serif'; g.fillText(a.name, x + 60, y + 22); g.font = '14px Nunito, system-ui, sans-serif'; g.fillStyle = '#cfc8ff'; g.fillText(a.desc, x + 60, y + 42); g.globalAlpha = 1;
  });
}
let achBack = null;

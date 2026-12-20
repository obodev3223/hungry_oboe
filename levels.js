// Definición de niveles. Notas: nombre + octava (el oboe suena como se escribe).
// tol = margen de afinación en cents (más estrecho en niveles altos)
// hold = segundos que hay que mantener la nota afinada
// perNote = aciertos por nota (llena su contenedor) · speed = píxeles/segundo · spawn = segundos entre notas
// lives = vidas: cada nota no acertada quita una; al quedarse sin vidas se pierde el nivel (0 = sin límite)
const DEFAULT_LEVELS = [
  { name: 'Sol, La, Si',            notes: ['G4', 'A4', 'B4'],                 perNote: 5, tol: 35, hold: 0.4, speed: 80,  spawn: 3.4, lives: 9 },
  { name: 'Añadimos el Do',         notes: ['A4', 'B4', 'C5'],                 perNote: 5, tol: 30, hold: 0.5, speed: 90,  spawn: 3.2, lives: 9 },
  { name: 'Sol a Re agudo',         notes: ['G4', 'A4', 'B4', 'C5', 'D5'],     perNote: 4, tol: 28, hold: 0.5, speed: 100, spawn: 3.0, lives: 8 },
  { name: 'Más afinación',          notes: ['G4', 'A4', 'B4', 'C5', 'D5'],     perNote: 5, tol: 22, hold: 0.7, speed: 105, spawn: 2.8, lives: 7 },
  { name: 'Reto: Sol a Mi agudo',   notes: ['G4', 'A4', 'B4', 'C5', 'D5', 'E5'], perNote: 4, tol: 18, hold: 0.8, speed: 115, spawn: 2.6, lives: 7 },
  // Niveles de ritmo: bpm = pulsos por minuto, figs = duraciones en pulsos (1 = negra, 2 = blanca),
  // cover = fracción mínima de la duración que hay que tocar afinada, gap = pulsos de silencio entre notas.
  { name: 'Negras y blancas',       notes: ['G4', 'A4', 'B4'],             perNote: 4, tol: 30, hold: 0, speed: 0, spawn: 0, rhythm: true, bpm: 60, figs: [1, 1, 2], cover: 0.6, gap: 0, lives: 7 },
  { name: 'Ritmo con más notas',    notes: ['A4', 'B4', 'C5', 'D5'],       perNote: 4, tol: 25, hold: 0, speed: 0, spawn: 0, rhythm: true, bpm: 72, figs: [1, 1, 2], cover: 0.65, gap: 0, lives: 6 },
];

// Los niveles se pueden editar en el juego (Configurar niveles) y se guardan en el dispositivo.
const LEVELS_KEY = 'hungry_oboe_levels_v1';
function validLevels(a) {
  return Array.isArray(a) && a.length > 0 && a.every(l => l && Array.isArray(l.notes) && l.notes.length >= 1 && l.notes.length <= 6 &&
    l.notes.every(n => /^[A-G][#b]?[0-9]$/.test(n)) && +l.perNote > 0 && +l.tol > 0);
}
// Niveles guardados con el nombre antiguo (maxMisses = fallos permitidos) pasan a vidas (fallos permitidos + 1).
function migrateLevels(a) { for (const l of a) if (l.lives === undefined && l.maxMisses !== undefined) { l.lives = l.maxMisses ? l.maxMisses + 1 : 0; delete l.maxMisses; } return a; }
function loadLevels() {
  try { const a = JSON.parse(localStorage.getItem(LEVELS_KEY)); if (validLevels(a)) return migrateLevels(a); } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULT_LEVELS));
}
function saveLevels() { try { localStorage.setItem(LEVELS_KEY, JSON.stringify(LEVELS)); } catch (e) {} }
let LEVELS = loadLevels();

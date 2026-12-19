// Definición de niveles. Notas: nombre + octava (el oboe suena como se escribe).
// tol = margen de afinación en cents (más estrecho en niveles altos)
// hold = segundos que hay que mantener la nota afinada
// perNote = aciertos por nota (llena su contenedor) · speed = píxeles/segundo · spawn = segundos entre notas
const LEVELS = [
  { name: 'Sol, La, Si',            notes: ['G4', 'A4', 'B4'],                 perNote: 5, tol: 35, hold: 0.4, speed: 80,  spawn: 3.4 },
  { name: 'Añadimos el Do',         notes: ['A4', 'B4', 'C5'],                 perNote: 5, tol: 30, hold: 0.5, speed: 90,  spawn: 3.2 },
  { name: 'Sol a Re agudo',         notes: ['G4', 'A4', 'B4', 'C5', 'D5'],     perNote: 4, tol: 28, hold: 0.5, speed: 100, spawn: 3.0 },
  { name: 'Más afinación',          notes: ['G4', 'A4', 'B4', 'C5', 'D5'],     perNote: 5, tol: 22, hold: 0.7, speed: 105, spawn: 2.8 },
  { name: 'Reto: Sol a Mi agudo',   notes: ['G4', 'A4', 'B4', 'C5', 'D5', 'E5'], perNote: 4, tol: 18, hold: 0.8, speed: 115, spawn: 2.6 },
];

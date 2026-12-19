// Definición de niveles. Las notas se escriben como nombre + octava (oboe: suena como se escribe).
// tol = margen de afinación en cents; hold = segundos que hay que mantener la nota afinada;
// perNote = aciertos necesarios por nota (llena su contenedor); speed = píxeles/segundo.
const LEVELS = [
  { name: 'Nivel 1 · Sol, La, Si', notes: ['G4', 'A4', 'B4'], perNote: 5, tol: 30, hold: 0.4, speed: 90, spawn: 3.2 },
];

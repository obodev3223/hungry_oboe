// Detección de altura con el algoritmo YIN (de Cheveigné & Kawahara, 2002).
// Robusto con instrumentos de caña como el oboe, ricos en armónicos.
// Rango útil del oboe: Si♭3 (~233 Hz) a Sol6 (~1568 Hz).

function detectPitch(buf, sampleRate, opts = {}) {
  const minFreq = opts.minFreq || 200, maxFreq = opts.maxFreq || 1800;
  const threshold = opts.threshold || 0.12, minRms = opts.minRms || 0.01;

  // Umbral de volumen: ignora el ruido de fondo
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  if (Math.sqrt(sum / buf.length) < minRms) return null;

  const half = Math.floor(buf.length / 2);
  const tauMin = Math.floor(sampleRate / maxFreq);
  const tauMax = Math.min(half - 1, Math.floor(sampleRate / minFreq));
  const d = new Float32Array(tauMax + 1);

  // Función de diferencia
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < half; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
    d[tau] = s;
  }
  // Normalización acumulada
  d[0] = 1; let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; d[tau] = d[tau] * tau / run; }

  // Primer mínimo por debajo del umbral
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (d[t] < threshold) { while (t + 1 <= tauMax && d[t + 1] < d[t]) t++; tau = t; break; }
  }
  if (tau === -1) return null;

  // Refinamiento sub-muestra: búsqueda del mínimo de la diferencia con tau fraccionario
  // (la interpolación parabólica sola es poco precisa con armónicos y notas agudas)
  const diffAt = t => {
    const ti = Math.floor(t), fr = t - ti; let s = 0;
    for (let i = 0; i < half - 1; i++) {
      const x = buf[i] - (buf[i + ti] * (1 - fr) + buf[i + ti + 1] * fr); s += x * x;
    }
    return s;
  };
  let lo = Math.max(tauMin, tau - 1), hi = Math.min(tauMax - 1, tau + 1);
  for (let k = 0; k < 14; k++) {
    const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
    if (diffAt(m1) < diffAt(m2)) hi = m2; else lo = m1;
  }
  const shift = (lo + hi) / 2 - tau;
  return { freq: sampleRate / (tau + shift), confidence: 1 - d[tau] };
}

// Frecuencia -> nota MIDI más cercana y desviación en cents
function freqToNote(freq, a4 = 442) {
  const exact = 69 + 12 * Math.log2(freq / a4);
  const midi = Math.round(exact);
  return { midi, cents: (exact - midi) * 100 };
}

if (typeof module !== 'undefined') module.exports = { detectPitch, freqToNote };

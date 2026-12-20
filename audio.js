// Audio del juego: reloj musical (metrónomo / base) sincronizado con el contexto de audio.
// El mismo AudioContext se comparte con el micrófono.
let actx = null, clockT0 = 0, clockBpm = 60, clockTimer = null, clockBeat = 0;
let mixMode = (function () { try { return localStorage.getItem('hungry_oboe_mix') || 'metro'; } catch (e) { return 'metro'; } })();
const MIX_NAMES = { metro: 'Metrónomo', base: 'Base musical', off: 'Sin sonido' };
function cycleMix() { mixMode = mixMode === 'metro' ? 'base' : mixMode === 'base' ? 'off' : 'metro'; try { localStorage.setItem('hungry_oboe_mix', mixMode); } catch (e) {} }

function ensureAudio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function env(osc, time, dur, vol) {
  const gn = actx.createGain(); gn.gain.setValueAtTime(0.0001, time);
  gn.gain.exponentialRampToValueAtTime(vol, time + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(gn).connect(actx.destination); osc.start(time); osc.stop(time + dur + 0.02);
}
function click(time, accent) { const o = actx.createOscillator(); o.type = 'square'; o.frequency.value = accent ? 1500 : 1000; env(o, time, 0.05, accent ? 0.25 : 0.15); }
function bassNote(time, freq, dur) { const o = actx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq; env(o, time, dur, 0.35); }
function hat(time) {
  const len = 0.04, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = actx.createBufferSource(), gn = actx.createGain(), f = actx.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = 6000; gn.gain.value = 0.12; s.buffer = buf; s.connect(f).connect(gn).connect(actx.destination); s.start(time);
}
// Base musical en compás de 4, pensada para que NO la confunda el detector de altura (que solo mira 200-1800 Hz):
// bajo grave (por debajo de 200 Hz) sobre Do - Lam - Fa - Sol, más percusión sin altura (bombo, caja y charles).
// El bombo y la caja hacen que se oiga bien incluso en altavoces de portátil, donde los graves puros casi no suenan.
const BASE_ROOTS = [130.8, 110, 87.3, 98];
function tone(time, freq, dur, vol, type) { const o = actx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq; env(o, time, dur, vol); }
function kick(time) {
  const o = actx.createOscillator(), gn = actx.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(170, time); o.frequency.exponentialRampToValueAtTime(50, time + 0.12);
  gn.gain.setValueAtTime(0.55, time); gn.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
  o.connect(gn).connect(actx.destination); o.start(time); o.stop(time + 0.25);
}
function snare(time) {
  const len = 0.14, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  const s = actx.createBufferSource(), gn = actx.createGain(), f = actx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.6; gn.gain.value = 0.3; s.buffer = buf; s.connect(f).connect(gn).connect(actx.destination); s.start(time);
}
let clockLead = 4;   // pulsos de cuenta atrás con clics (0 en los niveles de lectura, donde solo suena la base)
function playBeat(i, time) {
  if (mixMode === 'off') return;
  const beat = i % 4, spb = 60 / clockBpm;
  if (i < clockLead || mixMode === 'metro') { if (mixMode === 'metro' || clockLead) click(time, beat === 0); return; }   // cuenta atrás siempre con clics
  const bar = Math.floor((i - clockLead) / 4) % 4;
  if (beat === 0 || beat === 2) { kick(time); tone(time, BASE_ROOTS[bar] * (beat === 2 ? 0.75 : 1), spb * 1.5, 0.32, 'triangle'); }
  else snare(time);
  hat(time + spb / 2); if (beat === 1 || beat === 3) hat(time);
}
function startClock(bpm, plain) {
  ensureAudio(); stopClock(); clockLead = plain ? 0 : 4; clockBpm = bpm; clockT0 = actx.currentTime + 0.3; clockBeat = 0;
  clockTimer = setInterval(() => {
    while (clockT0 + clockBeat * 60 / clockBpm < actx.currentTime + 0.15) { playBeat(clockBeat, clockT0 + clockBeat * 60 / clockBpm); clockBeat++; }
  }, 25);
}
function stopClock() { if (clockTimer) clearInterval(clockTimer); clockTimer = null; }
// Posición actual en pulsos (0 = primer pulso de la cuenta atrás)
function beatNow() { return (actx.currentTime - clockT0) * clockBpm / 60; }

// Prueba de sonido: se oye una muestra del modo elegido (útil para comprobar el volumen del dispositivo)
function previewMix() {
  ensureAudio(); if (mixMode === 'off') return;
  const t = actx.currentTime + 0.05, spb = 0.5;
  if (mixMode === 'metro') { for (let i = 0; i < 4; i++) click(t + i * spb, i === 0); }
  else { for (let i = 0; i < 4; i++) { const tt = t + i * spb; if (i % 2 === 0) { kick(tt); tone(tt, 130.8 * (i ? 0.75 : 1), 0.7, 0.45, 'triangle'); } else snare(tt); hat(tt + spb / 2); } }
}

// Cambia el tempo sin saltos: se mantiene la posición actual en pulsos
function setClockBpm(bpm) {
  const b = beatNow(); clockBpm = bpm; clockT0 = actx.currentTime - b * 60 / bpm;
}

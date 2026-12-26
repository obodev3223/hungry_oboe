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
// Varias bases. Todas cumplen lo mismo: bajo por debajo de 190 Hz y percusión de ruido, nada que el detector tome por nota.
const BASE_STYLES = [['pop', 'Pop'], ['rock', 'Rock'], ['latino', 'Latino'], ['vals', 'Vals'], ['marcha', 'Marcha'], ['suave', 'Nana suave']];
let baseStyle = 'pop';
function baseFor(lv, idx) { return lv && lv.base && lv.base !== 'auto' ? lv.base : BASE_STYLES[(idx || 0) % BASE_STYLES.length][0]; }
function shaker(time, vol) { hat(time); }
function rim(time) { const s = actx.createBufferSource(), len = 0.03, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const f = actx.createBiquadFilter(), gn = actx.createGain(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 3; gn.gain.value = 0.5; s.buffer = buf; s.connect(f).connect(gn).connect(actx.destination); s.start(time); }
const bass = (time, f, dur, vol) => tone(time, f, dur, vol || 0.32, 'triangle');
// n = pulso dentro de la base (desde 0), time = instante del pulso, spb = segundos por pulso
function playBase(style, n, time, spb, i) {
  const R = BASE_ROOTS, hr = i === undefined ? null : Harm.root(i);   // hr: fundamental del acorde de este compás (si la armonía está activa)
  if (style === 'vals') {   // compás de 3: «um-pa-pa»
    const beat = n % 3, bar = Math.floor(n / 3) % 4;
    if (beat === 0) { kick(time); bass(time, hr || R[bar], spb * 1.2); } else { rim(time); hat(time + spb / 2); }
    return;
  }
  const beat = n % 4, bar = Math.floor(n / 4) % 4, r = hr || R[bar];
  if (style === 'rock') {
    if (beat === 0 || beat === 2) kick(time); if (beat === 2) kick(time + spb / 2);
    if (beat === 1 || beat === 3) snare(time);
    for (const h of [0, 0.5]) { hat(time + h * spb); bass(time + h * spb, r * 0.5, spb * 0.45, 0.38); }
  } else if (style === 'latino') {
    if (beat === 0 || beat === 2) kick(time);
    if (beat === 0) { bass(time, r, spb * 0.9); bass(time + 1.5 * spb, r * 0.75, spb * 0.9); }
    if (beat === 2) bass(time + 0.5 * spb, r, spb * 0.9);
    const clave = [[0, 0.75], [1.5], [0.5], [0]];   // posiciones de la clave dentro de cada pulso
    for (const c of clave[beat]) rim(time + c * spb);
    for (const s of [0, 0.25, 0.5, 0.75]) shaker(time + s * spb);
  } else if (style === 'marcha') {
    kick(time); bass(time, beat % 2 ? r * 0.75 : r, spb * 0.8, 0.34);
    if (beat === 3) { snare(time); snare(time + spb / 3); snare(time + 2 * spb / 3); } else if (beat === 1) snare(time);
  } else if (style === 'suave') {
    if (beat === 0) { bass(time, r, spb * 3.6, 0.28); kick(time); }
    shaker(time + spb / 2);
  } else {   // pop
    if (beat === 0 || beat === 2) { kick(time); bass(time, r * (beat === 2 ? 0.75 : 1), spb * 1.5); }
    else snare(time);
    hat(time + spb / 2); if (beat === 1 || beat === 3) hat(time);
  }
}
function playBeat(i, time) {
  if (mixMode === 'off') return;
  const beat = i % 4, spb = 60 / clockBpm;
  if (i < clockLead || mixMode === 'metro') { if (mixMode === 'metro' || clockLead) click(time, beat === 0); return; }   // cuenta atrás siempre con clics
  playBase(baseStyle, i - clockLead, time, spb, i);
  if (i % 4 === 0) Harm.pad(time, spb * 4, i);
}
function startClock(bpm, plain) {
  ensureAudio(); stopClock(); clockLead = plain ? 0 : 4; clockBpm = bpm; clockT0 = actx.currentTime + 0.3; clockBeat = 0;
  clockTimer = setInterval(() => {
    while (clockT0 + clockBeat * 60 / clockBpm < actx.currentTime + 0.15) { playBeat(clockBeat, clockT0 + clockBeat * 60 / clockBpm); clockBeat++; }
  }, 25);
}
function stopClock() { if (clockTimer) clearInterval(clockTimer); clockTimer = null; }
// Posición actual en pulsos (0 = primer pulso de la cuenta atrás)
// Se resta la latencia de salida (lo que se ve va con lo que se OYE) más un ajuste fino del usuario (ms, opciones)
let syncMs = (function () { try { return +localStorage.getItem('hungry_oboe_sync_ms') || 0; } catch (e) { return 0; } })();
function setSyncMs(v) { syncMs = Math.max(-300, Math.min(300, v)); try { localStorage.setItem('hungry_oboe_sync_ms', String(syncMs)); } catch (e) {} }
function outLatency() { return (actx.outputLatency || actx.baseLatency || 0) + syncMs / 1000; }
function beatNow() { return (actx.currentTime - outLatency() - clockT0) * clockBpm / 60; }

// Prueba de sonido: se oye una muestra del modo elegido (útil para comprobar el volumen del dispositivo)
function previewMix() {
  ensureAudio(); if (mixMode === 'off') return;
  const t = actx.currentTime + 0.05, spb = 0.5;
  if (mixMode === 'metro') { for (let i = 0; i < 4; i++) click(t + i * spb, i === 0); }
  else { Harm.reset(); for (let i = 0; i < 4; i++) playBase(baseStyle, i, t + i * spb, spb, i); Harm.pad(t, spb * 4, 0); }
}

// Cambia el tempo sin saltos: se mantiene la posición actual en pulsos
function setClockBpm(bpm) {
  const b = (actx.currentTime - clockT0) * clockBpm / 60; clockBpm = bpm; clockT0 = actx.currentTime - b * 60 / bpm;
}

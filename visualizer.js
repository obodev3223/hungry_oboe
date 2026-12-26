// Visualizador de sonido: onda en vivo, nota detectada, desviación en cents respecto a A4 y nivel de volumen.
// Reutiliza el micrófono (analyser) y la detección de altura del juego (currentPitch, A4).
const NOTE_NAMES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const Viz = (function () {
  let vbuf = null, rms = 0, shown = null, shownT = 0, needle = 0, now = 0;
  const HOLD = 0.35;   // segundos que se mantiene la última nota tras dejar de sonar
  function sample(dt) {
    now += dt; rms = 0;
    if (!micOn) return;
    if (!vbuf) vbuf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(vbuf);
    let s = 0; for (let i = 0; i < vbuf.length; i++) s += vbuf[i] * vbuf[i];
    rms = Math.sqrt(s / vbuf.length);
    const p = currentPitch();
    if (p) { shown = { midi: p.midi, cents: p.cents, hz: A4 * Math.pow(2, (p.midi - 69 + p.cents / 100) / 12) }; shownT = now; }
    else if (shown && now - shownT > HOLD) shown = null;
    const target = shown ? Math.max(-50, Math.min(50, shown.cents)) : 0;
    needle += (target - needle) * Math.min(1, dt * 12);
  }
  const noteName = m => NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1);
  function wave(x, y, w, h) {
    g.fillStyle = 'rgba(8,14,30,.7)'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    if (!micOn || !vbuf) return;
    // sincroniza en un cruce por cero ascendente para que la onda no tiemble
    let st = 0; const lim = vbuf.length - 1024;
    for (let i = 1; i < lim; i++) if (vbuf[i - 1] < 0 && vbuf[i] >= 0) { st = i; break; }
    let pk = 0.02; for (let i = 0; i < 1024; i++) pk = Math.max(pk, Math.abs(vbuf[st + i]));
    const k = (h / 2 - 6) / pk;
    g.strokeStyle = rms < 0.01 ? '#78909c' : '#69f0ae'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 1024; i++) { const px = x + 6 + i * (w - 12) / 1023, py = y + h / 2 - vbuf[st + i] * k; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
  }
  function meter(x, y, w, h, tol) {   // barra de afinación −50…+50 cents
    g.fillStyle = 'rgba(8,14,30,.7)'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
    const cx = x + w / 2, u = w / 100;
    g.fillStyle = 'rgba(105,240,174,.35)'; g.fillRect(cx - tol * u, y + 3, 2 * tol * u, h - 6);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx, y + h); g.stroke();
    if (!shown) return;
    const c = Math.abs(shown.cents), col = c <= tol ? '#69f0ae' : c <= tol * 2 ? '#ffca28' : '#ff5252';
    g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 10; g.beginPath(); g.arc(cx + needle * u, y + h / 2, h / 2 - 2, 0, 7); g.fill(); g.shadowBlur = 0;
  }
  function status() { return !micOn ? (micTried ? 'Micrófono no disponible' : 'Toca la pantalla para activar el micrófono') : rms < 0.01 ? 'Muy bajo: no se oye nada' : ''; }
  // Tira compacta durante el juego
  function strip(x, y, w, h, tol) {
    wave(x, y, w * 0.4, h);
    const mx = x + w * 0.42, mw = w * 0.58;
    g.fillStyle = 'rgba(8,14,30,.7)'; g.beginPath(); g.roundRect(mx, y, mw, h, 12); g.fill();
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = 'bold 34px Nunito, system-ui, sans-serif';
    g.fillText(shown ? noteName(shown.midi) : '—', mx + 16, y + 38);
    if (shown) { g.font = '16px Nunito, system-ui, sans-serif'; g.fillStyle = '#cfd8dc'; g.fillText(Math.round(shown.hz) + ' Hz', mx + 16, y + h - 7); }
    meter(mx + 150, y + 12, mw - 300, 26, tol);
    g.textAlign = 'center'; g.font = '20px Nunito, system-ui, sans-serif'; g.fillStyle = '#e0e0e0';
    const s = status();
    g.fillText(s || (shown ? (shown.cents > 0 ? '+' : '') + Math.round(shown.cents) + ' cents' + (Math.abs(shown.cents) <= tol ? ' ✓' : shown.cents > 0 ? ' · alto ↓' : ' · bajo ↑') : 'Escuchando…'), mx + mw / 2, y + h - 12);
    g.textAlign = 'right'; g.fillStyle = '#9fb0b8'; g.font = '16px Nunito, system-ui, sans-serif'; g.fillText('La = ' + A4 + ' Hz', mx + mw - 14, y + 24);
  }
  // Pantalla completa para depurar
  function full(tol) {
    g.fillStyle = '#fff'; g.font = 'bold 40px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🎙 Visor de sonido', W / 2, 52);
    wave(60, 90, W - 120, 220);
    g.font = 'bold 150px Nunito, system-ui, sans-serif'; g.fillStyle = shown ? '#fff' : '#78909c'; g.fillText(shown ? noteName(shown.midi) : '—', W / 2, 470);
    g.font = '34px Nunito, system-ui, sans-serif'; g.fillStyle = '#cfd8dc';
    g.fillText(shown ? Math.round(shown.hz * 10) / 10 + ' Hz · ' + (shown.cents > 0 ? '+' : '') + Math.round(shown.cents) + ' cents respecto a La = ' + A4 + ' Hz' : (status() || 'Escuchando…'), W / 2, 525);
    meter(240, 560, W - 480, 44, tol);
    g.font = '20px Nunito, system-ui, sans-serif'; g.fillStyle = '#9fb0b8'; g.textAlign = 'center';
    g.fillText('−50', 240, 636); g.fillText('0', W / 2, 636); g.fillText('+50', W - 240, 636);
    // volumen
    g.textAlign = 'left'; g.fillText('Volumen', 60, 690);
    g.fillStyle = 'rgba(8,14,30,.7)'; g.fillRect(150, 674, 400, 20);
    const v = Math.min(1, Math.sqrt(rms) * 2.2); g.fillStyle = rms < 0.01 ? '#78909c' : v > 0.95 ? '#ff5252' : '#69f0ae'; g.fillRect(150, 674, 400 * v, 20);
  }
  return { sample, strip, full, current: () => shown, level: () => rms, buf: () => vbuf };
})();

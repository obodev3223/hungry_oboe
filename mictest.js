// Pantalla «Probar micrófono»: lista de comprobaciones (conexión segura, permiso, dispositivo, audio, señal),
// medidor en vivo y ayuda paso a paso según el error. Usa startMic()/micErr de game.js y el visor (Viz).
const MicTest = (function () {
  let perm = 'unknown', devs = [], devIdx = -1, peak = 0, peakT = 0, quietT = 0, clip = 0, busy = false, btns = [], listed = false;
  const BACK = { x: 24, y: 22, w: 150, h: 54 };
  const ua = navigator.userAgent || '';
  const IOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document);
  const ANDROID = /Android/.test(ua), FIREFOX = /Firefox/.test(ua), EDGE = /Edg\//.test(ua), WIN = /Windows/.test(ua);

  function readPerm() {
    try {
      if (!(navigator.permissions && navigator.permissions.query)) return;
      navigator.permissions.query({ name: 'microphone' }).then(r => { perm = r.state; r.onchange = () => { perm = r.state; }; }, () => {});
    } catch (e) {}
  }
  function listDevs() {
    try {
      if (!(navigator.mediaDevices && navigator.mediaDevices.enumerateDevices)) return;
      navigator.mediaDevices.enumerateDevices().then(l => {
        devs = l.filter(d => d.kind === 'audioinput');
        const cur = micStream && micStream.getAudioTracks()[0], id = cur && cur.getSettings ? cur.getSettings().deviceId : '';
        devIdx = Math.max(-1, devs.findIndex(d => d.deviceId === id));
      }, () => {});
    } catch (e) {}
  }
  async function activate(deviceId) {
    if (busy) return; busy = true; peak = 0; quietT = 0; clip = 0;
    try { await startMic(deviceId); } finally { busy = false; }
    readPerm(); listDevs();
  }
  function open() { state = 'mic'; peak = 0; quietT = 0; clip = 0; readPerm(); listDevs(); if (!micOn && !micTried) activate(); }
  function track() { return micStream && micStream.getAudioTracks()[0]; }

  // Pasos de ayuda según el problema (lo más probable primero)
  function help() {
    const e = micErr && micErr.name, L = [];
    if (!window.isSecureContext || e === 'Insecure') return ['El navegador solo da el micrófono en páginas seguras.', 'Abre el juego con una dirección que empiece por https:// (o con localhost).'];
    if (e === 'NoAPI') return ['Este navegador no permite usar el micrófono.', 'Prueba con Chrome, Edge o Safari actualizados (no dentro de otra app).'];
    if (e === 'NotAllowedError' || e === 'SecurityError' || perm === 'denied') {
      L.push('El permiso del micrófono está bloqueado para esta página.');
      if (IOS) L.push('1) Toca «aA» en la barra de Safari › Ajustes del sitio web › Micrófono › Permitir.', '2) O en Ajustes › Safari › Micrófono › Preguntar/Permitir.', '3) Vuelve aquí y pulsa «Reintentar».');
      else if (ANDROID) L.push('1) Toca el candado 🔒 junto a la dirección › Permisos › Micrófono › Permitir.', '2) Si sigue igual: Ajustes de Android › Apps › navegador › Permisos › Micrófono.', '3) Pulsa «Reintentar».');
      else if (FIREFOX) L.push('1) Pulsa el icono del micrófono tachado a la izquierda de la dirección y quita el bloqueo.', '2) Recarga la página (F5) y pulsa «Permitir» cuando pregunte.');
      else {
        L.push('1) Pulsa el candado 🔒 junto a la dirección › Micrófono › Permitir (o «Restablecer permiso»).', '2) Recarga la página (F5) y acepta cuando pregunte.');
        if (WIN) L.push('3) Si ya estaba permitido: Windows › Configuración › Privacidad y seguridad › Micrófono › activa «Permitir que las apps de escritorio accedan» y el navegador' + (EDGE ? ' Edge.' : '.'));
      }
      return L;
    }
    if (e === 'NotFoundError' || e === 'DevicesNotFoundError') return ['No se encuentra ningún micrófono.', 'Conecta uno (o los auriculares con micro) y pulsa «Reintentar».', 'Si está conectado, mira que no esté desactivado en la configuración de sonido del sistema.'];
    if (e === 'NotReadableError' || e === 'TrackStartError' || e === 'AbortError') return ['El micrófono existe pero no se puede abrir.', 'Suele ser que otra app lo está usando (Zoom, Teams, Meet, otra pestaña). Ciérrala y pulsa «Reintentar».', 'También puede ayudar desconectar y volver a conectar el micrófono.'];
    if (e === 'OverconstrainedError') return ['El micrófono elegido ya no está disponible.', 'Pulsa «Reintentar» para usar el predeterminado del sistema.'];
    if (e === 'Ended') return ['El micrófono se ha desconectado o lo ha cortado el sistema.', 'Revisa el cable o el Bluetooth y pulsa «Reintentar».'];
    if (e) return ['Error inesperado: ' + e + (micErr.msg ? ' (' + micErr.msg + ')' : ''), 'Pulsa «Reintentar». Si se repite, recarga la página.'];
    if (!micOn) return ['Aún no has activado el micrófono.', 'Pulsa «Activar micrófono» y acepta el aviso del navegador (Permitir).'];
    return [];
  }
  // Comprobaciones: ok = true (✅), false (❌) o null (pendiente/desconocido)
  function checks() {
    const tr = track(), lvl = Viz.level(), c = [];
    c.push([window.isSecureContext !== false, 'Página segura (https)', window.isSecureContext === false ? 'Sin https el navegador bloquea el micro' : 'Correcto']);
    const api = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    c.push([api, 'Navegador compatible', api ? 'Correcto' : 'No permite usar el micrófono']);
    c.push([perm === 'granted' ? true : perm === 'denied' ? false : micOn ? true : null, 'Permiso del micrófono', perm === 'granted' || micOn ? 'Concedido' : perm === 'denied' ? 'Bloqueado' : perm === 'prompt' ? 'Falta aceptar el aviso' : 'Sin comprobar']);
    const live = micOn && tr && tr.readyState === 'live';
    c.push([live ? true : micTried && !busy ? false : null, 'Micrófono conectado', live ? (tr.label || 'Micrófono') : busy ? 'Esperando…' : micTried ? 'No se pudo abrir' : 'Sin activar']);
    const run = audioCtx && audioCtx.state === 'running';
    c.push([live ? (run ? true : false) : null, 'Audio del navegador', live ? (run ? 'Funcionando' : 'En pausa: toca la pantalla') : '—']);
    let sig = null, sd = '—';
    if (live) {
      if (tr.muted) { sig = false; sd = 'Silenciado por el sistema o el hardware'; }
      else if (peak > 0.02) { sig = true; sd = 'Se oye bien'; }
      else if (peak > 0.004) { sig = null; sd = 'Muy flojo: acércate o sube la ganancia'; }
      else if (quietT > 3) { sig = false; sd = 'No llega sonido (¿otro dispositivo? ¿silenciado?)'; }
      else sd = 'Sopla o toca una nota…';
    }
    c.push([sig, 'Señal de sonido', sd]);
    return c;
  }

  function update(dt) {
    const lvl = Viz.level(), b = Viz.buf();
    if (!micOn) { peak = 0; return; }
    if (lvl > peak) { peak = lvl; peakT = 0; } else { peakT += dt; if (peakT > 2) peak = Math.max(lvl, peak * Math.pow(0.2, dt)); }
    if (lvl < 0.004) quietT += dt; else quietT = 0;
    let m = 0; if (b) for (let i = 0; i < b.length; i += 4) m = Math.max(m, Math.abs(b[i]));
    clip = m >= 0.99 ? 1.2 : Math.max(0, clip - dt);
  }
  function level() {
    if (!micOn) return ['Micrófono no activo', '#78909c'];
    if (clip > 0) return ['Satura: aléjate o baja el volumen del micro', '#ff5252'];
    if (peak < 0.004) return ['Sin señal', '#78909c'];
    if (peak < 0.02) return ['Muy bajo', '#ffca28'];
    if (peak < 0.5) return ['Nivel correcto ✓', '#69f0ae'];
    return ['Fuerte pero correcto', '#69f0ae'];
  }

  function button(x, y, w, h, label, fn, o) {
    o = o || {}; glass(x, y, w, h, h / 2, { tint: o.on ? 'rgba(47,111,112,.92)' : o.tint, stroke: o.on ? 'rgba(212,179,94,.8)' : undefined });
    txt(label, x + w / 2, y + h / 2 + (o.size || 21) * 0.35, o.size || 21, 700); btns.push({ x, y, w, h, fn });
  }
  function wrap(s, x, y, w, size, lh, color) {
    g.font = '600 ' + size + 'px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = color || '#f4efe0';
    let line = '';
    for (const word of s.split(' ')) { const tt = line ? line + ' ' + word : word; if (g.measureText(tt).width > w && line) { g.fillText(line, x, y); y += lh; line = word; } else line = tt; }
    g.fillText(line, x, y); return y + lh;
  }

  function draw(dt) {
    update(dt); btns = [];
    glass(40, 92, 600, 470, 30, { tint: 'rgba(10,22,34,.7)' });
    glass(660, 92, 580, 470, 30, { tint: 'rgba(10,22,34,.7)' });
    txt('🎤 Probar micrófono', 640, 70, 42, 800);
    button(BACK.x, BACK.y, BACK.w, BACK.h, '← Volver', () => { state = 'options'; }, { size: 22 });
    // comprobaciones
    const cs = checks(); let y = 140;
    for (const [ok, name, detail] of cs) {
      g.font = '26px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = ok === true ? '#69f0ae' : ok === false ? '#ff6b6b' : '#8a96a0';
      g.fillText(ok === true ? '✔' : ok === false ? '✘' : '•', 66, y + 8);
      g.font = '700 21px Nunito, system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(name, 104, y);
      g.font = '600 16px Nunito, system-ui, sans-serif'; g.fillStyle = ok === false ? '#ffb4b4' : '#c9d4da'; g.fillText(detail.length > 52 ? detail.slice(0, 51) + '…' : detail, 104, y + 22);
      y += 52;
    }
    // ayuda
    const H_ = help(), bad = cs.some(c => c[0] === false) || !!micErr || !micOn;
    let hy = y + 22;
    if (!bad && H_.length === 0) { txt('¡Todo bien! Toca una nota con tu instrumento.', 340, hy + 8, 22, 800, '#69f0ae'); }
    else { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(66, y - 12, 548, 1); for (const l of H_) hy = wrap(l, 66, hy, 548, 17, 21, '#ffe9a8') + 4; }
    // medidor en vivo
    const wx = 690, ww = 520;
    g.save(); g.translate(0, 0);
    g.fillStyle = 'rgba(8,14,30,.7)'; g.beginPath(); g.roundRect(wx, 116, ww, 150, 14); g.fill();
    drawWave(wx, 116, ww, 150);
    const [lt, lc] = level();
    g.restore();
    txt('Volumen', wx, 304, 20, 700, '#fff', 'left');
    g.fillStyle = 'rgba(8,14,30,.7)'; g.beginPath(); g.roundRect(wx + 100, 286, ww - 100, 26, 13); g.fill();
    const v = Math.min(1, Math.sqrt(Viz.level()) * 2.2), pv = Math.min(1, Math.sqrt(peak) * 2.2);
    g.fillStyle = lc; g.beginPath(); g.roundRect(wx + 100, 286, Math.max(0, (ww - 100) * v), 26, 13); g.fill();
    g.fillStyle = '#fff'; g.fillRect(wx + 100 + (ww - 100) * pv - 2, 284, 3, 30);
    txt(lt, wx + ww / 2, 346, 24, 800, lc);
    const s = Viz.current();
    txt(s ? NOTE_NAMES[s.midi % 12] + (Math.floor(s.midi / 12) - 1) : '—', wx + ww / 2, 450, 100, 800, s ? '#fff' : '#78909c');
    txt(s ? Math.round(s.hz * 10) / 10 + ' Hz · ' + (s.cents > 0 ? '+' : '') + Math.round(s.cents) + ' cents' : (micOn ? 'Toca una nota con tu instrumento' : ''), wx + ww / 2, 500, 22, 600, '#d8cfb8');
    txt('(La = ' + A4 + ' Hz)', wx + ww / 2, 536, 16, 600, 'rgba(255,255,255,.7)');
    // botones
    button(40, 590, 330, 62, busy ? 'Conectando…' : micOn ? '🔄 Reintentar' : '🎤 Activar micrófono', () => activate(), { on: !micOn, size: 22 });
    const many = devs.length > 1, cur = devs[devIdx];
    const label = devs.length ? (cur && cur.label ? cur.label : micOn ? 'Micrófono actual' : 'Micrófono predeterminado') : 'Sin lista de micrófonos';
    button(390, 590, 600, 62, '🎚 ' + (label.length > 38 ? label.slice(0, 37) + '…' : label) + (many ? '   ▶ cambiar' : ''), () => { if (many) { devIdx = (devIdx + 1) % devs.length; activate(devs[devIdx].deviceId); } }, { size: 19, tint: many ? undefined : 'rgba(12,26,40,.4)' });
    button(1010, 590, 230, 62, '↻ Actualizar', () => { readPerm(); listDevs(); peak = 0; quietT = 0; }, { size: 20 });
    txt(devs.length ? devs.length + (devs.length === 1 ? ' micrófono detectado' : ' micrófonos detectados') + (many ? ' · toca el selector para probar otro' : '') : '', 640, 690, 16, 600, 'rgba(255,255,255,.75)');
  }
  function drawWave(x, y, w, h) {
    const b = Viz.buf();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    if (!micOn || !b) return;
    let st = 0; const lim = b.length - 1024;
    for (let i = 1; i < lim; i++) if (b[i - 1] < 0 && b[i] >= 0) { st = i; break; }
    let pk = 0.02; for (let i = 0; i < 1024; i++) pk = Math.max(pk, Math.abs(b[st + i]));
    const k = (h / 2 - 6) / pk;
    g.strokeStyle = Viz.level() < 0.004 ? '#78909c' : '#69f0ae'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 1024; i++) { const px = x + 6 + i * (w - 12) / 1023, py = y + h / 2 - b[st + i] * k; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
  }
  function click(p) {
    for (const b of btns) if (hit(b, p)) { SFX.tick(); b.fn(); return; }
  }
  return { open, draw, click };
})();

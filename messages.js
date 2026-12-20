// Pato guía: un único pato cómico en la esquina inferior izquierda que «habla» en una viñeta de cómic.
// Todos los mensajes (ánimo, fallos, vidas, rachas, afinación perfecta) y la nota que suena salen en la viñeta.
// Solo dibujo: no toca el pentagrama, los patos que vuelan ni los estanques.
const Msg = (function () {
  let cur = null, streak = 0, hits = 0, mood = 'idle', moodT = 0, bubbleK = 0, lastNote = null;
  const MOTIV = ['¡Sigue así!', '¡Qué bien suena!', '¡Muy bien!', '¡Genial!', '¡Eso es!', '¡Qué bonito!'];
  const COMBO = {
    3: ['¡Racha de 3!', '#00acc1'], 5: ['🔥 ¡5 seguidas!', '#fb8c00'], 8: ['🔥 ¡8 seguidas!', '#f4511e'], 10: ['🔥🔥 ¡10 seguidas! ¡Imparable!', '#e53935'],
    15: ['⚡ ¡15 seguidas!', '#f9a825'], 20: ['👑 ¡20 seguidas!', '#aa00ff'], 30: ['👑 ¡30 seguidas!', '#aa00ff'], 40: ['👑 ¡40 seguidas!', '#aa00ff'], 50: ['🏆 ¡50 seguidas!', '#ff8f00']
  };
  function say(text, color, prio, dur, md) {
    if (cur && cur.t < cur.dur * 0.6 && cur.prio > prio) return;   // no pisa un mensaje más importante que aún se está viendo
    cur = { text, color, prio, t: 0, dur: dur || 2.0 }; mood = md || 'happy'; moodT = 0;
  }
  // ---- Dibujo del pato guía (solo asoma la cabeza, vista de tres cuartos mirando a la derecha) ----
  function guide(x, y, s, md, tt) {
    const cheer = md === 'cheer', sur = md === 'surprised', oops = md === 'oops', hap = md === 'happy' || cheer;
    const hop = cheer ? -Math.abs(Math.sin(tt * 9)) * 12 : sur ? -Math.max(0, 1 - moodT * 5) * 14 : Math.sin(tt * 2.2) * 2;
    const tilt = cheer ? Math.sin(tt * 9) * 0.06 : oops ? 0.08 : sur ? -0.1 : Math.sin(tt * 1.3) * 0.03;
    g.save(); g.translate(x, y + hop); g.scale(s, s); g.rotate(-0.1 + tilt); g.lineJoin = 'round'; g.lineCap = 'round';
    // cuello (casi todo fuera de pantalla)
    g.fillStyle = '#f9c63a'; g.beginPath(); g.ellipse(-14, 78, 58, 50, 0, 0, 7); g.fill();
    // cabeza
    g.shadowColor = 'rgba(0,30,60,.3)'; g.shadowBlur = 16; g.shadowOffsetY = 6;
    const hg = g.createRadialGradient(-18, -24, 6, 0, 0, 64); hg.addColorStop(0, '#fff5c2'); hg.addColorStop(0.45, '#ffd54f'); hg.addColorStop(1, '#f6b40f');
    g.fillStyle = hg; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(190,120,0,.55)'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-24, -34, 16, 8, -0.6, 0, 7); g.fill();          // brillo
    // mechón rizado
    g.strokeStyle = '#f6b40f'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(-6, -58); g.bezierCurveTo(-12, -82, 14, -88, 10, -70); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(4, -59); g.bezierCurveTo(8, -78, 28, -76, 22, -64); g.stroke();
    // mejillas
    g.fillStyle = hap ? 'rgba(255,120,90,.55)' : 'rgba(255,140,100,.3)'; g.beginPath(); g.ellipse(-20, 20, 12, 7, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(34, 26, 8, 5, 0, 0, 7); g.fill();
    // ojos
    const blink = (tt % 3.8) < 0.13 && !hap && !sur;
    for (const [ex, ey, sc] of [[-12, -14, 1], [26, -12, 0.85]]) {
      if (hap && !cheer) { g.strokeStyle = '#4e342e'; g.lineWidth = 4.5; g.beginPath(); g.arc(ex, ey + 4, 9 * sc, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); continue; }
      if (blink) { g.strokeStyle = '#4e342e'; g.lineWidth = 4; g.beginPath(); g.moveTo(ex - 9 * sc, ey + 2); g.quadraticCurveTo(ex, ey + 6, ex + 9 * sc, ey + 2); g.stroke(); continue; }
      const rx = (sur ? 14 : 12) * sc, ry = (sur ? 17 : 15) * sc;
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, 7); g.fill(); g.strokeStyle = '#6d4c41'; g.lineWidth = 2; g.stroke();
      const px = ex + (sur ? 1 : 4) * sc, py = ey + (oops ? 5 : cheer ? -1 : 2) * sc, pr = (sur ? 5 : 8) * sc;
      g.fillStyle = '#3e2723'; g.beginPath(); g.ellipse(px, py, pr, pr * 1.15, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 2.5 * sc, py - 3.5 * sc, 2.8 * sc, 0, 7); g.fill(); g.beginPath(); g.arc(px - 2 * sc, py + 3 * sc, 1.3 * sc, 0, 7); g.fill();
    }
    // cejas
    g.strokeStyle = '#a8740a'; g.lineWidth = 4;
    const by = sur ? -38 : -33;
    if (oops) { g.beginPath(); g.moveTo(-22, by + 2); g.quadraticCurveTo(-12, by - 4, -2, by - 8); g.stroke(); g.beginPath(); g.moveTo(18, by - 6); g.quadraticCurveTo(26, by - 4, 34, by + 2); g.stroke(); }
    else { g.beginPath(); g.moveTo(-22, by); g.quadraticCurveTo(-12, by - 6, -2, by - 2); g.stroke(); g.beginPath(); g.moveTo(18, by - 1); g.quadraticCurveTo(26, by - 6, 34, by - 1); g.stroke(); }
    // pico: se abre al hablar
    const talking = cur && cur.t < cur.dur * 0.85, ob = sur ? 16 : cheer ? 12 : talking ? 5 + Math.abs(Math.sin(tt * 13)) * 7 : hap ? 4 : 1;
    const bg = g.createLinearGradient(0, -4, 0, 30); bg.addColorStop(0, '#ffb74d'); bg.addColorStop(1, '#f57c00');
    g.fillStyle = '#7b2412'; g.beginPath(); g.moveTo(40, 12); g.quadraticCurveTo(70, 12 + ob * 0.4, 88, 14 + ob * 0.5); g.quadraticCurveTo(66, 20 + ob, 42, 18 + ob * 0.7); g.closePath(); g.fill();   // boca
    if (ob > 7) { g.fillStyle = '#ef6c7a'; g.beginPath(); g.ellipse(58, 16 + ob * 0.75, 10, 4, 0, 0, 7); g.fill(); }                                                      // lengua
    g.fillStyle = bg; g.strokeStyle = '#e65100'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(40, 17 + ob * 0.7); g.quadraticCurveTo(66, 22 + ob, 86, 16 + ob * 0.5); g.quadraticCurveTo(72, 30 + ob, 44, 26 + ob * 0.7); g.closePath(); g.fill(); g.stroke();   // pico de abajo
    g.beginPath(); g.moveTo(36, 2); g.bezierCurveTo(56, -8, 92, -2, 96, 10); g.quadraticCurveTo(80, 16, 40, 14); g.closePath(); g.fill(); g.stroke();                                  // pico de arriba
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(60, 0, 14, 3.5, -0.08, 0, 7); g.fill();
    g.fillStyle = '#bf5000'; g.beginPath(); g.ellipse(68, 4, 3, 1.8, 0, 0, 7); g.fill();                                                                                    // orificio
    if (oops) { g.fillStyle = '#4fc3f7'; g.beginPath(); g.moveTo(-46, -34); g.quadraticCurveTo(-54, -20, -46, -16); g.quadraticCurveTo(-38, -20, -46, -34); g.fill(); }           // gota de sudor
    if (cheer) { g.fillStyle = '#fff59d'; for (const [sx, sy] of [[-58, -48], [54, -56]]) { g.save(); g.translate(sx, sy); g.rotate(tt * 3); g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? 3 : 8, a = k * Math.PI / 4; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); g.restore(); } }
    g.restore();
  }
  function wrap(s, maxW) {
    const words = s.split(' '), lines = []; let line = '';
    for (const w of words) { const t2 = line ? line + ' ' + w : w; if (g.measureText(t2).width > maxW && line) { lines.push(line); line = w; } else line = t2; }
    if (line) lines.push(line); return lines;
  }
  function bubble(text, color, k, small) {   // viñeta de una línea, a la derecha de la cara del pato
    const fs = small ? 21 : 23; g.font = '800 ' + fs + 'px Nunito, system-ui, sans-serif';
    const w = Math.min(640, g.measureText(text).width + 40), h = 46, x = 178, y = 500, tx = 176, ty = 664;
    g.save(); g.translate(tx, ty); const pop = k < 1 ? 0.6 + 0.4 * (1 - Math.pow(1 - k, 3)) + 0.12 * Math.sin(k * Math.PI) : 1; g.scale(pop, pop); g.translate(-tx, -ty); g.globalAlpha *= Math.min(1, k * 2.5);
    g.shadowColor = 'rgba(0,30,60,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
    g.fillStyle = '#fff'; g.strokeStyle = color; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.roundRect(x, y, w, h, 20); g.moveTo(x + 22, y + h - 2); g.lineTo(tx, ty); g.lineTo(x + 52, y + h - 2); g.fill(); g.stroke();
    g.shadowBlur = 0; g.shadowOffsetY = 0; g.shadowColor = 'transparent';
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 26, y + h - 3); g.lineTo(tx + 1, ty - 6); g.lineTo(x + 48, y + h - 3); g.closePath(); g.fill();   // tapa la unión
    g.textAlign = 'center'; g.fillStyle = '#1b2a49'; g.fillText(text, x + w / 2, y + h / 2 + fs * 0.36);
    g.restore();
  }
  return {
    reset() { streak = 0; hits = 0; cur = null; mood = 'idle'; lastNote = null; say('¡Vamos allá!', '#43a047', 1, 1.8, 'cheer'); },
    onHit(i) {
      streak++; hits++;
      if (COMBO[streak] || (streak > 50 && streak % 10 === 0)) SFX.combo(); else if (i.cents < 5) SFX.perfect(); else SFX.hit();
      if (COMBO[streak]) { say(COMBO[streak][0], COMBO[streak][1], 4, 2.2, 'cheer'); return; }
      if (streak > 50 && streak % 10 === 0) { say('🏆 ¡' + streak + ' seguidas!', '#ff8f00', 4, 2.2, 'cheer'); return; }
      if (i.cents < 5) say('🎯 ¡Afinación perfecta!', '#f9a825', 3, 2, 'cheer');
      else if (i.whole) say('🌬️ ¡Aliento largo!', '#7e57c2', 3, 2, 'cheer');
      else if (i.precise) say('⏱️ ¡En el pulso!', '#039be5', 2, 1.8, 'happy');
      else if (i.fast) say('⚡ ¡Rapidísimo!', '#f9a825', 2, 1.8, 'happy');
      else if (i.cents < 12) say('¡Muy bien afinada!', '#43a047', 2, 1.8, 'happy');
      else if (hits % 6 === 0) say(MOTIV[Math.floor(Math.random() * MOTIV.length)], '#039be5', 1, 1.8, 'happy');
    },
    early(n) {   // n = aviso número n por tocar antes de tiempo; 0 = pierde una vida
      SFX.warn();
      if (n === 0) say('⏳ ¡Demasiado pronto! Pierdes una vida', '#e53935', 4, 2.4, 'surprised');
      else say(n === 1 ? '✋ ¡Espera, todavía no es tu nota!' : '✋ ¡Espera! Otra vez y pierdes una vida', '#fb8c00', 3, 2.2, 'oops');
    },
    onMiss() {
      SFX.quack();
      const was = streak; streak = 0;
      const lives = L && L.lives ? L.lives - misses : 99;
      if (lives === 1) say('💔 ¡Última vida!', '#e53935', 4, 2.4, 'surprised');
      else if (lives === 2) say('¡Cuidado! Te quedan 2 vidas', '#fb8c00', 3, 2.4, 'surprised');
      else say(was >= 5 ? '¡Racha rota! Otra vez' : '¡Casi! Inténtalo otra vez', '#ff7043', 2, 1.9, 'oops');
    },
    draw(dt) {
      moodT += dt; if (cur) { cur.t += dt; if (cur.t >= cur.dur) { cur = null; mood = 'idle'; } }
      const n = Viz.current(), idleNote = !cur && n;
      guide(74, 672, 1.1, cur ? mood : idleNote ? 'idle' : 'idle', t);
      if (cur) {
        const k = Math.min(1, cur.t / 0.35), fade = cur.t > cur.dur - 0.3 ? Math.max(0, (cur.dur - cur.t) / 0.3) : 1;
        g.save(); g.globalAlpha = fade; bubble(cur.text, cur.color, k, false); g.restore(); bubbleK = 0; lastNote = null;
      } else if (n) {   // la nota que suena
        bubbleK = Math.min(1, bubbleK + dt * 6); const c = Math.abs(n.cents), tol = L ? L.tol : 20, col = c <= tol ? '#43a047' : c <= tol * 2 ? '#f9a825' : '#e53935';
        const hint = c <= tol ? '¡afinada!' : n.cents > 0 ? 'un poco alta ↓' : 'un poco baja ↑';
        bubble('♪ ' + NOTE_NAMES[n.midi % 12] + (Math.floor(n.midi / 12) - 1) + '  ·  ' + (n.cents > 0 ? '+' : '') + Math.round(n.cents) + ' cents · ' + hint, col, bubbleK, true);
      } else bubbleK = 0;
    }
  };
})();

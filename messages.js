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
  // ---- Dibujo del pato guía ----
  function guide(x, y, s, md, tt) {
    const cheer = md === 'cheer', sur = md === 'surprised', oops = md === 'oops', hap = md === 'happy' || cheer;
    const hop = cheer ? -Math.abs(Math.sin(tt * 9)) * 14 : sur ? -Math.max(0, 1 - moodT * 5) * 12 : Math.sin(tt * 2.2) * 2.5;
    g.save(); g.translate(x, y + hop); g.scale(s, s); if (oops) g.rotate(-0.04 + Math.sin(tt * 3) * 0.02);
    g.shadowColor = 'rgba(0,30,60,.35)'; g.shadowBlur = 12; g.shadowOffsetY = 6;
    g.fillStyle = '#ffd54f'; g.beginPath(); g.ellipse(0, 8, 36, 25, 0, 0, 7); g.fill();                                 // cuerpo
    g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(-52, -6, -50, -22); g.quadraticCurveTo(-38, -10, -22, -8); g.fill();   // cola
    g.shadowBlur = 0;
    g.fillStyle = '#ffe082'; g.beginPath(); g.ellipse(2, 18, 22, 11, 0, 0, 7); g.fill();                                 // barriguita
    g.fillStyle = '#ffd54f'; g.beginPath(); g.arc(22, -24, 21, 0, 7); g.fill();                                          // cabeza
    g.strokeStyle = '#ffb300'; g.lineWidth = 3; g.lineCap = 'round'; for (const d of [-6, 0, 7]) { g.beginPath(); g.moveTo(20 + d, -44); g.quadraticCurveTo(22 + d * 1.6, -54, 17 + d * 2.2, -56 - Math.abs(d)); g.stroke(); }   // mechón
    // pico (se abre al hablar)
    const talking = cur && cur.t < cur.dur * 0.85, ob = sur ? 14 : cheer ? 10 : talking ? 4 + Math.abs(Math.sin(tt * 14)) * 6 : hap ? 3 : oops ? 0 : 1;
    g.fillStyle = '#6d2a10'; g.beginPath(); g.moveTo(38, -20); g.lineTo(64, -20); g.lineTo(60, -20 + ob); g.lineTo(38, -14 + ob * 0.6); g.closePath(); g.fill();
    g.fillStyle = '#ff9800'; g.beginPath(); g.moveTo(36, -30); g.quadraticCurveTo(64, -32, 67, -22); g.lineTo(38, -20); g.closePath(); g.fill();            // pico de arriba
    g.fillStyle = '#fb8c00'; g.beginPath(); g.moveTo(38, -14 + ob * 0.6); g.lineTo(60, -20 + ob); g.quadraticCurveTo(52, -10 + ob, 38, -10 + ob * 0.6); g.closePath(); g.fill();    // pico de abajo
    if (oops) { g.strokeStyle = '#bf360c'; g.lineWidth = 3; g.beginPath(); g.arc(52, -6, 9, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }                              // boquita triste
    // ojos
    const ex = 30, ey = -32, blink = (tt % 3.6) < 0.12 && !hap && !sur;
    if (hap && !cheer) { g.strokeStyle = '#212121'; g.lineWidth = 4; g.beginPath(); g.arc(ex, ey + 4, 7, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (blink) { g.strokeStyle = '#212121'; g.lineWidth = 4; g.beginPath(); g.moveTo(ex - 7, ey); g.lineTo(ex + 7, ey); g.stroke(); }
    else {
      const rr = sur ? 11 : cheer ? 10 : 9; g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#212121'; g.beginPath(); g.arc(ex + (sur ? 0 : 3), ey + (oops ? 4 : 0), sur ? 3 : 5, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + (sur ? 2 : 5), ey - 3, 2, 0, 7); g.fill();
    }
    g.strokeStyle = '#8d5b00'; g.lineWidth = 3.5;   // cejas
    g.beginPath(); if (oops) { g.moveTo(ex - 10, ey - 16); g.lineTo(ex + 8, ey - 22); } else if (sur) { g.moveTo(ex - 9, ey - 21); g.lineTo(ex + 9, ey - 24); } else { g.moveTo(ex - 9, ey - 16); g.lineTo(ex + 9, ey - 17); } g.stroke();
    if (hap) { g.fillStyle = 'rgba(255,112,67,.45)'; g.beginPath(); g.ellipse(14, -16, 7, 4.5, 0, 0, 7); g.fill(); }              // mejilla
    if (oops) { g.fillStyle = '#4fc3f7'; g.beginPath(); g.moveTo(6, -48); g.quadraticCurveTo(0, -38, 6, -34); g.quadraticCurveTo(12, -38, 6, -48); g.fill(); }   // gota de sudor
    // pajarita
    g.fillStyle = '#e53935'; g.beginPath(); g.moveTo(14, -2); g.lineTo(-2, -10); g.lineTo(-2, 6); g.closePath(); g.fill(); g.beginPath(); g.moveTo(14, -2); g.lineTo(30, -10); g.lineTo(30, 6); g.closePath(); g.fill();
    g.fillStyle = '#b71c1c'; g.beginPath(); g.arc(14, -2, 4.5, 0, 7); g.fill();
    // ala (saluda al celebrar)
    g.save(); g.translate(-12, 4); g.rotate(cheer ? -1.2 + Math.sin(tt * 14) * 0.35 : sur ? -0.9 : oops ? 0.3 : Math.sin(tt * 2) * 0.05);
    g.fillStyle = '#ffb300'; g.beginPath(); g.ellipse(-2, 10, 13, 22, 0.15, 0, 7); g.fill(); g.restore();
    g.restore();
  }
  function wrap(s, maxW) {
    const words = s.split(' '), lines = []; let line = '';
    for (const w of words) { const t2 = line ? line + ' ' + w : w; if (g.measureText(t2).width > maxW && line) { lines.push(line); line = w; } else line = t2; }
    if (line) lines.push(line); return lines;
  }
  function bubble(lines, color, k, small) {
    const fs = small ? 20 : 24, lh = fs + 6; g.font = '800 ' + fs + 'px Nunito, system-ui, sans-serif';
    let w = 0; for (const l of lines) w = Math.max(w, g.measureText(l).width); w = Math.min(290, w + 34);
    const h = lines.length * lh + 20, x = 22, bottom = 568, y = bottom - h, tx = 104, ty = 600;
    g.save(); g.translate(tx, ty); const pop = k < 1 ? 0.6 + 0.4 * (1 - Math.pow(1 - k, 3)) + 0.12 * Math.sin(k * Math.PI) : 1; g.scale(pop, pop); g.translate(-tx, -ty); g.globalAlpha = Math.min(1, k * 2.5);
    g.shadowColor = 'rgba(0,30,60,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
    g.fillStyle = '#fff'; g.strokeStyle = color; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.roundRect(x, y, w, h, 18); g.moveTo(58, bottom - 2); g.lineTo(tx, ty); g.lineTo(96, bottom - 2); g.fill(); g.stroke(); g.shadowBlur = 0; g.shadowOffsetY = 0; g.shadowColor = 'transparent';   // cuerpo + rabillo
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(62, bottom - 3); g.lineTo(tx - 2, ty - 3); g.lineTo(92, bottom - 3); g.closePath(); g.fill();                   // tapa la unión
    g.textAlign = 'center'; g.fillStyle = '#1b2a49'; lines.forEach((l, i) => g.fillText(l, x + w / 2, y + 10 + lh * (i + 0.78)));
    g.restore(); return { x, y, w, h };
  }
  return {
    reset() { streak = 0; hits = 0; cur = null; mood = 'idle'; lastNote = null; say('¡Vamos allá!', '#43a047', 1, 1.8, 'cheer'); },
    onHit(i) {
      streak++; hits++;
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
      if (n === 0) say('⏳ ¡Demasiado pronto! Pierdes una vida', '#e53935', 4, 2.4, 'surprised');
      else say(n === 1 ? '✋ ¡Espera, todavía no es tu nota!' : '✋ ¡Espera! Otra vez y pierdes una vida', '#fb8c00', 3, 2.2, 'oops');
    },
    onMiss() {
      const was = streak; streak = 0;
      const lives = L && L.lives ? L.lives - misses : 99;
      if (lives === 1) say('💔 ¡Última vida!', '#e53935', 4, 2.4, 'surprised');
      else if (lives === 2) say('¡Cuidado! Te quedan 2 vidas', '#fb8c00', 3, 2.4, 'surprised');
      else say(was >= 5 ? '¡Racha rota! Otra vez' : '¡Casi! Inténtalo otra vez', '#ff7043', 2, 1.9, 'oops');
    },
    draw(dt) {
      moodT += dt; if (cur) { cur.t += dt; if (cur.t >= cur.dur) { cur = null; mood = 'idle'; } }
      const n = Viz.current(), idleNote = !cur && n;
      guide(98, 674, 1.32, cur ? mood : idleNote ? 'idle' : 'idle', t);
      if (cur) {
        const k = Math.min(1, cur.t / 0.35), fade = cur.t > cur.dur - 0.3 ? Math.max(0, (cur.dur - cur.t) / 0.3) : 1;
        g.save(); g.globalAlpha = fade; g.font = '800 24px Nunito, system-ui, sans-serif'; bubble(wrap(cur.text, 250), cur.color, k, false); g.restore(); bubbleK = 0; lastNote = null;
      } else if (n) {   // la nota que suena
        bubbleK = Math.min(1, bubbleK + dt * 6); const c = Math.abs(n.cents), tol = L ? L.tol : 20, col = c <= tol ? '#43a047' : c <= tol * 2 ? '#f9a825' : '#e53935';
        const hint = c <= tol ? '¡afinada!' : n.cents > 0 ? 'un poco alta ↓' : 'un poco baja ↑';
        g.font = '800 20px Nunito, system-ui, sans-serif'; bubble(['♪ ' + NOTE_NAMES[n.midi % 12] + (Math.floor(n.midi / 12) - 1), (n.cents > 0 ? '+' : '') + Math.round(n.cents) + ' cents · ' + hint], col, bubbleK, true);
      } else bubbleK = 0;
    }
  };
})();

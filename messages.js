// Mensajes en pantalla (animo, errores, vidas, combos, afinación perfecta). Solo dibujo: centrados, de colores,
// en la franja entre los patos y los estanques para no tapar el pentagrama.
const Msg = (function () {
  let cur = null, streak = 0, hits = 0;
  const MOTIV = ['¡Sigue así!', '¡Qué bien suena!', '¡Muy bien!', '¡Genial!', '¡Eso es!', '¡Qué bonito!'];
  const COMBO = {
    3: ['¡Racha de 3!', '#4dd0e1'], 5: ['🔥 ¡5 seguidas!', '#ffab40'], 8: ['🔥 ¡8 seguidas!', '#ff7043'], 10: ['🔥🔥 ¡10 seguidas! ¡Imparable!', '#ff5252'],
    15: ['⚡ ¡15 seguidas!', '#ffeb3b'], 20: ['👑 ¡20 seguidas!', '#ea80fc'], 30: ['👑 ¡30 seguidas!', '#ea80fc'], 40: ['👑 ¡40 seguidas!', '#ea80fc'], 50: ['🏆 ¡50 seguidas!', '#ffd740']
  };
  function say(text, color, prio, dur) {
    if (cur && cur.t < cur.dur * 0.6 && cur.prio > prio) return;   // no pisa un mensaje más importante que aún se está viendo
    cur = { text, color, prio, t: 0, dur: dur || 1.7 };
  }
  return {
    reset() { streak = 0; hits = 0; cur = null; say('¡Vamos allá!', '#69f0ae', 1, 1.8); },
    onHit(i) {
      streak++; hits++;
      if (COMBO[streak]) { say(COMBO[streak][0], COMBO[streak][1], 4); return; }
      if (streak > 50 && streak % 10 === 0) { say('🏆 ¡' + streak + ' seguidas!', '#ffd740', 4); return; }
      if (i.cents < 5) say('🎯 ¡Afinación perfecta!', '#ffd740', 3);
      else if (i.whole) say('🌬️ ¡Aliento largo!', '#b388ff', 3);
      else if (i.precise) say('⏱️ ¡En el pulso!', '#40c4ff', 2);
      else if (i.fast) say('⚡ ¡Rapidísimo!', '#fff176', 2);
      else if (i.cents < 12) say('¡Muy bien afinada!', '#69f0ae', 2);
      else if (hits % 6 === 0) say(MOTIV[Math.floor(Math.random() * MOTIV.length)], '#80d8ff', 1);
    },
    onMiss() {
      const was = streak; streak = 0;
      const lives = L && L.lives ? L.lives - misses : 99;
      if (lives === 1) say('💔 ¡Última vida!', '#ff5252', 4, 2.2);
      else if (lives === 2) say('¡Cuidado! Te quedan 2 vidas', '#ffb74d', 3, 2.2);
      else say(was >= 5 ? '¡Racha rota! Otra vez' : '¡Casi! Inténtalo otra vez', '#ff8a65', 2);
    },
    draw(dt) {
      if (!cur) return; cur.t += dt;
      if (cur.t >= cur.dur) { cur = null; return; }
      const k = cur.t / cur.dur, pop = 1 + 0.4 * Math.exp(-cur.t * 9), a = k > 0.8 ? (1 - k) / 0.2 : 1;
      g.save(); g.globalAlpha = a; g.translate(W / 2, 520 - k * 8); g.scale(pop, pop);
      g.font = 'bold ' + (cur.prio >= 3 ? 40 : 34) + 'px Nunito, system-ui, sans-serif'; g.textAlign = 'center';
      g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(20,10,50,.85)'; g.strokeText(cur.text, 0, 0);
      g.shadowColor = cur.color; g.shadowBlur = 16; g.fillStyle = cur.color; g.fillText(cur.text, 0, 0);
      g.restore();
    }
  };
})();

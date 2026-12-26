// Armonía: el acompañamiento se adapta a las notas del nivel. Como el juego sabe de antemano qué notas van a llegar,
// por cada compás de 4 pulsos elige el acorde (mayor o menor, preferiblemente de Do mayor) que mejor las acompaña.
// El bajo toca la fundamental de ese acorde y un colchón suave toca el acorde entero.
// Todo suena por debajo de 190 Hz (el detector de altura solo mira 200-1800 Hz) y con tonos casi puros, para que el
// micrófono no lo confunda con las notas del oboe.
const Harm = (function () {
  const NAMES = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'];
  const PROG = [[0, 0], [9, 1], [5, 0], [7, 0]];   // sin notas conocidas: Do - Lam - Fa - Sol (como antes)
  const DIATONIC = { '0,0': 0.6, '2,1': 0.5, '4,1': 0.45, '5,0': 0.6, '7,0': 0.6, '9,1': 0.6 };   // acordes de Do mayor (tónica, subdominante, dominante y relativo menor un poco más)
  let on = (function () { try { return localStorage.getItem('hungry_oboe_harm') !== '0'; } catch (e) { return true; } })();
  let planned = [], cache = {}, prev = null;
  const pc = m => ((m % 12) + 12) % 12;
  // Ventana de 12 semitonos (Sol2 98 Hz … Fa#3 185 Hz): cada nota del acorde cae una sola vez y siempre por debajo de 190 Hz
  const toWin = p => { let m = 43 + pc(p - 43); return m; };
  const freq = m => 440 * Math.pow(2, (m - 69) / 12);
  function choose(bar) {
    const ns = planned.filter(n => n.beat >= bar && n.beat < bar + 4);
    if (!ns.length) return prev || [0, 0];
    let best = null, bs = -9;
    for (let r = 0; r < 12; r++) for (let mn = 0; mn < 2; mn++) {
      const tones = [r, r + (mn ? 3 : 4), r + 7].map(pc); let s = (DIATONIC[r + ',' + mn] || 0) - (DIATONIC[r + ',' + mn] ? 0 : 0.4);
      for (const n of ns) { const p = pc(n.midi), w = n === ns[0] ? 1.2 : 1; s += w * (p === tones[0] ? 1 : tones.includes(p) ? 0.9 : -0.8); }
      if (prev && prev[0] === r && prev[1] === mn) s += 0.3;
      if (s > bs) { bs = s; best = [r, mn]; }
    }
    return best;
  }
  // Acorde del compás que contiene el pulso i (cacheado; las notas del compás ya están planificadas cuando suena)
  function chordAt(i) {
    const bar = Math.floor(i / 4) * 4;
    if (cache[bar] === undefined) {
      if (!planned.length && !prev) cache[bar] = PROG[Math.floor(bar / 4) % 4];
      else cache[bar] = choose(bar);
      prev = cache[bar];
    }
    return cache[bar];
  }
  function pad(time, dur, i) {
    if (!on || !actx) return;
    const [r, mn] = chordAt(i), lp = actx.createBiquadFilter(), gn = actx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.3;
    gn.gain.setValueAtTime(0.0001, time); gn.gain.linearRampToValueAtTime(0.16, time + 0.12);
    gn.gain.setValueAtTime(0.16, time + dur * 0.7); gn.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.98);
    lp.connect(gn).connect(actx.destination);
    for (const p of [r, r + (mn ? 3 : 4), r + 7]) { const o = actx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq(toWin(p)); o.connect(lp); o.start(time); o.stop(time + dur); }
  }
  return {
    get on() { return on; },
    set(v) { on = v; try { localStorage.setItem('hungry_oboe_harm', v ? '1' : '0'); } catch (e) {} },
    reset() { planned = []; cache = {}; prev = null; },
    note(beat, midi) { planned.push({ beat, midi }); },
    // frecuencia de la fundamental para el bajo en el pulso i (null = armonía desactivada)
    root(i) { if (!on) return null; return freq(toWin(chordAt(i)[0])); },
    pad, chordAt, name(i) { const c = chordAt(i); return NAMES[c[0]] + (c[1] ? 'm' : ''); },
    _freq: freq, _toWin: toWin,
  };
})();

// Modelo de escena COMÚN a las 4 demos (lógica idéntica; solo cambia cómo se dibuja).
// Coordenadas virtuales 1600x900. Las notas avanzan hacia la izquierda; al llegar a la zona de acierto
// se produce un "acierto": efecto, el pato vuela a su estanque y el pato guía felicita.
const SCENE = {
  W: 1600, H: 900,
  panel: { x: 190, y: 190, w: 1370, h: 290 },
  lines: [250, 290, 330, 370, 410], staffX0: 230, staffX1: 1540,
  hitX: 560, duckY: 590,
  pondX: [700, 980, 1260], pondY: 790,
  names: ['Sol', 'La', 'Si'], noteY: [370, 350, 330]   // Sol: 2.ª línea, La: 3.er espacio, Si: 3.ª línea
};
class Scene {
  constructor() { this.t = 0; this.items = []; this.counts = [0, 0, 0]; this.events = []; this.spawnT = 0; this.seq = 0;
    this.msg = { text: 'Toca la nota que ves', t: 99 }; this.guideBounce = 0;
    this.pattern = [0, 1, 2, 2, 1, 0, 1, 2, 0, 0, 1, 2];
    for (let i = 0; i < 400; i++) this.update(1 / 60); this.events.length = 0; }
  update(dt) {
    this.t += dt; this.spawnT -= dt; this.msg.t += dt; this.guideBounce = Math.max(0, this.guideBounce - dt);
    if (this.spawnT <= 0) { this.spawnT = 1.5; const idx = this.pattern[this.seq++ % this.pattern.length];
      this.items.push({ idx, x: SCENE.W + 60, state: 'run', ft: 0, ph: Math.random() * 6, y: SCENE.duckY, dir: -1, fx0: 0, fy0: 0 }); }
    for (const it of this.items) {
      if (it.state === 'run') {
        it.x -= 250 * dt; it.y = SCENE.duckY + Math.sin(this.t * 3 + it.ph) * 6;
        if (it.x <= SCENE.hitX) { it.state = 'fly'; it.ft = 0; it.fx0 = it.x; it.fy0 = it.y;
          this.events.push({ type: 'hit', x: it.x, y: SCENE.noteY[it.idx], idx: it.idx });
          this.msg = { text: ['¡Muy bien!', '¡Perfecto!', '¡Qué afinación!'][(this.seq) % 3], t: 0 }; this.guideBounce = 0.6; }
      } else if (it.state === 'fly') {
        it.ft += dt / 1.1; const k = Math.min(1, it.ft), e = k * k * (3 - 2 * k), tx = SCENE.pondX[it.idx], ty = SCENE.pondY - 12;
        it.x = it.fx0 + (tx - it.fx0) * e; it.y = it.fy0 + (ty - it.fy0) * e - Math.sin(k * Math.PI) * 170; it.dir = tx > it.fx0 ? 1 : -1;
        if (k >= 1) { it.state = 'done'; this.counts[it.idx] = (this.counts[it.idx] + 1) % 4; this.events.push({ type: 'land', x: tx, y: ty, idx: it.idx }); }
      }
    }
    this.items = this.items.filter(i => i.state !== 'done');
  }
  get message() { return this.msg.t < 2 ? this.msg.text : 'Toca la nota que ves'; }
  drain() { const e = this.events; this.events = []; return e; }
}

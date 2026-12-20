// Vista 3D opcional (Three.js): monstruo, notas y frutas en 3D sobre el mismo juego 2D.
// Solo dibuja; la lógica del juego no cambia. Se activa en el menú con «Vista 3D».
var view3d = (function () { try { return localStorage.getItem('hungry_oboe_3d') === '1'; } catch (e) { return false; } })();
const R3 = (function () {
  let ok = false, tried = false, renderer, scene, camera, monster, parts = {}, pool = [], fpool = [], deco = [], cvs;
  function init() {
    tried = true;
    try {
      if (typeof THREE === 'undefined') return;
      cvs = document.createElement('canvas'); cvs.width = 1280; cvs.height = 720;
      cvs.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;display:block;width:100vw;height:100vh;width:100dvw;height:100dvh;object-fit:contain';
      document.body.appendChild(cvs);
      renderer = new THREE.WebGLRenderer({ canvas: cvs, alpha: true, antialias: true });
      renderer.setPixelRatio(1); renderer.setSize(1280, 720, false); renderer.setClearColor(0, 0);
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(40, 1280 / 720, 10, 3000); camera.position.set(0, 0, 360 / Math.tan(20 * Math.PI / 180));
      scene.add(new THREE.AmbientLight(0xffffff, 0.75));
      const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(-300, 500, 700); scene.add(dl);
      const pl = new THREE.PointLight(0xffe082, 1.2, 1800); pl.position.set(500, 300, 300); scene.add(pl);
      buildMonster(); buildDeco(); ok = true;
    } catch (e) { ok = false; }
  }
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.35, metalness: 0.05 }, o || {}));
  function buildMonster() {
    monster = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(70, 40, 30), M(0xe91e63, { emissive: 0x400010 })); monster.add(body); parts.body = body;
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 18), M(0x3a0820, { roughness: 0.9 })); mouth.position.set(44, -8, 38); monster.add(mouth); parts.mouth = mouth;
    parts.teeth = [];
    for (const s of [1, -1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(7, 20, 12), M(0xffffff)); t.rotation.z = Math.PI; t.position.set(52, -8 + s * 24, 62); monster.add(t); parts.teeth.push(t); }
    parts.eyes = [];
    for (const ex of [-18, 22]) {
      const eye = new THREE.Group(); const w = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 18), M(0xffffff, { roughness: 0.15 })); w.scale.set(1, 1.2, 0.9); eye.add(w);
      const p = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 12), M(0x111111, { roughness: 0.1 })); p.position.set(4, 0, 13); eye.add(p);
      eye.position.set(ex, 26, 54); monster.add(eye); parts.eyes.push(eye);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 30, 8), M(0x5d4037)); stem.position.set(-4, 78, 0); stem.rotation.z = 0.2; monster.add(stem);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 12), M(0x66bb6a)); leaf.scale.set(1.4, 0.5, 0.8); leaf.position.set(14, 96, 0); leaf.rotation.z = -0.4; monster.add(leaf); parts.leaf = leaf;
    scene.add(monster);
  }
  function buildDeco() {
    const geos = [new THREE.IcosahedronGeometry(1, 0), new THREE.TorusGeometry(1, 0.35, 10, 20), new THREE.OctahedronGeometry(1, 0)];
    const cols = [0xff5252, 0xffeb3b, 0x69f0ae, 0x40c4ff, 0xff80ab, 0xb388ff];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(geos[i % 3], M(cols[i % 6], { transparent: true, opacity: 0.75, emissive: cols[i % 6], emissiveIntensity: 0.25 }));
      const s = 14 + (i * 7) % 12; m.scale.set(s, s, s);
      m.userData = { x: ((i * 173) % 1280) - 640, y: i % 2 ? 360 - (95 + (i * 13) % 40) : 360 - (675 + (i * 11) % 25), z: -250 - (i * 41) % 400, sp: 0.3 + (i % 5) * 0.15, ph: i };
      scene.add(m); deco.push(m);
    }
  }
  function getMesh(arr, i, make) { while (arr.length <= i) { const m = make(); scene.add(m); arr.push(m); } return arr[i]; }
  const mkNote = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.35 })); m.scale.set(16, 12, 12); return m; };
  const mkFruit = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(13, 20, 14), M(0x69f0ae, { emissive: 0x69f0ae, emissiveIntensity: 0.5 })); return m; };
  function sync(tt) {
    // monstruo
    const x = MONSTER_X - 640, y = 360 - (STAFF_BOTTOM - 2 * LINE_GAP) + Math.sin(tt * 5) * 4, sad = typeof chomp !== 'undefined' && chomp > 0, open = sad ? 1 : mouth;
    monster.visible = false; monster.position.set(x, y, 0); monster.rotation.y = Math.sin(tt * 1.5) * 0.25; monster.rotation.z = Math.sin(tt * 3) * 0.04;
    parts.body.material.color.set(sad ? 0xff7043 : 0xe91e63);
    parts.mouth.scale.set(0.8, 0.15 + open * 0.8, 0.8); parts.mouth.position.y = -8;
    parts.teeth[0].position.y = -8 + (0.15 + open * 0.8) * 34 - 4; parts.teeth[1].position.y = -8 - (0.15 + open * 0.8) * 34 + 4; parts.teeth[1].rotation.z = 0;
    parts.leaf.rotation.z = -0.4 + Math.sin(tt * 4) * 0.15;
    for (const e of parts.eyes) e.scale.y = sad ? 0.7 : 1;
    // notas
    let ni = 0;
    if (state === 'play' || state === 'win' || state === 'lose') {
      for (const n of notes) {
        if (n.done) continue;
        const m = getMesh(pool, ni++, mkNote), col = n.good ? 0x69f0ae : n.near ? 0xffca28 : n.failed ? 0xff8a80 : 0xffffff;
        m.visible = true; m.material.color.set(col); m.material.emissive.set(col);
        m.position.set(n.x - 640, 360 - noteY(n.bin.step), 6); m.rotation.y = tt * 2; m.rotation.x = Math.sin(tt * 3 + n.x) * 0.2;
        m.scale.set(16, 12, n.d >= 2 ? 8 : 12);
      }
    }
    for (let i = ni; i < pool.length; i++) pool[i].visible = false;
    // frutas volando
    let fi = 0;
    if (state === 'play' || state === 'win') for (const f of flying) {
      const m = getMesh(fpool, fi++, mkFruit), tx = binX(bins.indexOf(f.bin)), ty = BIN_Y + 10, k = f.t;
      const px = f.x0 + (tx - f.x0) * k, py = f.y0 + (ty - f.y0) * k - Math.sin(Math.PI * k) * 120;
      m.visible = true; m.position.set(px - 640, 360 - py, 20 + Math.sin(Math.PI * k) * 60); m.scale.setScalar(1 - 0.2 * k);
    }
    for (let i = fi; i < fpool.length; i++) fpool[i].visible = false;
    // adornos flotantes
    for (const d of deco) { const u = d.userData; const pf = (989 - u.z) / 989; d.position.set((u.x + Math.sin(tt * u.sp + u.ph) * 30) * pf, (u.y + Math.cos(tt * u.sp * 1.3 + u.ph) * 8) * pf, u.z); d.rotation.x = tt * u.sp; d.rotation.y = tt * u.sp * 0.7; }
  }
  return {
    on() { return view3d && ok; },
    toggle() { view3d = !view3d; try { localStorage.setItem('hungry_oboe_3d', view3d ? '1' : '0'); } catch (e) {} if (view3d && !tried) init(); if (cvs) cvs.style.display = view3d ? 'block' : 'none'; },
    render(tt) {
      if (view3d && !tried) init();
      if (!ok) return;
      if (!view3d || (state !== 'play' && state !== 'win' && state !== 'lose')) { renderer.clear(); cvs.style.display = 'none'; return; }
      cvs.style.display = 'block'; sync(tt); renderer.render(scene, camera);
    },
    failed() { return view3d && tried && !ok; }
  };
})();

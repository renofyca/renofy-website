/* Renofy RTA door visualizer — stylized 3D kitchen (Three.js).
   Door profile geometry (shaker / slim shaker / slab), colour,
   matt/glossy finish and procedural wood grain change per selection.
   Preview is approximate, not photoreal. */
import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const FINISH = {
  SSW:{style:'slim',   color:0xe8e6ea, rough:.55},
  WSS:{style:'shaker', color:0xe3e1e6, rough:.55},
  GSS:{style:'shaker', color:0x6d6c70, rough:.55},
  BSS:{style:'shaker', color:0x24344c, rough:.5},
  PMA:{style:'slab',   color:0xa9abad, rough:.8},
  PMB:{style:'slab',   color:0x3a3a3d, rough:.8},
  PMG:{style:'slab',   color:0x747479, rough:.8},
  PMW:{style:'slab',   color:0xf2f2f4, rough:.8},
  PGW:{style:'slab',   color:0xf4f5f6, rough:.12},
  PGA:{style:'slab',   color:0x9fa5a5, rough:.12},
  PGG:{style:'slab',   color:0x6d7076, rough:.12},
  PGB:{style:'slab',   color:0xe6ddd2, rough:.12},
  PMC:{style:'slab',   color:0xf6eadd, rough:.8},
  KNW:{style:'shaker', color:0xc7a582, rough:.55, wood:true},
  SPW:{style:'slim',   color:0xe9e7e4, rough:.55},
  MPW:{style:'slab',   color:0xeeece8, rough:.6},
  MNW:{style:'slab',   color:0xc9ab88, rough:.55, wood:true},
  MSO:{style:'slab',   color:0x5a4636, rough:.55, wood:true},
  LTW:{style:'slab',   color:0x9a7350, rough:.5,  wood:true},
  WCE:{style:'slab',   color:0xdccdb8, rough:.5,  wood:true},
  VO: {style:'slab',   color:0xd8bc96, rough:.5,  wood:true},
  GVO:{style:'slab',   color:0xa79a8a, rough:.5,  wood:true},
  NCW:{style:'slab',   color:0x8f7156, rough:.5,  wood:true}
};

const host = document.getElementById('doorScene');
if (host) {
  try { init(); } catch (e) { fallback(); }
}

function fallback() {
  host.innerHTML = '<img src="assets/rta-kitchen-preview.webp" alt="Kitchen preview" style="width:100%;height:100%;object-fit:cover">';
}

function woodTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e8dcc8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256, w = 1 + Math.random() * 5;
    g.fillStyle = 'rgba(120,90,60,' + (0.05 + Math.random() * 0.16) + ')';
    g.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 256;
    g.strokeStyle = 'rgba(90,65,40,' + (0.08 + Math.random() * 0.14) + ')';
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + 6, 85, x - 6, 170, x + 3, 256); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function init() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd9d5cf);
  const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 100);
  camera.position.set(6.8, 4.4, 9.6);
  camera.lookAt(-0.6, 1.35, -1.2);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f72, 0.95));
  const sun = new THREE.DirectionalLight(0xfff2df, 2.4);
  sun.position.set(7, 8, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9; sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9; sun.shadow.camera.bottom = -9;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfeaf2, 0.55);
  fill.position.set(-6, 5, 7); scene.add(fill);

  const M = {
    wall:  new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: .95 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x9b8f82, roughness: .7 }),
    counter: new THREE.MeshStandardMaterial({ color: 0xf5f4f1, roughness: .25 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: .35, metalness: .8 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: .5, metalness: .4 }),
    carcass: new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: .8 })
  };
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x24344c, roughness: .5, metalness: .02 });
  const woodTex = woodTexture();

  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    (parent || scene).add(m); return m;
  }

  /* room */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), M.floor);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1); floor.receiveShadow = true; scene.add(floor);
  box(16, 4.6, .15, M.wall, 0, 2.3, -3.1);
  box(.15, 4.6, 12, M.wall, -6.2, 2.3, 1);
  /* window, back right */
  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({ color: 0xeaf2f6 }));
  winGlow.position.set(4.35, 2.55, -3.0); scene.add(winGlow);
  box(2.02, .08, .1, M.black, 4.35, 3.53, -2.98);
  box(2.02, .08, .1, M.black, 4.35, 1.57, -2.98);
  box(.08, 2.02, .1, M.black, 3.37, 2.55, -2.98);
  box(.08, 2.02, .1, M.black, 5.33, 2.55, -2.98);
  box(.05, 1.9, .08, M.black, 4.35, 2.55, -2.98);

  /* door front builder — profile geometry per style */
  let doorGroup = new THREE.Group(); scene.add(doorGroup);
  const fronts = []; // {x,y,z,w,h,ry}
  function addFront(x, y, z, w, h, ry) { fronts.push({ x, y, z, w, h, ry: ry || 0 }); }

  function makeDoor(w, h, style) {
    const g = new THREE.Group();
    if (style === 'slab') {
      box(w, h, .045, doorMat, 0, 0, 0, g);
    } else {
      const f = style === 'slim' ? .07 : .14;           // frame width
      const t = .05;                                     // frame depth
      box(w, f, t, doorMat, 0,  h / 2 - f / 2, 0, g);    // top rail
      box(w, f, t, doorMat, 0, -h / 2 + f / 2, 0, g);    // bottom rail
      box(f, h - 2 * f, t, doorMat, -w / 2 + f / 2, 0, 0, g);
      box(f, h - 2 * f, t, doorMat,  w / 2 - f / 2, 0, 0, g);
      box(w - 2 * f + .02, h - 2 * f + .02, .02, doorMat, 0, 0, -.012, g); // recessed panel
    }
    /* handle */
    const handle = box(.025, Math.min(.34, h * .4), .025, M.black, w / 2 - .09, 0, .055, g);
    handle.castShadow = false;
    return g;
  }
  function buildDoors(style) {
    scene.remove(doorGroup);
    doorGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    doorGroup = new THREE.Group(); scene.add(doorGroup);
    fronts.forEach(fr => {
      const d = makeDoor(fr.w, fr.h, style);
      d.position.set(fr.x, fr.y, fr.z); d.rotation.y = fr.ry;
      doorGroup.add(d);
    });
  }

  /* tall bank, left */
  box(2.7, 3.7, .72, M.carcass, -4.55, 1.85, -2.68);
  for (let c = 0; c < 3; c++) {
    addFront(-5.45 + c * .9, 2.78, -2.3, .84, 1.78);
    addFront(-5.45 + c * .9, .92, -2.3, .84, 1.78);
  }
  /* fridge */
  box(1.05, 3.1, .78, M.steel, -2.62, 1.55, -2.64);
  box(.03, 1.1, .04, M.black, -2.68, 1.75, -2.22);
  box(.03, 1.1, .04, M.black, -2.56, 1.75, -2.22);

  /* wall cabinets */
  box(3.9, 1.5, .42, M.carcass, .75, 2.85, -2.82);
  for (let c = 0; c < 4; c++) addFront(-.72 + c * .98, 2.85, -2.59, .92, 1.44);
  /* base cabinets + counter */
  box(6.4, .92, .68, M.carcass, 1.5, .46, -2.68);
  for (let c = 0; c < 6; c++) addFront(-1.15 + c * 1.06, .5, -2.32, 1.0, .8);
  box(6.6, .07, .8, M.counter, 1.5, .96, -2.66);
  box(1.1, .02, .55, M.black, .4, 1.0, -2.66);          // cooktop
  box(.9, .03, .5, M.steel, 4.35, .99, -2.66);           // sink

  /* island with waterfall ends */
  box(4.7, .92, 1.25, M.carcass, .5, .46, .75);
  for (let c = 0; c < 4; c++) addFront(-1.28 + c * 1.18, .5, 1.4, 1.1, .8);
  box(5.0, .08, 1.5, M.counter, .5, .97, .75);
  box(.08, .97, 1.5, M.counter, -1.96, .49, .75);
  box(.08, .97, 1.5, M.counter, 2.96, .49, .75);
  /* stools + pendants */
  [-.9, .5, 1.9].forEach(x => {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .07, 24), M.black);
    seat.position.set(x, .78, 2.05); seat.castShadow = true; scene.add(seat);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .78, 10), M.black);
    leg.position.set(x, .39, 2.05); scene.add(leg);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.5, 6), M.black);
    cord.position.set(x, 3.85, .75); scene.add(cord);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(.09, .17, .22, 24),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: .4, metalness: .5 }));
    shade.position.set(x, 3.05, .75); scene.add(shade);
    const bulb = new THREE.PointLight(0xffe6bf, 6, 5); bulb.position.set(x, 2.9, .75); scene.add(bulb);
  });

  let current = 'BSS';
  function apply(code) {
    const f = FINISH[code]; if (!f) return;
    current = code;
    doorMat.color.setHex(f.color);
    doorMat.roughness = f.rough;
    doorMat.map = f.wood ? woodTex : null;
    doorMat.needsUpdate = true;
    buildDoors(f.style);
    render();
  }
  window.setDoorFinish = apply;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    render();
  }
  function render() { renderer.render(scene, camera); }

  let visible = true, raf = null, t = 0;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function loop() {
    if (!visible) { raf = null; return; }
    t += 0.0035;
    camera.position.x = 6.8 + Math.sin(t) * .35;
    camera.position.y = 4.4 + Math.sin(t * .7) * .12;
    camera.lookAt(-0.6, 1.35, -1.2);
    render();
    raf = requestAnimationFrame(loop);
  }
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !reduced && !raf) loop();
    if (visible) render();
  }).observe(host);
  new ResizeObserver(resize).observe(host);

  apply(current);
  resize();
}

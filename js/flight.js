/* Game 1, "Hyper-Sleigh 2100": fly Santa's hover-sleigh through a neon tunnel, steering by tilting
   the phone (drag / mouse / arrow keys on a laptop). Collect 8 gifts, dodge ice, fly through gold
   rings to boost. Exposes window.Flight.start(hooks) / .stop(). */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const NEED = 8, R = 7.5, LIMX = 4.2, LIMY = 2.8;
let ctx = null;
let dotTex = null;
function dot() {   // soft round sprite so particles are dots, not squares
  if (dotTex) return dotTex;
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.4, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); dotTex = new THREE.CanvasTexture(c); return dotTex;
}

function makeSleigh() {
  const g = new THREE.Group();
  const red = new THREE.MeshPhysicalMaterial({ color: 0xc1121f, roughness: 0.28, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.12 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc94a, roughness: 0.25, metalness: 0.9, emissive: 0x4a3000 });
  const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.5, 1.1, 4, 0.18), red); body.position.y = 0.05; g.add(body);
  const back = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.7, 0.2, 4, 0.08), red); back.position.set(0, 0.38, 0.5); g.add(back);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.16), gold); trim.position.y = 0.32; g.add(trim);
  [-0.6, 0.6].forEach(x => {
    const run = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), gold); run.rotation.x = Math.PI / 2; run.position.set(x, -0.35, -0.05); g.add(run);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 16, Math.PI), gold); curl.position.set(x, -0.17, -0.8); curl.rotation.y = Math.PI / 2; g.add(curl);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.4, 16), new THREE.MeshStandardMaterial({ color: 0x8a94a6, metalness: 0.9, roughness: 0.3 }));
    jet.rotation.x = Math.PI / 2; jet.position.set(x * 0.75, -0.05, 0.7); g.add(jet);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.9, 16), glow(new THREE.Color(0.5, 2.2, 3))); flame.rotation.x = -Math.PI / 2; flame.position.set(x * 0.75, -0.05, 1.3); g.add(flame); g.userData.flames = (g.userData.flames || []).concat(flame);
  });
  // Santa, seen from behind, plus a pile of presents
  const coat = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), red); coat.position.set(0, 0.62, 0.2); coat.scale.y = 1.1; g.add(coat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), new THREE.MeshStandardMaterial({ color: 0xf5c9a3, roughness: 0.6 })); head.position.set(0, 1.02, 0.15); g.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 16), red); hat.position.set(0, 1.3, 0.2); hat.rotation.x = 0.5; g.add(hat);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 20), new THREE.MeshStandardMaterial({ color: 0xffffff })); brim.position.set(0, 1.12, 0.15); brim.rotation.x = Math.PI / 2; g.add(brim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffffff })); pom.position.set(0, 1.45, 0.42); g.add(pom);
  [[-0.45, 0x4dc3ff], [0.42, 0x4dff9a], [-0.1, 0xffd23f]].forEach(([x, c], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })); b.position.set(x, 0.5 + i * 0.12, -0.25 - i * 0.05); b.rotation.y = i; g.add(b);
  });
  return g;
}

function makeGift(color) {
  const g = new THREE.Group(), box3 = new THREE.Group();
  // a clear present: coloured box, gold ribbon both ways, a bow on top; lit, not blown out by the glow
  const box = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.9, 3, 0.07), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.35 }));
  const rib = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x7a5200, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.25 });
  box3.add(box, new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.94, 0.18), rib), new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.94, 0.94), rib));
  [-1, 1].forEach(sd => { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 10, 20), rib); loop.position.set(sd * 0.16, 0.6, 0); loop.rotation.set(0, 0, sd * 0.7); box3.add(loop); });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), rib); knot.position.y = 0.52; box3.add(knot);
  g.add(box3); g.userData.box = box3;
  // a big glowing ring that faces the player, so every gift is easy to spot
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.5, 0.5), toneMapped: false, transparent: true, opacity: 0.85 }));
  g.add(halo); g.userData.halo = halo;
  g.scale.setScalar(1.8);
  return g;
}

function makeIce() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshStandardMaterial({ color: 0x9bf6ff, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.85, flatShading: true })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.8, 0)), new THREE.LineBasicMaterial({ color: new THREE.Color(0.6, 2.4, 3), toneMapped: false })));
  return g;
}

function start(hooks) {
  stop();
  const host = document.getElementById("g1");
  const canvas = document.createElement("canvas"); canvas.id = "flightCv"; canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block";
  host.prepend(canvas);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05021a); scene.fog = new THREE.Fog(0x05021a, 40, 170);
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 400);
  scene.add(new THREE.HemisphereLight(0xb9c8ff, 0x2a1050, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 5, 6); scene.add(key);

  // neon tunnel: rings + a scrolling wireframe grid + star streaks
  const rings = [], ringCols = [new THREE.Color(0.2, 2.2, 3), new THREE.Color(3, 0.4, 2.2), new THREE.Color(2.6, 1.6, 0.3)];
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.07, 8, 80), new THREE.MeshBasicMaterial({ color: ringCols[i % 3], toneMapped: false }));
    m.position.z = -i * 13; scene.add(m); rings.push(m);
  }
  const grid = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.6, R + 0.6, 260, 28, 26, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.12, 0.8), wireframe: true, transparent: true, opacity: 0.22, toneMapped: false }));
  grid.rotation.x = Math.PI / 2; grid.position.z = -120; scene.add(grid);
  const SN = 700, sp = new Float32Array(SN * 3);
  const seedStar = i => { const a = Math.random() * 6.28, r = 2 + Math.random() * (R - 1); sp.set([Math.cos(a) * r, Math.sin(a) * r, -Math.random() * 220], i * 3); };
  for (let i = 0; i < SN; i++) seedStar(i);
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const streaks = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.09, map: dot(), color: new THREE.Color(1.2, 1.2, 1.6), toneMapped: false, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  streaks.frustumCulled = false; scene.add(streaks);

  const sleigh = makeSleigh(); sleigh.scale.setScalar(0.82); scene.add(sleigh);
  const trailN = 160, tp = new Float32Array(trailN * 3), tl = new Float32Array(trailN);
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(tp, 3));
  const trail = new THREE.Points(tg, new THREE.PointsMaterial({ size: 0.12, map: dot(), color: new THREE.Color(0.4, 1.4, 2), toneMapped: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.frustumCulled = false; scene.add(trail); let ti = 0;

  const gifts = [0xd62839, 0x1f9d55, 0x3a86ff, 0xc77dff, 0xff9f1c, 0xff4d6d].map(c => { const g = makeGift(c); g.visible = false; scene.add(g); return g; });
  const ices = Array.from({ length: 6 }, () => { const g = makeIce(); g.visible = false; scene.add(g); return g; });
  const boosts = Array.from({ length: 2 }, () => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 10, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.4), toneMapped: false }));
    m.visible = false; scene.add(m); return m;
  });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.35, 0.88);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  // controls
  const S = { x: 0, y: 0, tx: 0, ty: 0, speed: 38, boost: 0, got: 0, hitT: 0, t: 0, run: true, warp: 0, baseBeta: null, spawnG: 1.2, spawnI: 2.2, spawnB: 5, dragging: false };
  const clampT = () => { S.tx = THREE.MathUtils.clamp(S.tx, -LIMX, LIMX); S.ty = THREE.MathUtils.clamp(S.ty, -LIMY, LIMY); };
  const onTilt = e => {
    if (e.gamma == null) return;
    if (S.baseBeta == null) S.baseBeta = e.beta;
    S.tx = (e.gamma / 22) * LIMX; S.ty = -((e.beta - S.baseBeta) / 18) * LIMY; clampT(); S.tilted = true;
  };
  const fromPointer = e => { S.tx = (e.clientX / innerWidth - 0.5) * 2 * LIMX; S.ty = -(e.clientY / innerHeight - 0.5) * 2 * LIMY; clampT(); };
  const onDown = e => { S.dragging = true; fromPointer(e); };
  const onMove = e => { if (S.dragging || e.pointerType === "mouse") fromPointer(e); };
  const onUp = () => { S.dragging = false; };
  const onKey = e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { S.tx += k[0] * 1.2; S.ty += k[1] * 1.2; clampT(); } };
  addEventListener("deviceorientation", onTilt); canvas.addEventListener("pointerdown", onDown); addEventListener("pointermove", onMove); addEventListener("pointerup", onUp); addEventListener("keydown", onKey);

  const place = (obj, z) => { const a = Math.random() * 6.28, r = Math.random() * 3.6; obj.position.set(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.75, z); obj.visible = true; };
  const free = arr => arr.find(o => !o.visible);
  const resize = () => { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 80 : 68; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); };
  addEventListener("resize", resize); resize();

  const clock = new THREE.Clock();
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta()); S.t += dt;
    if (S.run) S.speed = Math.min(78, S.speed + dt * 1.2);
    S.boost = Math.max(0, S.boost - dt * 18); S.hitT = Math.max(0, S.hitT - dt);
    const v = (S.speed + S.boost + S.warp) * (S.hitT > 0 ? 0.55 : 1), dz = v * dt;
    // player
    const px = S.x, py = S.y; S.x += (S.tx - S.x) * Math.min(1, dt * 6); S.y += (S.ty - S.y) * Math.min(1, dt * 6);
    sleigh.position.set(S.x, S.y, 0); sleigh.rotation.z = -(S.x - px) / Math.max(dt, 0.001) * 0.04; sleigh.rotation.x = (S.y - py) / Math.max(dt, 0.001) * 0.03 + Math.sin(S.t * 6) * 0.02;
    sleigh.position.y += Math.sin(S.t * 5) * 0.05;
    sleigh.userData.flames.forEach(f => { f.scale.set(1, 0.8 + Math.random() * 0.5 + S.boost / 30, 1); });
    camera.position.set(S.x * 0.45, S.y * 0.45 + 2.6, 7.2 + (S.boost + S.warp * 0.2) / 30); camera.lookAt(S.x * 0.3, S.y * 0.3 + 0.7, -30);
    camera.position.x += (Math.random() - 0.5) * S.hitT * 0.6;
    // tunnel
    rings.forEach((m, i) => { m.position.z += dz; if (m.position.z > 6) m.position.z -= rings.length * 13; m.rotation.z += dt * 0.2 * (i % 2 ? 1 : -1); });
    grid.position.z += dz; if (grid.position.z > -120 + 10) grid.position.z -= 10;
    for (let i = 0; i < SN; i++) { sp[i * 3 + 2] += dz * 1.6; if (sp[i * 3 + 2] > 6) seedStar(i), sp[i * 3 + 2] = -200; }
    sg.attributes.position.needsUpdate = true;
    for (let k = 0; k < 2; k++) { tp.set([S.x + (k ? 0.45 : -0.45) + (Math.random() - 0.5) * 0.1, S.y - 0.05 + (Math.random() - 0.5) * 0.1, 1.4], ti * 3); tl[ti] = 1; ti = (ti + 1) % trailN; }
    for (let i = 0; i < trailN; i++) tp[i * 3 + 2] += dz * 0.5 + dt * 4;
    tg.attributes.position.needsUpdate = true;
    // spawning
    if (S.run) {
      if ((S.spawnG -= dt) <= 0) { const g = free(gifts); if (g) place(g, -170); S.spawnG = 1.5 + Math.random(); }
      if ((S.spawnI -= dt) <= 0) { const g = free(ices); if (g) place(g, -170); S.spawnI = 1.1 + Math.random() * 0.9 - Math.min(0.5, S.got * 0.05); }
      if ((S.spawnB -= dt) <= 0) { const g = free(boosts); if (g) place(g, -170); S.spawnB = 6 + Math.random() * 3; }
    }
    // gifts
    gifts.forEach(g => {
      if (!g.visible) return;
      g.position.z += dz; g.userData.box.rotation.y += dt * 2; g.userData.box.rotation.x = Math.sin(S.t * 2) * 0.3; g.userData.halo.scale.setScalar(1 + Math.sin(S.t * 6) * 0.06);
      if (Math.abs(g.position.z) < 1.6 && Math.hypot(g.position.x - S.x, g.position.y - S.y) < 1.9 && S.run) {
        g.visible = false; S.got++; hooks.onGift(S.got, NEED);
        if (S.got >= NEED) win();
      } else if (g.position.z > 8) g.visible = false;
    });
    ices.forEach(g => {
      if (!g.visible) return;
      g.position.z += dz; g.rotation.x += dt * 1.5; g.rotation.y += dt;
      if (Math.abs(g.position.z) < 0.9 && Math.hypot(g.position.x - S.x, g.position.y - S.y) < 1.15 && S.run && S.hitT <= 0) { S.hitT = 0.8; g.visible = false; hooks.onHit(); }
      else if (g.position.z > 8) g.visible = false;
    });
    boosts.forEach(m => {
      if (!m.visible) return;
      m.position.z += dz; m.rotation.z += dt * 2;
      if (Math.abs(m.position.z) < 1 && Math.hypot(m.position.x - S.x, m.position.y - S.y) < 1.9 && S.run) { m.visible = false; S.boost = 45; hooks.onBoost(); }
      else if (m.position.z > 8) m.visible = false;
    });
    hooks.onSpeed(Math.round(v * 95));
    composer.render();
  }
  function win() {
    S.run = false; hooks.onWarpStart && hooks.onWarpStart();
    [...gifts, ...ices, ...boosts].forEach(o => { o.visible = false; });
    const w = { v: 0, fov: camera.fov, b: 1 };
    window.gsap.to(w, { v: 380, fov: camera.fov + 35, b: 1.6, duration: 2, ease: "power2.in",
      onUpdate: () => { S.warp = w.v; camera.fov = w.fov; camera.updateProjectionMatrix(); bloom.strength = w.b; },
      onComplete: () => hooks.onWin() });
  }
  ctx = { S, gifts, stop() {
    cancelAnimationFrame(raf);
    removeEventListener("deviceorientation", onTilt); removeEventListener("pointermove", onMove); removeEventListener("pointerup", onUp); removeEventListener("keydown", onKey); removeEventListener("resize", resize);
    renderer.dispose(); canvas.remove();
  } };
  frame();
}

function stop() { if (ctx) { ctx.stop(); ctx = null; } }

window.Flight = { start, stop, NEED, peek: () => ctx };   // peek: read-only view for testing

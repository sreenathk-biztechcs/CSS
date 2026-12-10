/* The 3D North Pole behind the page: aurora sky, stars, snow, hills, pine trees, a glowing
   Christmas tree, a village, and the 3D gift. The camera glides to a new shot for each screen
   and follows the phone's tilt (or the mouse on a laptop). Exposes window.World. */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const canvas = document.getElementById("world");
const gsap = window.gsap;
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
} catch (e) {
  console.warn("3D not available, using the flat background", e);
}
if (renderer) build();

function build() {
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x2a1d5c, 0.016);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 600);
  const camPos = new THREE.Vector3(0, 3.4, 15), look = new THREE.Vector3(0, 3.2, -12);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hillY = (x, z) => (Math.sin(x * 0.08) * 1.3 + Math.cos(z * 0.07) * 1.1 + Math.sin((x + z) * 0.15) * 0.45) * smooth(7, 28, Math.hypot(x, z + 9));
  const uTime = { value: 0 };

  /* ---------- sky with a moving aurora ---------- */
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: uTime },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; uniform float t;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float h = vP.y;
        vec3 top = vec3(0.01, 0.015, 0.06), mid = vec3(0.07, 0.05, 0.2), hor = vec3(0.36, 0.14, 0.32);
        vec3 c = mix(hor, mid, smoothstep(-0.05, 0.22, h)); c = mix(c, top, smoothstep(0.22, 0.9, h));
        float ang = atan(vP.x, -vP.z);
        float wave = n2(vec2(ang * 2.2 + t * 0.04, t * 0.07));
        float y = 0.26 + wave * 0.16;
        float a = smoothstep(0.09, 0.0, abs(h - y)) * (0.45 + 0.55 * n2(vec2(ang * 14.0 + t * 0.35, h * 30.0)));
        a *= smoothstep(1.4, 0.3, abs(ang));
        vec3 aur = mix(vec3(0.05, 0.95, 0.55), vec3(0.55, 0.25, 0.95), smoothstep(0.2, 0.45, h) + 0.3 * n2(vec2(ang * 3.0, t * 0.1)));
        c += a * aur * 0.9;
        gl_FragColor = vec4(c, 1.0);
      }`
  })));

  /* ---------- stars ---------- */
  {
    const N = 1500, p = new Float32Array(N * 3), s = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(0.08 + Math.random() * 0.92), r = 350;
      p.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3); s[i] = Math.random();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("s", new THREE.BufferAttribute(s, 1));
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { t: uTime, d: { value: dpr } },
      vertexShader: "attribute float s; uniform float t, d; varying float a; void main(){ a = 0.35 + 0.65 * abs(sin(t * 1.3 + s * 60.0)); gl_PointSize = (1.2 + s * 2.6) * d; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying float a; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(1.0, 0.97, 0.9, a * smoothstep(0.5, 0.0, r)); }"
    })));
  }

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0x9fb6ff, 0x2c2060, 1.25));
  const moonLight = new THREE.DirectionalLight(0xd2e0ff, 1.8); moonLight.position.set(-30, 45, -25); scene.add(moonLight);
  const treeGlow = new THREE.PointLight(0xffb15c, 40, 26, 1.6); treeGlow.position.set(0, 4, -11); scene.add(treeGlow);

  /* ---------- snowy hills ---------- */
  {
    const g = new THREE.PlaneGeometry(420, 420, 180, 180); g.rotateX(-Math.PI / 2);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setY(i, hillY(pa.getX(i), pa.getZ(i)));
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf2f5ff, roughness: 0.82, metalness: 0.0 })));
    // glitter on the snow
    const N = 900, p = new Float32Array(N * 3), s = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 60, z = -40 + Math.random() * 52; p.set([x, hillY(x, z) + 0.03, z], i * 3); s[i] = Math.random(); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(p, 3)); gg.setAttribute("s", new THREE.BufferAttribute(s, 1));
    scene.add(new THREE.Points(gg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uTime, d: { value: dpr } },
      vertexShader: "attribute float s; uniform float t, d; varying float a; void main(){ a = pow(abs(sin(t * 2.0 + s * 80.0)), 12.0); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 3.0 * d * (20.0 / -mv.z); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "varying float a; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, a * smoothstep(0.5, 0.0, r)); }"
    })));
  }

  /* ---------- pine trees (instanced: 3 draw calls for the whole forest) ---------- */
  const greens = [], snows = [];
  [[1.6, 1.9, 1.0], [1.25, 1.7, 2.0], [0.85, 1.5, 2.95]].forEach(([r, h, y]) => {
    const c = new THREE.ConeGeometry(r, h, 8); c.translate(0, y, 0); greens.push(c);
    const sc = new THREE.ConeGeometry(r * 0.62, h * 0.42, 8); sc.translate(0, y + h * 0.3, 0); snows.push(sc);
  });
  const greenGeo = mergeGeometries(greens), snowGeo = mergeGeometries(snows), trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1, 7).translate(0, 0.5, 0);
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x1c5a3c, roughness: 0.9, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 1 });
  {
    const spots = [];
    while (spots.length < 80) {
      const x = (Math.random() - 0.5) * 90, z = -70 + Math.random() * 80;
      if (Math.abs(x) < 6.5 && z > -24) continue;
      spots.push([x, z, 0.7 + Math.random() * 1.1, Math.random() * Math.PI]);
    }
    const meshes = [[greenGeo, greenMat], [snowGeo, snowMat], [trunkGeo, trunkMat]].map(([g, m]) => new THREE.InstancedMesh(g, m, spots.length));
    const o = new THREE.Object3D();
    spots.forEach(([x, z, s, r], i) => { o.position.set(x, hillY(x, z) - 0.1, z); o.scale.setScalar(s); o.rotation.y = r; o.updateMatrix(); meshes.forEach(m => m.setMatrixAt(i, o.matrix)); });
    meshes.forEach(m => scene.add(m));
  }

  /* ---------- the big Christmas tree with twinkling lights and a star ---------- */
  const lights = [];
  {
    const T = new THREE.Group(); T.position.set(0, hillY(0, -14), -14); T.scale.setScalar(2.6); scene.add(T);
    T.add(new THREE.Mesh(greenGeo, greenMat), new THREE.Mesh(snowGeo, snowMat), new THREE.Mesh(trunkGeo, trunkMat));
    const N = 110, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
    const o = new THREE.Object3D(), palette = [[1.9, 0.25, 0.25], [1.9, 1.4, 0.3], [0.3, 1.9, 0.75], [0.4, 1.0, 2.0], [1.6, 0.5, 1.9]];
    for (let i = 0; i < N; i++) {
      const k = i / N, y = 0.9 + k * 2.7, r = 1.62 * (1 - k * 0.82), a = k * Math.PI * 2 * 7;
      o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix);
      const c = palette[i % palette.length]; lights.push({ c, ph: Math.random() * 6.28 }); bulbs.setColorAt(i, new THREE.Color(...c));
    }
    T.add(bulbs); T.userData.bulbs = bulbs;
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.16 : 0.38, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }).center(),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, 0.6), toneMapped: false }));
    star.position.y = 3.95; T.add(star); T.userData.star = star;
    scene.userData.tree = T;
  }

  /* ---------- village with glowing windows ---------- */
  {
    const wallMats = [0x7a3b2e, 0x5b2a86, 0x2e5b7a, 0x8a5a2e].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.6), toneMapped: false });
    for (let i = 0; i < 11; i++) {
      const x = -34 + i * 6.8 + (Math.random() - 0.5) * 2, z = -44 - Math.random() * 18, w = 2.6 + Math.random() * 2, h = 2 + Math.random() * 1.4;
      const H = new THREE.Group(); H.position.set(x, hillY(x, z), z); H.rotation.y = (Math.random() - 0.5) * 0.5; scene.add(H);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), wallMats[i % 4]); wall.position.y = h / 2; H.add(wall);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 1.3, 4), roofMat); roof.position.y = h + 0.65; roof.rotation.y = Math.PI / 4; H.add(roof);
      for (let k = 0; k < 2; k++) { const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.55), winMat); win.position.set(-w * 0.22 + k * w * 0.44, h * 0.55, w * 0.4 + 0.01); H.add(win); }
    }
  }

  /* ---------- falling snow with real depth ---------- */
  {
    const N = 2600, p = new Float32Array(N * 3), s = new Float32Array(N), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) { p.set([(Math.random() - 0.5) * 60, Math.random() * 30, -46 + Math.random() * 60], i * 3); s[i] = 0.6 + Math.random() * 1.4; ph[i] = Math.random() * 6.28; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("s", new THREE.BufferAttribute(s, 1)); g.setAttribute("ph", new THREE.BufferAttribute(ph, 1));
    const flakes = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: uTime, d: { value: dpr } },
      vertexShader: `attribute float s, ph; uniform float t, d; varying float a;
        void main(){ vec3 q = position; q.y = mod(q.y - t * (0.6 + s * 0.5), 30.0) - 1.0; q.x += sin(t * 0.7 + ph) * 0.7; q.z += cos(t * 0.5 + ph) * 0.4;
          vec4 mv = modelViewMatrix * vec4(q, 1.0); gl_PointSize = s * d * (58.0 / -mv.z); a = smoothstep(60.0, 8.0, -mv.z) * 0.9; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: "varying float a; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, a * smoothstep(0.5, 0.1, r)); }"
    }));
    flakes.frustumCulled = false; scene.add(flakes);
  }

  /* ---------- the 3D gift ---------- */
  const gift = new THREE.Group(); gift.position.set(0, hillY(0, -2), -2); gift.visible = false; scene.add(gift);
  const wrap = new THREE.MeshPhysicalMaterial({ color: 0xe0303f, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15, emissive: 0x4a0610, emissiveIntensity: 0.6 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 0.85, roughness: 0.25, emissive: 0x5a3a00, emissiveIntensity: 0.5 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.6, 1.3, 1.6, 4, 0.08), wrap); body.position.y = 0.65; gift.add(body);
  [[1.63, 1.32, 0.24], [0.24, 1.32, 1.63]].forEach(([x, y, z]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), gold); r.position.y = 0.65; gift.add(r); });
  const lid = new THREE.Group(); lid.position.y = 1.42; gift.add(lid);
  lid.add(new THREE.Mesh(new RoundedBoxGeometry(1.76, 0.32, 1.76, 4, 0.08), wrap));
  [[1.79, 0.34, 0.24], [0.24, 0.34, 1.79]].forEach(([x, y, z]) => lid.add(new THREE.Mesh(new THREE.BoxGeometry(x, y, z), gold)));
  [-1, 1].forEach(sd => { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 12, 32), gold); loop.position.set(sd * 0.28, 0.38, 0); loop.rotation.set(0, 0, sd * 0.6); lid.add(loop); });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), gold); knot.position.y = 0.24; lid.add(knot);
  const giftLight = new THREE.PointLight(0xffd27a, 0, 12, 1.5); giftLight.position.y = 1.5; gift.add(giftLight);
  const keyLight = new THREE.PointLight(0xffe2c0, 5, 9, 1.8); keyLight.position.set(2.2, 2.6, 2.2); gift.add(keyLight);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.45, 9, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.9), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.y = 6; gift.add(beam);
  const BN = 500, bp = new Float32Array(BN * 3), bv = [];
  const burstGeo = new THREE.BufferGeometry(); burstGeo.setAttribute("position", new THREE.BufferAttribute(bp, 3));
  const burst = new THREE.Points(burstGeo, new THREE.PointsMaterial({ size: 0.09, color: new THREE.Color(2, 1.6, 0.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  burst.frustumCulled = false; gift.add(burst);
  let burstOn = false;

  /* ---------- post-processing glow ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.45, 0.86);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  /* ---------- camera shots per screen ---------- */
  const SHOTS = {
    intro: [[0, 2.4, 7], [0, 5.6, -14]], g1: [[-2.6, 2.8, 8], [0, 6, -14]], g2: [[2.8, 2.6, 7.5], [0, 6.2, -14]],
    gift: [[0, 2.3, 4.3], [0, 1.15, -2]], hub: [[-1.4, 3.2, 9], [0, 6.4, -14]], final: [[0, 2.4, 11.5], [0, 9, -40]]
  };
  let active = true;
  function goto(id) {
    const s = SHOTS[id];
    active = !!s; canvas.style.visibility = s ? "visible" : "hidden";
    gift.visible = id === "gift";
    if (!s) return;
    const dur = first ? 0 : 2.4; first = false;
    gsap.to(camPos, { x: s[0][0], y: s[0][1], z: s[0][2], duration: dur, ease: "power2.inOut", overwrite: true });
    gsap.to(look, { x: s[1][0], y: s[1][1], z: s[1][2], duration: dur, ease: "power2.inOut", overwrite: true });
  }
  let first = true;

  /* ---------- tilt / mouse parallax ---------- */
  let tx = 0, ty = 0, ox = 0, oy = 0, shake = 0;
  addEventListener("deviceorientation", e => {
    if (e.gamma == null) return;
    tx = THREE.MathUtils.clamp(e.gamma / 30, -1, 1); ty = THREE.MathUtils.clamp((e.beta - 50) / 30, -1, 1);
  });
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2; } });

  /* ---------- gift API ---------- */
  const World = window.World = {
    ready: true, goto,
    async requestSensors() {
      for (const E of [window.DeviceOrientationEvent, window.DeviceMotionEvent]) {
        try { if (E && typeof E.requestPermission === "function") await E.requestPermission(); } catch (e) { /* the user said no: tilt just stays off */ }
      }
    },
    gift: {
      show() {
        gsap.set(lid.position, { x: 0, y: 1.42, z: 0 }); gsap.set(lid.rotation, { x: 0, y: 0, z: 0 }); gsap.set(gift.scale, { x: 0.01, y: 0.01, z: 0.01 });
        giftLight.intensity = 0; beam.material.opacity = 0; burst.material.opacity = 0; burstOn = false; gift.rotation.set(0, 0, 0);
        gsap.to(gift.scale, { x: 1, y: 1, z: 1, duration: 1.1, ease: "elastic.out(1, .45)", delay: 0.3 });
      },
      wobble(power = 1) {
        gsap.fromTo(gift.rotation, { z: 0.18 * power }, { z: 0, duration: 0.9, ease: "elastic.out(1.2, .25)" });
        gsap.fromTo(gift.scale, { y: 1 - 0.16 * power, x: 1 + 0.1 * power, z: 1 + 0.1 * power }, { y: 1, x: 1, z: 1, duration: 0.7, ease: "elastic.out(1.4, .3)" });
        gsap.fromTo(lid.position, { y: 1.42 + 0.25 * power }, { y: 1.42, duration: 0.5, ease: "bounce.out" });
        shake = 0.15 * power;
      },
      rumble() {
        gsap.to(giftLight, { intensity: 12, duration: 1.2, ease: "power2.in" });
        gsap.fromTo(gift.position, { x: -0.04 }, { x: 0.04, duration: 0.05, repeat: 23, yoyo: true, onComplete: () => { gift.position.x = 0; } });
      },
      open() {
        gsap.to(lid.position, { y: 9, x: 1.5, z: 1.5, duration: 1.4, ease: "power2.out" });
        gsap.to(lid.rotation, { x: 4.5, z: 6, duration: 1.4, ease: "power1.out" });
        gsap.fromTo(giftLight, { intensity: 40 }, { intensity: 1.5, duration: 2.4, ease: "power2.out" });
        gsap.fromTo(beam.material, { opacity: 0.45 }, { opacity: 0, duration: 3, ease: "power2.in" });
        gsap.fromTo(beam.scale, { x: 0.2, z: 0.2 }, { x: 1, z: 1, duration: 0.6, ease: "back.out(2)" });
        for (let i = 0; i < BN; i++) {
          bp.set([(Math.random() - 0.5) * 0.8, 1.4, (Math.random() - 0.5) * 0.8], i * 3);
          const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 6;
          bv[i] = [Math.cos(a) * v * 0.45, 4 + Math.random() * 7, Math.sin(a) * v * 0.45];
        }
        burstGeo.attributes.position.needsUpdate = true; burst.material.opacity = 1; burstOn = true;
        gsap.to(burst.material, { opacity: 0, duration: 2.2, delay: 0.5 });
        shake = 0.9; bloom.strength = 1.15; gsap.to(bloom, { strength: 0.7, duration: 1.6 });
      }
    }
  };

  /* ---------- loop ---------- */
  const clock = new THREE.Clock(); let slow = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (!active || document.hidden) return;
    const dt = Math.min(0.05, clock.getDelta()); uTime.value += dt;
    ox += (tx - ox) * 0.05; oy += (ty - oy) * 0.05; shake = Math.max(0, shake - dt * 1.6);
    const j = shake * 0.35;
    camera.position.set(camPos.x + ox * 1.8 + (Math.random() - 0.5) * j, camPos.y - oy * 0.9 + (Math.random() - 0.5) * j, camPos.z);
    camera.lookAt(look.x + ox * 0.7, look.y - oy * 0.35, look.z);
    const T = scene.userData.tree, bulbs = T.userData.bulbs, col = new THREE.Color();
    lights.forEach((l, i) => { const k = 0.25 + 0.75 * Math.max(0, Math.sin(uTime.value * 3 + l.ph)); bulbs.setColorAt(i, col.setRGB(l.c[0] * k, l.c[1] * k, l.c[2] * k)); });
    bulbs.instanceColor.needsUpdate = true;
    T.userData.star.rotation.y += dt * 0.8;
    treeGlow.intensity = 36 + Math.sin(uTime.value * 2.2) * 6;
    if (gift.visible) {
      gift.rotation.y += dt * 0.25;
      if (burstOn) {
        for (let i = 0; i < BN; i++) { const v = bv[i]; v[1] -= 6 * dt; bp[i * 3] += v[0] * dt; bp[i * 3 + 1] += v[1] * dt; bp[i * 3 + 2] += v[2] * dt; }
        burstGeo.attributes.position.needsUpdate = true;
      }
    }
    composer.render();
    // keep phones smooth: if frames are slow for a while, drop resolution and glow cost
    slow = dt > 0.045 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 90 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); composer.setPixelRatio(1); bloom.resolution.set(innerWidth / 2, innerHeight / 2); slow = 0; }
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 66 : 52; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
  }
  addEventListener("resize", resize); resize();
  document.body.classList.add("has3d");
  goto(window.__screen || "intro");
  frame();
  window.dispatchEvent(new Event("world-ready"));
}

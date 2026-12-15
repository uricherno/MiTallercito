import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// Estado que anima GSAP desde main.ts. La escena solo lo lee en cada frame.
// fy: a qué altura de la pantalla queda el punto que mira la cámara (0 arriba, 1 abajo).
export const view = { tx: -3.2, ty: 0.2, tz: 1.2, zoom: 0.92, yaw: Math.PI / 4, pitch: 0.6, fy: 0.5 };
export const world = {
  carX: -8.4,
  carIntro: 0,
  lift: 0,
  hood: 0,
  door: 1,
  lamps: 0,
  engine: 0,
  sparks: 0,
  headlights: 1,
  mechX: -5.4,
  mechZ: 2.5,
  chaos: 0,
};

const ORANGE = 0xf26a1b;
const LIFT_X = 1;
const LIFT_H = 1.7;

type Mat = THREE.Material;

function std(color: number, roughness = 0.8, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function box(w: number, h: number, d: number, mat: Mat, x: number, y: number, z: number, parent: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function glow(r: number, g: number, b: number) {
  // Materiales que superan 1.0 para que el bloom los agarre.
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
}

// Semilla fija: los repuestos siempre quedan iguales en cada visita.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function concreteTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#57534d";
  g.fillRect(0, 0, 512, 512);
  const r = rng(7);
  for (let i = 0; i < 12000; i++) {
    const light = r() > 0.5;
    g.fillStyle = light ? `rgba(255,240,220,${r() * 0.07})` : `rgba(0,0,0,${r() * 0.12})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
  }
  // Manchas de aceite
  for (let i = 0; i < 5; i++) {
    const x = r() * 512, y = r() * 512, rad = 20 + r() * 50;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, "rgba(10,8,6,0.35)");
    grd.addColorStop(1, "rgba(10,8,6,0)");
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.strokeStyle = "rgba(0,0,0,0.28)";
  g.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function signTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.font = '800 148px "Bricolage Grotesque Variable", system-ui, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "#ff7c3a";
  g.shadowBlur = 28;
  g.fillStyle = "#ffe2cc";
  g.fillText("Mi Tallercito", 512, 132);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function monitorTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#141a26";
  g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#f26a1b";
  g.fillRect(0, 0, 512, 52);
  g.fillStyle = "#fff";
  g.font = '700 28px "Bricolage Grotesque Variable", sans-serif';
  g.fillText("Orden 0142", 22, 36);
  g.fillStyle = "#c9cfdb";
  g.font = '500 22px "Bricolage Grotesque Variable", sans-serif';
  ["Gol Trend  AC 482 KD", "Km 128.430", "Ruido en distribución"].forEach((s, i) => g.fillText(s, 22, 100 + i * 40));
  g.fillStyle = "#2a3346";
  g.fillRect(22, 232, 300, 54);
  g.fillStyle = "#ffb27f";
  g.fillText("En diagnóstico", 40, 267);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color: 0xaab1bc,
    roughness: 0.28,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0e15, roughness: 0.04, metalness: 0.9, clearcoat: 1 });
  const dark = std(0x111317, 0.6, 0.3);

  // Perfil lateral con los pasos de rueda, extruido a lo ancho.
  const s = new THREE.Shape();
  s.moveTo(-2.12, 0.32);
  s.lineTo(-1.8, 0.32);
  s.absarc(-1.35, 0.36, 0.45, Math.PI, 0, true);
  s.lineTo(0.9, 0.32);
  s.absarc(1.35, 0.36, 0.45, Math.PI, 0, true);
  s.lineTo(2.12, 0.34);
  s.lineTo(2.18, 0.7);
  s.lineTo(2.05, 0.86);
  s.lineTo(0.95, 0.96);
  s.lineTo(0.38, 1.42);
  s.lineTo(-0.95, 1.45);
  s.lineTo(-1.72, 1.02);
  s.lineTo(-2.12, 0.98);
  s.lineTo(-2.18, 0.6);
  s.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(s, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 18,
  });
  bodyGeo.translate(0, 0, -0.88);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = body.receiveShadow = true;
  car.add(body);

  const gs = new THREE.Shape();
  gs.moveTo(0.86, 1.0);
  gs.lineTo(0.36, 1.36);
  gs.lineTo(-0.92, 1.39);
  gs.lineTo(-1.6, 1.03);
  gs.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(gs, { depth: 1.9, bevelEnabled: false });
  glassGeo.translate(0, 0, -0.95);
  car.add(new THREE.Mesh(glassGeo, glass));

  const slab = (a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len * 0.9, 0.03, 1.5), glass);
    m.position.set((a[0] + b[0]) / 2 + nx * 0.07, (a[1] + b[1]) / 2 + ny * 0.07, 0);
    m.rotation.z = Math.atan2(dy, dx);
    car.add(m);
  };
  slab([0.95, 0.96], [0.38, 1.42]);
  slab([-0.95, 1.45], [-1.72, 1.02]);

  // Capot con bisagra del lado del parabrisas.
  const hood = new THREE.Group();
  hood.position.set(0.95, 1.0, 0);
  const hoodPanel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 1.66), paint);
  hoodPanel.position.set(0.575, 0, 0);
  hoodPanel.castShadow = true;
  hood.add(hoodPanel);
  car.add(hood);

  const engineMat = std(0x2a2d33, 0.5, 0.6, { emissive: new THREE.Color(ORANGE), emissiveIntensity: 0 });
  box(0.9, 0.3, 1.2, engineMat, 1.5, 0.84, 0, car);

  box(0.05, 0.22, 1.0, dark, 2.2, 0.5, 0, car);
  const head = glow(3, 2.9, 2.6);
  const tail = glow(2.4, 0.15, 0.1);
  for (const z of [-0.6, 0.6]) {
    box(0.06, 0.13, 0.34, head, 2.17, 0.68, z, car);
    box(0.06, 0.12, 0.3, tail, -2.17, 0.82, z, car);
  }

  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 28);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 6);
  rimGeo.rotateX(Math.PI / 2);
  const tireMat = std(0x0d0d0f, 0.9);
  const rimMat = std(0xc9ccd2, 0.25, 0.9);
  const wheels: THREE.Group[] = [];
  for (const x of [-1.35, 1.35]) {
    for (const z of [-0.8, 0.8]) {
      const w = new THREE.Group();
      w.position.set(x, 0.36, z);
      const t = new THREE.Mesh(tireGeo, tireMat);
      t.castShadow = true;
      w.add(t, new THREE.Mesh(rimGeo, rimMat));
      car.add(w);
      wheels.push(w);
    }
  }

  const beam = new THREE.SpotLight(0xfff1d6, 45, 18, 0.45, 0.6, 1.2);
  beam.position.set(2.1, 0.7, 0);
  beam.target.position.set(9, 0, 0);
  car.add(beam, beam.target);

  return { car, hood, engineMat, wheels, beam, headMat: head };
}

function buildMechanic() {
  const g = new THREE.Group();
  const suit = std(ORANGE, 0.7);
  const navy = std(0x1e2a44, 0.8);
  const skin = std(0xc68b63, 0.7);
  const legs: THREE.Group[] = [];
  for (const x of [-0.12, 0.12]) {
    const p = new THREE.Group();
    p.position.set(x, 0.82, 0);
    box(0.17, 0.8, 0.2, navy, 0, -0.4, 0, p);
    g.add(p);
    legs.push(p);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.45, 4, 12), suit);
  torso.position.y = 1.18;
  torso.castShadow = true;
  g.add(torso);
  const arms: THREE.Group[] = [];
  for (const x of [-0.33, 0.33]) {
    const p = new THREE.Group();
    p.position.set(x, 1.48, 0);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 4, 8), suit);
    a.position.y = -0.3;
    a.castShadow = true;
    p.add(a);
    g.add(p);
    arms.push(p);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), skin);
  head.position.y = 1.72;
  head.castShadow = true;
  g.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 20), navy);
  cap.position.set(0, 1.84, 0);
  g.add(cap);
  box(0.3, 0.03, 0.16, navy, 0, 1.81, 0.14, g);
  return { g, legs, arms };
}

export const HOTSPOTS = [
  { id: "entrada", pos: new THREE.Vector3(-8, 2.3, 2.4) },
  { id: "recepcion", pos: new THREE.Vector3(-5.2, 2.1, 3.6) },
  { id: "elevador", pos: new THREE.Vector3(1, 3.8, 1.5) },
  { id: "equipo", pos: new THREE.Vector3(-4.4, 3.4, -5.7) },
  { id: "repuestos", pos: new THREE.Vector3(5.5, 3.3, -5.4) },
];

export function createScene(canvas: HTMLCanvasElement) {
  const mobile = window.matchMedia("(max-width: 820px)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e15);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);

  // Luz ambiente nocturna + luna fría que proyecta sombras.
  scene.add(new THREE.HemisphereLight(0x6f80aa, 0x2a1c12, 0.55));
  const moon = new THREE.DirectionalLight(0xbfd0ff, 0.55);
  moon.position.set(8, 16, 10);
  moon.castShadow = true;
  moon.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  const sc = moon.shadow.camera;
  sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.far = 60;
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.02;
  scene.add(moon);

  // ---------- Exterior ----------
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), std(0x15171c, 0.95));
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.y = -0.02;
  asphalt.receiveShadow = true;
  scene.add(asphalt);
  box(9, 0.04, 4.2, std(0x2b2c30, 0.9), -12.6, 0, 0, scene);
  const lineMat = std(0xd8c9a8, 0.8);
  for (let i = 0; i < 6; i++) box(1.1, 0.02, 0.12, lineMat, -22 + i * 3.2, 0.01, 4.6, scene);

  const pole = std(0x23262c, 0.5, 0.6);
  box(0.16, 5, 0.16, pole, -13, 2.5, 4.4, scene);
  box(1.2, 0.12, 0.3, pole, -12.5, 5, 4.4, scene);
  box(0.5, 0.06, 0.22, glow(3, 1.8, 0.8), -12.1, 4.93, 4.4, scene);
  const street = new THREE.PointLight(0xffa24a, 40, 16, 1.6);
  street.position.set(-12.1, 4.6, 4.4);
  scene.add(street);

  // ---------- Taller ----------
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 12), new THREE.MeshStandardMaterial({ map: concreteTexture(), roughness: 0.85 }));
  floor.position.set(0, -0.1, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  const yellow = std(0xe8b52a, 0.6);
  const bay = { x0: LIFT_X - 2.8, x1: LIFT_X + 2.8, z0: -2.4, z1: 2.4 };
  box(bay.x1 - bay.x0, 0.01, 0.09, yellow, LIFT_X, 0.005, bay.z0, scene);
  box(bay.x1 - bay.x0, 0.01, 0.09, yellow, LIFT_X, 0.005, bay.z1, scene);
  box(0.09, 0.01, bay.z1 - bay.z0, yellow, bay.x1, 0.005, 0, scene);

  const H = 4.2;
  const wall = std(0x6d645b, 0.92);
  const wallTop = std(0x9a8f82, 0.9);
  box(16.3, H, 0.3, wall, 0.0, H / 2, -6.15, scene);
  box(16.3, 0.04, 0.32, wallTop, 0, H + 0.02, -6.15, scene);
  // Pared izquierda con el portón.
  const doorHalf = 1.9, doorH = 2.9;
  const zA = (-6.3 + -doorHalf) / 2, lenA = -doorHalf + 6.3;
  const zB = (doorHalf + 6) / 2, lenB = 6 - doorHalf;
  box(0.3, H, lenA, wall, -8.15, H / 2, zA, scene);
  box(0.3, H, lenB, wall, -8.15, H / 2, zB, scene);
  box(0.3, H - doorH, doorHalf * 2, wall, -8.15, doorH + (H - doorH) / 2, 0, scene);
  box(0.32, 0.04, 12.3, wallTop, -8.15, H + 0.02, -0.15, scene);
  // Franja naranja de marca a la altura de la cintura.
  const band = std(ORANGE, 0.55);
  box(16, 0.22, 0.03, band, 0.15, 1.1, -5.99, scene);
  box(0.03, 0.22, lenA, band, -7.99, 1.1, zA, scene);
  box(0.03, 0.22, lenB, band, -7.99, 1.1, zB, scene);

  const doorMat = std(0x3d4350, 0.6, 0.5);
  const door = box(0.12, doorH, doorHalf * 2, doorMat, -8.15, doorH / 2, 0, scene);
  for (let i = 0; i < 8; i++) box(0.02, 0.03, doorHalf * 2, std(0x2b3039, 0.7), 0.07, -doorH / 2 + 0.36 * (i + 0.5), 0, door);

  const signTex = signTexture();
  const monTex = monitorTexture();
  // Redibujar los carteles cuando cargue la tipografía.
  document.fonts.load('800 100px "Bricolage Grotesque Variable"').then(() => {
    signTex.image = signTexture().image;
    monTex.image = monitorTexture().image;
    signTex.needsUpdate = monTex.needsUpdate = true;
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) }));
  sign.position.set(1.2, 3.35, -5.98);
  scene.add(sign);

  // Elevador de dos columnas.
  const liftMat = std(ORANGE, 0.45, 0.3);
  const steel = std(0x8f949c, 0.35, 0.85);
  for (const z of [-1.55, 1.55]) {
    box(0.34, 3.5, 0.34, liftMat, LIFT_X, 1.75, z, scene);
    box(0.7, 0.06, 0.7, steel, LIFT_X, 0.03, z, scene);
  }
  box(0.2, 0.18, 3.44, liftMat, LIFT_X, 3.55, 0, scene);
  const carriage = new THREE.Group();
  scene.add(carriage);
  for (const z of [-1, 1]) {
    for (const x of [-0.85, 0.85]) {
      const arm = box(0.12, 0.08, 1.0, steel, LIFT_X + x * 0.75, 0.16, z * 1.05, carriage);
      arm.rotation.y = -Math.sign(x * z) * 0.35;
      box(0.18, 0.06, 0.18, std(0x111111, 0.9), LIFT_X + x * 0.95, 0.23, z * 0.62, carriage);
    }
  }

  // Recepción
  const wood = std(0x3a2d24, 0.7);
  box(2.5, 1.0, 0.9, wood, -5.2, 0.5, 3.7, scene);
  box(2.5, 0.12, 0.02, band, -5.2, 0.78, 4.16, scene);
  box(2.6, 0.06, 1.0, std(0x23262c, 0.5), -5.2, 1.03, 3.7, scene);
  const monitor = new THREE.Group();
  monitor.position.set(-5.4, 1.06, 3.55);
  monitor.rotation.y = 0.55;
  box(0.08, 0.35, 0.08, std(0x1b1d22, 0.5), 0, 0.17, -0.05, monitor);
  box(1.0, 0.64, 0.05, std(0x1b1d22, 0.5), 0, 0.62, -0.03, monitor);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.56), new THREE.MeshBasicMaterial({ map: monTex, toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4) }));
  screen.position.set(0, 0.62, 0.0);
  monitor.add(screen);
  scene.add(monitor);

  // Desorden de un taller sin sistema: papeles, cuaderno y notas pegadas.
  const chaos = new THREE.Group();
  chaos.visible = false;
  scene.add(chaos);
  const paper = std(0xeeeae2, 0.9);
  const pr = rng(99);
  for (let i = 0; i < 16; i++) {
    const onDesk = i < 7;
    const p = box(0.32, 0.012, 0.44, paper, onDesk ? -5.9 + pr() * 1.6 : -6.8 + pr() * 6.5, onDesk ? 1.07 + i * 0.008 : 0.012, onDesk ? 3.35 + pr() * 0.55 : 0.4 + pr() * 5, chaos);
    p.rotation.y = pr() * Math.PI;
  }
  box(0.5, 0.07, 0.36, std(0x8a2b1f, 0.8), -4.5, 1.1, 3.7, chaos);
  const note = std(0xf2d14b, 0.8);
  for (let i = 0; i < 10; i++) {
    const n = box(0.2, 0.2, 0.012, note, -6.4 + pr() * 4, 1.6 + pr() * 1.4, -5.93, chaos);
    n.rotation.z = (pr() - 0.5) * 0.5;
  }

  // Herramientas
  box(4.4, 1.9, 0.05, std(0x77593d, 0.85), -4.4, 2.35, -5.97, scene);
  const toolMat = std(0x9aa0a8, 0.3, 0.85);
  const r = rng(42);
  for (let i = 0; i < 14; i++) {
    const t = box(0.08, 0.35 + r() * 0.45, 0.04, toolMat, -6.3 + i * 0.28, 2.3 + (r() - 0.5) * 0.6, -5.92, scene);
    t.rotation.z = (r() - 0.5) * 0.5;
  }
  const red = std(0xb3261e, 0.45, 0.35);
  box(1.7, 1.15, 0.7, red, -4.3, 0.6, -5.55, scene);
  for (let i = 0; i < 5; i++) box(1.5, 0.02, 0.02, std(0x1a1a1a, 0.6), -4.3, 0.2 + i * 0.2, -5.19, scene);

  // Estantería de repuestos
  const rack = std(0x2f3440, 0.6, 0.4);
  for (const x of [3.5, 7.5]) for (const z of [-5.9, -5.25]) box(0.07, 3.1, 0.07, rack, x, 1.55, z, scene);
  const kraft = std(0xb48a5a, 0.85);
  const boxColors = [kraft, kraft, std(ORANGE, 0.6), std(0x3a4660, 0.7), kraft];
  for (let level = 0; level < 4; level++) {
    const y = 0.25 + level * 0.85;
    box(4.05, 0.05, 0.72, rack, 5.5, y, -5.57, scene);
    let x = 3.65;
    while (x < 7.2) {
      const w = 0.35 + r() * 0.45;
      if (x + w > 7.4) break;
      const h = 0.25 + r() * 0.4;
      box(w * 0.92, h, 0.55, boxColors[Math.floor(r() * boxColors.length)], x + w / 2, y + 0.025 + h / 2, -5.57, scene);
      x += w + 0.04;
    }
  }

  // Cubiertas y tambores
  const tire = std(0x121214, 0.95);
  const torus = new THREE.TorusGeometry(0.36, 0.15, 12, 28);
  torus.rotateX(Math.PI / 2);
  const stacks: [number, number, number][] = [[6.6, 4.2, 4], [5.7, 4.9, 3], [6.9, 3.2, 2]];
  for (const [x, z, n] of stacks) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(torus, tire);
      m.position.set(x, 0.15 + i * 0.3, z);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    }
  }
  const drumGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.95, 22);
  [[7.2, -1.6, 0x2c5a8a], [7.2, -0.85, 0x9a2a20], [6.5, -1.3, 0x2c5a8a]].forEach(([x, z, c]) => {
    const d = new THREE.Mesh(drumGeo, std(c, 0.5, 0.4));
    d.position.set(x, 0.475, z);
    d.castShadow = d.receiveShadow = true;
    scene.add(d);
  });

  // Lámparas colgantes
  const lampLights: THREE.PointLight[] = [];
  const bulbMat = glow(0, 0, 0);
  const shadeMat = std(0x1c1f25, 0.4, 0.7, { side: THREE.DoubleSide });
  const cordMat = std(0x111111, 0.9);
  const lampSpots: [number, number, number][] = [[-0.6, 4.7, 0], [2.6, 4.7, 0], [-5.2, 4.3, 3.6], [-4.2, 4.4, -4], [5.4, 4.4, -4]];
  for (const [x, y, z] of lampSpots) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.36, 28, 1, true), shadeMat);
    shade.position.set(x, y, z);
    scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), bulbMat);
    bulb.position.set(x, y - 0.16, z);
    scene.add(bulb);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3), cordMat);
    cord.position.set(x, y + 1.6, z);
    scene.add(cord);
    const l = new THREE.PointLight(0xffb36b, 0, 12, 1.35);
    l.position.set(x, y - 0.4, z);
    scene.add(l);
    lampLights.push(l);
  }

  const { car, hood, engineMat, wheels, beam, headMat } = buildCar();
  scene.add(car);
  const mech = buildMechanic();
  mech.g.position.set(world.mechX, 0, world.mechZ);
  scene.add(mech.g);

  // Chispas del trabajo
  const SPARKS = 140;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkVel = new Float32Array(SPARKS * 3);
  const sparkLife = new Float32Array(SPARKS);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({ color: new THREE.Color(3, 1.6, 0.5), size: mobile ? 3 : 4, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);
  const sparkOrigin = new THREE.Vector3();

  // ---------- Postproceso ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.45, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let dragYaw = 0;
  let dragTarget = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
  }
  window.addEventListener("resize", resize);
  resize();

  const clock = new THREE.Clock();
  let prevCarX = world.carX;
  let prevMech = new THREE.Vector2(world.mechX, world.mechZ);
  let walk = 0;
  const target = new THREE.Vector3();

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // Cámara isométrica
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;
    dragYaw += (dragTarget - dragYaw) * 0.08;
    const aspect = window.innerWidth / window.innerHeight;
    // En celular el ancho visible manda: el taller entra a lo ancho de la pantalla.
    const base = aspect < 1 ? 19 / aspect : 14;
    const fh = base / view.zoom;
    camera.left = (-fh * aspect) / 2;
    camera.right = (fh * aspect) / 2;
    camera.top = fh * view.fy;
    camera.bottom = -fh * (1 - view.fy);
    const yaw = view.yaw + dragYaw + pointer.sx * 0.05;
    const pitch = view.pitch - pointer.sy * 0.03;
    target.set(view.tx, view.ty, view.tz);
    camera.position.set(
      target.x + 40 * Math.cos(pitch) * Math.sin(yaw),
      target.y + 40 * Math.sin(pitch),
      target.z + 40 * Math.cos(pitch) * Math.cos(yaw),
    );
    camera.lookAt(target);
    camera.updateProjectionMatrix();

    // Auto
    const carX = world.carX + world.carIntro;
    const onLift = Math.max(0, 1 - Math.abs(carX - LIFT_X) / 0.6);
    car.position.set(carX, world.lift * LIFT_H * onLift, 0);
    carriage.position.y = world.lift * LIFT_H;
    const dx = carX - prevCarX;
    prevCarX = carX;
    for (const w of wheels) w.rotation.z -= dx / 0.36;
    hood.rotation.z = -0.09 + world.hood * 1.0;
    engineMat.emissiveIntensity = world.engine * (0.9 + 0.6 * Math.sin(t * 5));
    beam.intensity = 45 * world.headlights;
    headMat.color.setRGB(0.4 + 2.6 * world.headlights, 0.4 + 2.5 * world.headlights, 0.4 + 2.2 * world.headlights);

    chaos.visible = world.chaos > 0.5;
    door.scale.y = Math.max(0.02, 1 - world.door);
    door.position.y = doorH - (doorH * door.scale.y) / 2;

    // Lámparas con titileo al encender
    const flick = world.lamps < 1 ? 0.6 + 0.4 * Math.sin(t * 40) * Math.sin(t * 17) : 1;
    for (const l of lampLights) l.intensity = 22 * world.lamps * flick;
    bulbMat.color.setRGB(3.2 * world.lamps * flick, 2.2 * world.lamps * flick, 1.1 * world.lamps * flick);

    // Mecánico: camina hacia donde lo mande el guion
    const mx = world.mechX, mz = world.mechZ;
    const mv = Math.hypot(mx - prevMech.x, mz - prevMech.y);
    if (mv > 0.0005) mech.g.rotation.y = Math.atan2(mx - prevMech.x, mz - prevMech.y);
    walk += mv * 7;
    const swing = Math.min(mv * 60, 1) * Math.sin(walk);
    mech.legs[0].rotation.x = swing * 0.6;
    mech.legs[1].rotation.x = -swing * 0.6;
    mech.arms[0].rotation.x = -swing * 0.5;
    mech.arms[1].rotation.x = swing * 0.5 + (world.sparks > 0.05 ? -1.2 : 0);
    mech.g.position.set(mx, Math.abs(swing) * 0.04, mz);
    prevMech.set(mx, mz);

    // Chispas
    sparkOrigin.set(1.6, 1.05, 0.2).add(car.position);
    for (let i = 0; i < SPARKS; i++) {
      const k = i * 3;
      sparkLife[i] -= dt;
      if (sparkLife[i] <= 0) {
        if (world.sparks > 0.02 && Math.random() < world.sparks * 0.5) {
          sparkPos[k] = sparkOrigin.x; sparkPos[k + 1] = sparkOrigin.y; sparkPos[k + 2] = sparkOrigin.z;
          sparkVel[k] = (Math.random() - 0.3) * 3;
          sparkVel[k + 1] = Math.random() * 3.2;
          sparkVel[k + 2] = (Math.random() - 0.5) * 3;
          sparkLife[i] = 0.4 + Math.random() * 0.6;
        } else {
          sparkPos[k + 1] = -100;
        }
      } else {
        sparkVel[k + 1] -= 9.8 * dt;
        sparkPos[k] += sparkVel[k] * dt;
        sparkPos[k + 1] = Math.max(0.02, sparkPos[k + 1] + sparkVel[k + 1] * dt);
        sparkPos[k + 2] += sparkVel[k + 2] * dt;
      }
    }
    sparkGeo.attributes.position.needsUpdate = true;

    composer.render();
  }

  renderer.setAnimationLoop(frame);

  const v = new THREE.Vector3();
  return {
    project(p: THREE.Vector3) {
      v.copy(p).project(camera);
      return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
    },
    carPos() {
      return car.position;
    },
    setPointer(x: number, y: number) {
      pointer.x = x;
      pointer.y = y;
    },
    drag(dx: number) {
      dragTarget = THREE.MathUtils.clamp(dragTarget + dx * 0.006, -0.9, 0.9);
    },
  };
}

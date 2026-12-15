import "@fontsource-variable/bricolage-grotesque";
import "@phosphor-icons/web/regular";
import "@phosphor-icons/web/fill";
import "lenis/dist/lenis.css";
import "./style.css";
import * as THREE from "three";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createScene, view, world, HOTSPOTS } from "./scene";
import { LINKS, TESTIMONIOS, TESTIMONIOS_DE_EJEMPLO } from "./config";
import { initDemo, openDemo } from "./demo";

gsap.registerPlugin(ScrollTrigger);

const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => Array.from(root.querySelectorAll(s)) as T[];
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = () => window.innerWidth <= 820;
// El diseño de celular y el de compu usan cámaras y guiones distintos:
// si se cruza el corte (por ejemplo al girar una tablet), se recarga.
const MOBILE = isMobile();
window.matchMedia("(max-width: 820px)").addEventListener("change", () => location.reload());
document.documentElement.classList.toggle("is-mobile", MOBILE);

initDemo();
for (const a of $$<HTMLAnchorElement>("[data-link]")) {
  if (a.dataset.link === "demo") {
    a.href = "#demo";
    a.addEventListener("click", (e) => {
      e.preventDefault();
      openDemo();
    });
  } else a.href = LINKS[a.dataset.link as keyof typeof LINKS];
}

// ---------- Testimonios ----------
$("[data-voices]").innerHTML = TESTIMONIOS.map(
  (t) => `<figure class="voice"><i class="ph-fill ph-quotes"></i><blockquote>${t.texto}</blockquote><figcaption><b>${t.nombre}</b><span>${t.taller}</span></figcaption></figure>`,
).join("");
$("[data-sample-note]").hidden = !TESTIMONIOS_DE_EJEMPLO;

// ---------- Scroll suave ----------
let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis!.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollToEl = (el: Element) => (lenis ? lenis.scrollTo(el as HTMLElement, { duration: 1.6 }) : el.scrollIntoView());
for (const a of $$<HTMLAnchorElement>('a[href^="#"]')) {
  a.addEventListener("click", (e) => {
    const href = a.getAttribute("href")!;
    const el = href.length > 1 ? document.querySelector(href) : null;
    if (el) {
      e.preventDefault();
      scrollToEl(el);
    }
  });
}

// ---------- Texto que entra palabra por palabra ----------
for (const el of $$(".split")) {
  const parts = el.innerHTML.split(/(<br\s*\/?>)/);
  el.innerHTML = parts
    .map((p) => (p.startsWith("<br") ? p : p.split(/\s+/).filter(Boolean).map((w) => `<span class="w"><span>${w}</span></span>`).join(" ")))
    .join("");
}
function reveal(root: Element) {
  if (reduce) return;
  gsap.fromTo(root.querySelectorAll(".w > span"), { yPercent: 115 }, { yPercent: 0, duration: 0.95, stagger: 0.045, ease: "power4.out", overwrite: true });
  gsap.fromTo(
    root.querySelectorAll(":scope > div > p, :scope > article > p, .hero__ctas, .toggle, .voice, .app"),
    { y: 28, opacity: 0, filter: "blur(6px)" },
    { y: 0, opacity: 1, filter: "blur(0px)", duration: 1, delay: 0.25, stagger: 0.08, ease: "power3.out", overwrite: true },
  );
}

// ---------- Escena ----------
const scene = createScene($<HTMLCanvasElement>("#scene"));
if (MOBILE) Object.assign(view, { tx: -1.2, ty: 0.6, tz: 0.6, zoom: 1.0, fy: 0.36 });
const ui = { hot: 1 };

window.addEventListener("pointermove", (e) => {
  scene.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
});
let dragging = false;
let lastX = 0;
$("#scene").addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse") return;
  dragging = true;
  lastX = e.clientX;
  document.body.classList.add("is-dragging");
});
window.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  scene.drag(e.clientX - lastX);
  lastX = e.clientX;
});
window.addEventListener("pointerup", () => {
  dragging = false;
  document.body.classList.remove("is-dragging");
});

// ---------- Puntos del inicio ----------
const INFO: Record<string, { title: string; text: string; go: number | null }> = {
  entrada: { title: "El portón", text: "Por acá entran los autos. Cada uno queda con su orden, su historial y sus fotos.", go: 1 },
  recepcion: { title: "Recepción", text: "Clientes, autos y turnos online. La gente saca turno sola, en los horarios que vos definís.", go: 0 },
  elevador: { title: "El elevador", text: "Diagnóstico y presupuesto con tu lista de precios. Sale en PDF o por WhatsApp.", go: 3 },
  equipo: { title: "Tu equipo", text: "Dueño, recepción y mecánico. Cada uno ve y hace solo lo que le corresponde.", go: null },
  repuestos: { title: "Repuestos", text: "Subís tu Excel de precios y la app lleva el stock por vos.", go: 5 },
};
const hotWrap = $("[data-hotspots]");
const popover = $("[data-popover]");
const chapters = $$("[data-chapter]");
let popGo: number | null = null;
const hotEls = HOTSPOTS.map((h, i) => {
  const b = document.createElement("button");
  b.className = "hotspot";
  b.style.setProperty("--i", String(i));
  b.innerHTML = `<i class="ph ph-arrow-${i % 2 ? "left" : "right"}"></i><span>${INFO[h.id].title}</span>`;
  b.setAttribute("aria-label", INFO[h.id].title);
  b.addEventListener("click", () => {
    const info = INFO[h.id];
    $("[data-popover-title]").textContent = info.title;
    $("[data-popover-text]").textContent = info.text;
    popGo = info.go;
    $("[data-popover-go]").hidden = info.go === null;
    const p = scene.project(h.pos);
    popover.hidden = false;
    const w = popover.offsetWidth, hh = popover.offsetHeight;
    popover.style.left = `${Math.min(window.innerWidth - w - 16, Math.max(16, p.x - w / 2))}px`;
    popover.style.top = `${Math.min(window.innerHeight - hh - 16, Math.max(80, p.y + 30))}px`;
    if (!reduce) gsap.fromTo(popover, { opacity: 0, y: 10, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "power3.out" });
  });
  hotWrap.appendChild(b);
  return b;
});
$("[data-popover-close]").addEventListener("click", () => (popover.hidden = true));
$("[data-popover-go]").addEventListener("click", () => {
  popover.hidden = true;
  if (popGo !== null) scrollToEl(chapters[popGo]);
});

// ---------- Pantallas del sistema ancladas al 3D ----------
const carV = new THREE.Vector3();
const fixed = (x: number, y: number, z: number) => {
  const v = new THREE.Vector3(x, y, z);
  return () => v;
};
const ANCHORS: Record<string, () => THREE.Vector3> = {
  door: fixed(-8.1, 3.1, 0),
  desk: fixed(-5.2, 2.0, 3.6),
  lift: fixed(1, 4.4, 0),
  shelves: fixed(5.5, 3.4, -5.5),
  tools: fixed(-4.4, 3.5, -5.8),
  car: () => carV.copy(scene.carPos()).setY(scene.carPos().y + 1.7),
};
const cards = $$(".card");
const bubbles = $$(".bubble");
let chapter = -1;
let exploring = false;
let mode: "sin" | "con" = "sin";

function cardVisible(c: HTMLElement) {
  if (exploring) return mode === "con" && c.hasAttribute("data-explore");
  // En celular, el momento de aprobar lo cuenta el teléfono del cliente.
  if (MOBILE && chapter === 4) return false;
  return c.dataset.ch !== undefined && Number(c.dataset.ch) === chapter;
}
function refreshOverlays() {
  $("[data-cards]").classList.toggle("is-compact", exploring);
  for (const c of cards) c.classList.toggle("is-on", cardVisible(c));
  for (const b of bubbles) b.classList.toggle("is-on", exploring && mode === "sin");
}
function place(el: HTMLElement, anchor: string, gap: number) {
  const p = scene.project(ANCHORS[anchor]());
  const w = el.offsetWidth, h = el.offsetHeight;
  // Celular: la pantalla del sistema va arriba, centrada y grande, con una línea hasta su lugar.
  if (MOBILE && !exploring && el.classList.contains("card")) {
    const x = (window.innerWidth - w) / 2, y = 66;
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.setProperty("--tail", `${Math.min(w - 16, Math.max(16, p.x - x))}px`);
    el.style.setProperty("--tailH", `${Math.max(0, p.y - (y + h) - 6)}px`);
    return;
  }
  const x = Math.min(window.innerWidth - w - 12, Math.max(12, p.x - w / 2));
  const y = Math.min(window.innerHeight - h - 12, Math.max(80, p.y - h - gap));
  el.style.transform = `translate(${x}px, ${y}px)`;
  el.style.setProperty("--tail", `${Math.min(w - 16, Math.max(16, p.x - x))}px`);
}

gsap.ticker.add(() => {
  hotWrap.style.opacity = String(ui.hot);
  hotWrap.style.pointerEvents = ui.hot > 0.5 ? "auto" : "none";
  if (ui.hot < 0.2) popover.hidden = true;
  HOTSPOTS.forEach((h, i) => {
    const p = scene.project(h.pos);
    hotEls[i].style.transform = `translate(${p.x}px, ${p.y}px)`;
  });
  for (const c of cards) {
    if (c.classList.contains("is-on")) place(c, (exploring && c.dataset.exploreAnchor) || c.dataset.anchor!, 30);
  }
  // En celular las preguntas del cuaderno se apilan como notificaciones, sin taparse.
  let by = 66;
  for (const b of bubbles) {
    if (!b.classList.contains("is-on")) continue;
    if (MOBILE) {
      b.style.transform = `translate(${(window.innerWidth - b.offsetWidth) / 2}px, ${by}px)`;
      by += b.offsetHeight + 6;
    } else place(b, b.dataset.anchor!, 16);
  }
});

// ---------- Con cuaderno / con Mi Tallercito ----------
const toggles = $$<HTMLButtonElement>("[data-mode]");
function setMode(m: "sin" | "con") {
  mode = m;
  toggles.forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.mode === m)));
  $("[data-hint]").innerHTML =
    m === "sin"
      ? "Tocá <b>Con Mi Tallercito</b> para ordenar el taller. Arrastrá para girarlo."
      : "Cada cosa en su lugar: turnos, presupuestos, stock y equipo, a la vista.";
  if (exploring) {
    world.chaos = m === "sin" ? 1 : 0;
    if (m === "con" && !reduce) gsap.fromTo(world, { lamps: 1.6 }, { lamps: 1, duration: 1.2, ease: "power2.out" });
  }
  refreshOverlays();
}
toggles.forEach((t) => t.addEventListener("click", () => setMode(t.dataset.mode as "sin" | "con")));

// ---------- El celular del cliente ----------
const phone = $("[data-phone]");
const steps = $$("[data-steps] li");
const quote = $("[data-quote]");
const ok = $("[data-ok]");
let accepted = false;
function setStep(n: number) {
  steps.forEach((li, i) => {
    li.classList.toggle("is-done", i < n);
    li.classList.toggle("is-now", i === n);
  });
}
function phoneFor(ch: number) {
  const show = isMobile() ? ch === 4 : ch >= 2 && ch <= 7;
  phone.classList.toggle("is-on", show);
  quote.hidden = ch !== 4 || accepted;
  ok.hidden = !(ch === 4 && accepted);
  const map = [0, 0, 0, 1, accepted ? 3 : 2, 4, 5, 5];
  if (ch >= 0) setStep(map[ch]);
}
$("[data-accept]").addEventListener("click", () => {
  accepted = true;
  phoneFor(4);
  setStep(3);
  $("[data-wa-status]").innerHTML = '<i class="ph-fill ph-check-circle"></i> Aprobado a las 10:43';
  gsap.timeline().to(world, { sparks: 1, duration: 0.2 }, 0.2).to(world, { sparks: 0, duration: 0.4 }, "+=3");
  if (!reduce) gsap.fromTo(ok, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)" });
});

// ---------- El sistema por dentro ----------
const tabs = $$<HTMLButtonElement>("[data-tab]");
tabs.forEach((t) =>
  t.addEventListener("click", () => {
    tabs.forEach((x) => x.classList.toggle("is-now", x === t));
    $$("[data-pane]").forEach((p) => {
      const on = p.dataset.pane === t.dataset.tab;
      p.classList.toggle("is-now", on);
      if (on && !reduce) gsap.fromTo(p.children, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: "power3.out" });
    });
  }),
);

// ---------- Capítulos ----------
const rail = $$("[data-rail] button");
rail.forEach((b) => b.addEventListener("click", () => scrollToEl(chapters[Number(b.dataset.go)])));
function setChapter(ch: number) {
  chapter = ch;
  rail.forEach((b, i) => b.classList.toggle("is-now", i === ch));
  $("[data-rail]").classList.toggle("is-on", ch >= 0);
  phoneFor(ch);
  refreshOverlays();
}
const watch = (sec: Element, onEnter: () => void) =>
  ScrollTrigger.create({ trigger: sec, start: "top 55%", end: "bottom 55%", onToggle: (self) => self.isActive && onEnter() });
chapters.forEach((sec, i) =>
  watch(sec, () => {
    exploring = false;
    world.chaos = 0;
    document.body.classList.remove("is-dim");
    setChapter(i);
    reveal(sec);
  }),
);
for (const id of ["#inicio", "#taller", "#sistema", "#opiniones", "#probalo"]) {
  const sec = $(id);
  watch(sec, () => {
    exploring = id === "#taller";
    world.chaos = exploring && mode === "sin" ? 1 : 0;
    document.body.classList.toggle("is-dim", id === "#sistema" || id === "#opiniones");
    setChapter(-1);
    if (id !== "#inicio") reveal(sec);
  });
}

// ---------- Guion de la escena, atado al scroll ----------
// Cada unidad de tiempo es una sección de alto completo.
const tl = gsap.timeline({ defaults: { ease: "power1.inOut" } });
const W = (vars: gsap.TweenVars, at: number, d = 1) => tl.to(world, { ...vars, duration: d }, at);
// En celular la cámara mira al protagonista de cada momento, centrado arriba,
// porque el texto va abajo y no al costado.
const MV: Record<number, gsap.TweenVars> = {
  0: { tx: -6, ty: 1, tz: 2.4, zoom: 1.35, yaw: 0.95, pitch: 0.58 },
  1: { tx: -6.4, ty: 1, tz: 0.4, zoom: 1.35, yaw: 1.05, pitch: 0.55 },
  2: { tx: -1, ty: 0.8, tz: 1.2, zoom: 1.25, yaw: 0.75, pitch: 0.58 },
  3: { tx: 1.2, ty: 2.2, tz: 0.4, zoom: 1.45, yaw: 0.62, pitch: 0.5 },
  4: { tx: 1, ty: 2.2, tz: 0.2, zoom: 1.2, yaw: 0.9, pitch: 0.58 },
  5: { tx: 5.4, ty: 1.6, tz: -5, zoom: 1.55, yaw: 0.5, pitch: 0.5 },
  6: { tx: -4.8, ty: 1.1, tz: 3.2, zoom: 1.5, yaw: 0.8, pitch: 0.55 },
  7: { tx: 1, ty: 0.9, tz: 0, zoom: 1.6, yaw: 1.35, pitch: 0.42 },
  8: { tx: 0, ty: 0.6, tz: 0, zoom: 0.98, yaw: Math.PI / 4, pitch: 0.62 },
  10: { tx: 0, ty: 0.6, tz: 0, zoom: 0.9, yaw: 1.6, pitch: 0.75 },
  11: { tx: -3.5, ty: 0.8, tz: 1, zoom: 1.0, yaw: 0.95, pitch: 0.58 },
};
const V = (vars: gsap.TweenVars, at: number, d = 1) => tl.to(view, { ...vars, ...(MOBILE ? MV[at] : null), duration: d }, at);

// 7:30 agenda
V({ tx: -6.6, ty: 1.4, tz: 4.4, zoom: 1.4, yaw: 0.95, pitch: 0.58 }, 0);
tl.to(ui, { hot: 0, duration: 0.25 }, 0);
// 8:02 llega
V({ tx: -6.2, ty: 1, tz: 0.6, zoom: 1.45, yaw: 1.05, pitch: 0.55 }, 1);
W({ carX: -5.6, ease: "power2.inOut" }, 1.25, 0.75);
// 8:10 recepción
V({ tx: -0.9, ty: 0.8, tz: 1.9, zoom: 1.3, yaw: 0.75, pitch: 0.58 }, 2);
W({ carX: 1, ease: "power2.inOut" }, 2, 0.75);
W({ mechX: -1.4, mechZ: 2.4, ease: "none" }, 2.4, 0.55);
W({ headlights: 0.1 }, 2.75, 0.2);
// 10:35 diagnóstico
V({ tx: 0.3, ty: 2.1, tz: 0.8, zoom: 1.5, yaw: 0.62, pitch: 0.5 }, 3);
W({ lift: 1 }, 3.05, 0.55);
W({ mechX: 2.7, mechZ: 2.1, ease: "none" }, 3.05, 0.5);
W({ hood: 1 }, 3.55, 0.35);
W({ engine: 1 }, 3.75, 0.25);
// 10:41 aprobación
V({ tx: 0.7, ty: 2.1, tz: 0.4, zoom: 1.25, yaw: 0.9, pitch: 0.58 }, 4);
// 14:20 repuestos
V({ tx: 5.0, ty: 2.7, tz: -3.6, zoom: 1.7, yaw: 0.5, pitch: 0.5 }, 5);
W({ mechX: 5.2, mechZ: -4.0, ease: "none" }, 5.05, 0.6);
// 17:50 cobro
V({ tx: -3.4, ty: 1.3, tz: 2.8, zoom: 1.5, yaw: 0.8, pitch: 0.55 }, 6);
W({ engine: 0 }, 6, 0.15);
W({ hood: 0 }, 6.05, 0.3);
W({ lift: 0 }, 6.3, 0.45);
W({ mechX: -4.4, mechZ: 2.7, ease: "none" }, 6.05, 0.7);
// 18:05 entrega
V({ tx: 1, ty: 0.9, tz: 0, zoom: 1.7, yaw: 1.35, pitch: 0.42 }, 7);
W({ mechX: 2.4, mechZ: 2.6, ease: "none" }, 7, 0.6);
W({ headlights: 1 }, 7.8, 0.1);
// Con cuaderno / con Mi Tallercito
V({ tx: -0.8, ty: -0.6, tz: 0.6, zoom: 0.95, yaw: Math.PI / 4, pitch: 0.62 }, 8);
// El sistema: la cámara se acerca al monitor del mostrador
V({ tx: -5.4, ty: 1.7, tz: 3.6, zoom: 3.0, yaw: 0.55, pitch: 0.3 }, 9);
// Opiniones: vuelta lenta alrededor del taller
V({ tx: 0, ty: 0.6, tz: 0, zoom: 0.85, yaw: 1.6, pitch: 0.75 }, 10);
// Cierre: el auto se va
V({ tx: -4.5, ty: 0.8, tz: 1, zoom: 1.15, yaw: 0.95, pitch: 0.58 }, 11);
W({ carX: -16, ease: "power2.in" }, 11.15, 0.8);

ScrollTrigger.create({
  trigger: "#story",
  start: "top top",
  end: "bottom bottom",
  scrub: reduce ? true : 1.2,
  animation: tl,
});

// ---------- Arranque ----------
const bar = $("[data-loader-bar]");
gsap.to(bar, { scaleX: 0.7, duration: 1.2, ease: "power2.out" });
Promise.all([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(() => {
  gsap.timeline()
    .to(bar, { scaleX: 1, duration: 0.35, ease: "power2.in" })
    .to("[data-loader]", { opacity: 0, duration: 0.6, onComplete: () => $("[data-loader]").remove() })
    .to(world, { lamps: 1, duration: reduce ? 0 : 2, ease: "power1.in" }, "-=0.3")
    .fromTo(world, { carIntro: -7.6 }, { carIntro: 0, duration: reduce ? 0 : 2.6, ease: "power2.out" }, "-=1.4")
    .add(() => reveal($("#inicio")), "-=1.6");
  ScrollTrigger.refresh();
});
window.addEventListener("resize", () => phoneFor(chapter));
if (location.hash === "#demo") setTimeout(openDemo, 1600);

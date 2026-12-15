// Demo de "crear una orden", sacada del flujo real del sistema (orden nueva →
// ítems de la lista de precios → estados → WhatsApp). Todo pasa en el navegador:
// no se guarda nada ni se manda nada a ningún servidor.
import { gsap } from "gsap";
import { LINKS } from "./config";

const ESTADOS = [
  { valor: "en_revision", label: "En revisión" },
  { valor: "presupuestado", label: "Presupuestado" },
  { valor: "en_proceso", label: "En proceso" },
  { valor: "terminado", label: "Terminado" },
  { valor: "entregado", label: "Entregado" },
];
const TIPOS = [
  { valor: "service", label: "Service" },
  { valor: "reparacion", label: "Reparación" },
  { valor: "diagnostico", label: "Diagnóstico" },
  { valor: "otro", label: "Otro" },
];
// Una parte del catálogo de fallas del sistema.
const FALLAS: { categoria: string; items: string[] }[] = [
  { categoria: "Service", items: ["Cambio de aceite y filtro de aceite", "Cambio de filtro de aire", "Cambio de bujías", "Kit de distribución con bomba de agua", "Service de 10.000 km", "Revisión general"] },
  { categoria: "Frenos", items: ["Cambio de pastillas delanteras", "Cambio de discos de freno", "Ruido al frenar", "Purgado de frenos", "Pedal de freno largo o esponjoso"] },
  { categoria: "Motor", items: ["Pierde aceite", "Recalienta", "Tironea al acelerar", "Luz de check engine encendida", "Cambio de junta de tapa de cilindros"] },
  { categoria: "Suspensión", items: ["Cambio de amortiguadores delanteros", "Cambio de bujes de parrilla", "Cambio de rótulas", "Alineación y balanceo", "Ruido en tren delantero"] },
];
// Lista de precios de ejemplo (en el sistema la subís desde tu Excel).
const PRECIOS = [
  { d: "Aceite 10W40 semisintético (4 L)", t: "repuesto", p: 38900 },
  { d: "Filtro de aceite", t: "repuesto", p: 9800 },
  { d: "Filtro de aire", t: "repuesto", p: 12400 },
  { d: "Bujía", t: "repuesto", p: 6900 },
  { d: "Kit de distribución", t: "repuesto", p: 48900 },
  { d: "Bomba de agua", t: "repuesto", p: 62400 },
  { d: "Pastillas de freno delanteras", t: "repuesto", p: 38500 },
  { d: "Disco de freno", t: "repuesto", p: 54200 },
  { d: "Amortiguador delantero", t: "repuesto", p: 89700 },
  { d: "Líquido refrigerante (1 L)", t: "repuesto", p: 7600 },
  { d: "Mano de obra service", t: "mano_de_obra", p: 25000 },
  { d: "Mano de obra frenos", t: "mano_de_obra", p: 30000 },
  { d: "Mano de obra distribución", t: "mano_de_obra", p: 55000 },
  { d: "Diagnóstico con escáner", t: "mano_de_obra", p: 18000 },
];
const CONOCIDO = { patente: "AC482KD", marca: "Volkswagen", modelo: "Gol Trend", cliente: "Marcela Ríos", visitas: 4, km: 128430 };

const pesos = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const $p = (n: number) => pesos.format(n);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmtPatente = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
const hoy = () => new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });

type Item = { d: string; t: string; p: number; c: number };
const nuevo = () => ({
  paso: 0,
  patente: "",
  marca: "",
  modelo: "",
  cliente: "",
  km: "",
  tipo: "reparacion",
  desc: "",
  cat: 0,
  busca: "",
  items: [] as Item[],
  estado: 0,
  vista: "wa" as "wa" | "cliente",
});
let s = nuevo();

const PASOS = ["Auto", "Trabajo", "Presupuesto", "Listo"];
const total = () => s.items.reduce((a, i) => a + i.p * i.c, 0);
const conocido = () => s.patente === CONOCIDO.patente;
const auto = () => (conocido() ? `${CONOCIDO.marca} ${CONOCIDO.modelo}` : [s.marca, s.modelo].filter(Boolean).join(" "));
const cliente = () => (conocido() ? CONOCIDO.cliente : s.cliente);
const patenteLinda = () => (s.patente.length === 7 ? `${s.patente.slice(0, 2)} ${s.patente.slice(2, 5)} ${s.patente.slice(5)}` : s.patente.length === 6 ? `${s.patente.slice(0, 3)} ${s.patente.slice(3)}` : s.patente);

// Mismo formato que el mensaje de presupuesto del sistema.
function mensaje() {
  const l: string[] = ["*Taller San Martín*", `Presupuesto del ${hoy()}`, ""];
  if (cliente()) l.push(`Hola ${cliente().split(" ")[0]}, te pasamos el detalle:`);
  l.push(`Vehículo: ${auto() ? auto() + " " : ""}(${patenteLinda()})`);
  l.push(`Tipo de trabajo: ${TIPOS.find((t) => t.valor === s.tipo)!.label}`);
  if (s.desc.trim()) l.push(`Trabajo: ${s.desc.trim()}`);
  if (s.items.length) {
    l.push("", "Detalle:");
    for (const i of s.items) l.push(`• ${i.c === 1 ? "" : `${i.c} × `}${i.d}: ${$p(i.p * i.c)}`);
  }
  l.push("", `*Total: ${$p(total())}*`);
  return l.join("\n");
}

let root: HTMLElement;
let body: HTMLElement;
let side: HTMLElement;

function puedeSeguir() {
  if (s.paso === 0) return s.patente.length >= 6 && (conocido() || (s.marca.trim() !== "" && s.cliente.trim() !== ""));
  if (s.paso === 1) return s.desc.trim().length > 2;
  if (s.paso === 2) return s.items.length > 0;
  return true;
}

function vistaPaso() {
  if (s.paso === 0) {
    return `
      <h3>¿Qué auto entra?</h3>
      <label class="f"><span>Patente</span>
        <input data-k="patente" value="${esc(s.patente)}" placeholder="Ej: AC482KD" autocomplete="off" inputmode="text" maxlength="9" class="f__patente" />
      </label>
      <button class="link" data-act="ejemplo"><i class="ph ph-sparkle"></i> Usar un auto que ya es cliente</button>
      ${
        conocido()
          ? `<div class="known"><i class="ph-fill ph-user-circle-check"></i><div><b>${CONOCIDO.cliente}</b><span>${CONOCIDO.marca} ${CONOCIDO.modelo} · ${CONOCIDO.visitas} visitas · último km ${CONOCIDO.km.toLocaleString("es-AR")}</span></div></div>`
          : s.patente.length >= 6
            ? `<p class="hint">Auto nuevo. Cargalo una sola vez y queda para siempre.</p>
               <div class="f2">
                 <label class="f"><span>Marca</span><input data-k="marca" value="${esc(s.marca)}" placeholder="Ej: Fiat" /></label>
                 <label class="f"><span>Modelo</span><input data-k="modelo" value="${esc(s.modelo)}" placeholder="Ej: Cronos" /></label>
               </div>
               <label class="f"><span>Cliente</span><input data-k="cliente" value="${esc(s.cliente)}" placeholder="Nombre y apellido" /></label>`
            : ""
      }
      <label class="f"><span>Kilometraje de ingreso <em>opcional</em></span><input data-k="km" value="${esc(s.km)}" inputmode="numeric" placeholder="Ej: 85000" /></label>`;
  }
  if (s.paso === 1) {
    return `
      <h3>¿Qué hay que hacerle?</h3>
      <div class="f"><span>Tipo de trabajo</span>
        <div class="chips">${TIPOS.map((t) => `<button class="chip ${s.tipo === t.valor ? "is-on" : ""}" data-tipo="${t.valor}">${t.label}</button>`).join("")}</div>
      </div>
      <label class="f"><span>Descripción del trabajo</span>
        <textarea data-k="desc" rows="3" placeholder="Ej: Cambio de aceite y filtros. Revisar ruido en tren delantero.">${esc(s.desc)}</textarea>
      </label>
      <div class="f"><span>Fallas frecuentes <em>tocá para sumar</em></span>
        <div class="tabs">${FALLAS.map((c, i) => `<button class="${s.cat === i ? "is-on" : ""}" data-cat="${i}">${c.categoria}</button>`).join("")}</div>
        <div class="chips chips--soft">${FALLAS[s.cat].items.map((f) => `<button class="chip" data-falla="${esc(f)}"><i class="ph ph-plus"></i> ${f}</button>`).join("")}</div>
      </div>`;
  }
  if (s.paso === 2) {
    const q = s.busca.trim().toLowerCase();
    const res = PRECIOS.filter((p) => !q || p.d.toLowerCase().includes(q)).slice(0, 6);
    return `
      <h3>Armá el presupuesto</h3>
      <label class="f"><span>Buscar en tu lista de precios</span>
        <div class="search"><i class="ph ph-magnifying-glass"></i><input data-k="busca" value="${esc(s.busca)}" placeholder="Ej: filtro, pastillas, mano de obra" autocomplete="off" /></div>
      </label>
      <ul class="pl">${res
        .map((p) => `<li><button data-add="${PRECIOS.indexOf(p)}"><span>${p.d}<small>${p.t === "repuesto" ? "Repuesto" : "Mano de obra"}</small></span><b>${$p(p.p)}</b><i class="ph ph-plus-circle"></i></button></li>`)
        .join("") || `<li class="pl__empty">No está en la lista. En el sistema lo cargás a mano.</li>`}</ul>`;
  }
  const est = ESTADOS[s.estado];
  return `
    <div class="done">
      <div class="done__ok"><i class="ph-fill ph-check-circle"></i><div><b>¡Orden creada!</b><span>Así de rápido se abre una orden en tu taller.</span></div></div>
      <div class="f"><span>Estado de la orden <em>tocá para avanzarla</em></span>
        <div class="chips">${ESTADOS.map((e, i) => `<button class="chip ${i === s.estado ? "is-on" : ""} ${i < s.estado ? "is-past" : ""}" data-estado="${i}">${e.label}</button>`).join("")}</div>
      </div>
      <div class="tabs tabs--wide">
        <button class="${s.vista === "wa" ? "is-on" : ""}" data-vista="wa"><i class="ph ph-whatsapp-logo"></i> Mensaje de WhatsApp</button>
        <button class="${s.vista === "cliente" ? "is-on" : ""}" data-vista="cliente"><i class="ph ph-device-mobile"></i> Lo que ve el cliente</button>
      </div>
      ${
        s.vista === "wa"
          ? `<div class="wa wa--big">${esc(mensaje()).replace(/\*(.+?)\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</div>
             <a class="link" href="https://wa.me/?text=${encodeURIComponent(mensaje())}" target="_blank" rel="noopener"><i class="ph ph-arrow-square-out"></i> Probar el mensaje en tu WhatsApp</a>`
          : `<div class="track">
               <small>Taller San Martín</small>
               <b>${esc(auto() || "Tu auto")} · ${esc(patenteLinda())}</b>
               <ol>${ESTADOS.map((e, i) => `<li class="${i < s.estado ? "is-done" : i === s.estado ? "is-now" : ""}">${e.label}</li>`).join("")}</ol>
               <div class="track__tot"><span>Presupuesto</span><b>${$p(total())}</b></div>
               <p>Estado actual: <b>${est.label}</b>. El cliente lo ve en un link, sin descargar nada.</p>
             </div>`
      }
    </div>`;
}

function vistaOrden() {
  const items = s.items.length
    ? s.items
        .map(
          (i, k) => `<li>
            <div><span>${esc(i.d)}</span><small>${i.t === "repuesto" ? "Repuesto" : "Mano de obra"} · ${$p(i.p)}</small></div>
            <div class="qty"><button data-q="${k}" data-d="-1" aria-label="Uno menos">−</button><b>${i.c}</b><button data-q="${k}" data-d="1" aria-label="Uno más">+</button></div>
            <b class="sub">${$p(i.p * i.c)}</b>
          </li>`,
        )
        .join("")
    : `<li class="empty">Todavía sin ítems</li>`;
  return `
    <div class="ord__head"><span>Orden 0143</span><em class="tag tag--on">${ESTADOS[s.estado].label}</em></div>
    <div class="ord__car"><b>${esc(patenteLinda() || "Patente")}</b><span>${esc(auto() || "Marca y modelo")}</span><span>${esc(cliente() || "Cliente")}</span></div>
    <dl class="ord__meta">
      <div><dt>Tipo</dt><dd>${TIPOS.find((t) => t.valor === s.tipo)!.label}</dd></div>
      <div><dt>Km</dt><dd>${s.km ? Number(s.km).toLocaleString("es-AR") : conocido() ? CONOCIDO.km.toLocaleString("es-AR") : "-"}</dd></div>
      <div><dt>Fecha</dt><dd>${hoy()}</dd></div>
    </dl>
    <p class="ord__desc">${esc(s.desc) || "<span>Descripción del trabajo</span>"}</p>
    <ul class="ord__items">${items}</ul>
    <div class="ord__tot"><span>Total</span><b>${$p(total())}</b></div>`;
}

function render(focusKey?: string) {
  root.querySelector("[data-steps]")!.innerHTML = PASOS.map((p, i) => `<li class="${i < s.paso ? "is-done" : i === s.paso ? "is-now" : ""}"><i>${i < s.paso ? '<i class="ph ph-check"></i>' : i + 1}</i>${p}</li>`).join("");
  body.innerHTML = vistaPaso();
  side.innerHTML = vistaOrden();
  const back = root.querySelector<HTMLButtonElement>("[data-back]")!;
  const next = root.querySelector<HTMLButtonElement>("[data-next]")!;
  back.hidden = s.paso === 0 || s.paso === 3;
  next.hidden = s.paso === 3;
  next.disabled = !puedeSeguir();
  next.innerHTML = s.paso === 2 ? 'Crear la orden <i class="ph ph-check"></i>' : 'Siguiente <i class="ph ph-arrow-right"></i>';
  root.querySelector<HTMLElement>("[data-final]")!.hidden = s.paso !== 3;
  if (focusKey) {
    const el = body.querySelector<HTMLInputElement>(`[data-k="${focusKey}"]`);
    if (el) {
      el.focus();
      const n = el.value.length;
      el.setSelectionRange?.(n, n);
    }
  }
}

function flash(el: Element | null) {
  if (el) gsap.fromTo(el, { backgroundColor: "#ffe6d4" }, { backgroundColor: "rgba(255,255,255,0)", duration: 0.9, ease: "power2.out", clearProps: "backgroundColor" });
}

export function initDemo() {
  root = document.createElement("div");
  root.className = "demo";
  root.setAttribute("data-lenis-prevent", "");
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Demo: creá una orden");
  root.innerHTML = `
    <div class="demo__win">
      <header class="demo__top">
        <div class="demo__title"><span class="nav__mark"><i class="ph ph-wrench"></i></span><div><b>Creá una orden</b><small>Demo con datos de prueba. No se guarda nada.</small></div></div>
        <ol class="demo__steps" data-steps></ol>
        <button class="demo__x" data-close aria-label="Cerrar la demo"><i class="ph ph-x"></i></button>
      </header>
      <div class="demo__grid">
        <div class="demo__form">
          <div data-body></div>
          <div class="demo__nav">
            <button class="btn btn--ghost btn--light" data-back><i class="ph ph-arrow-left"></i> Atrás</button>
            <button class="btn" data-next>Siguiente</button>
          </div>
          <div class="demo__final" data-final hidden>
            <p>Esto es una parte. En el sistema tenés fotos, cobros, turnos online, stock y recordatorios.</p>
            <div class="demo__ctas">
              <a class="btn" href="${LINKS.sistema}" target="_blank" rel="noopener">Usarlo en mi taller <i class="ph ph-arrow-up-right"></i></a>
              <button class="btn btn--ghost btn--light" data-again><i class="ph ph-arrow-counter-clockwise"></i> Crear otra</button>
            </div>
          </div>
        </div>
        <aside class="demo__side ord" data-side aria-live="polite"></aside>
      </div>
    </div>`;
  document.body.appendChild(root);
  body = root.querySelector("[data-body]")!;
  side = root.querySelector("[data-side]")!;

  root.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    const k = t.dataset.k as keyof typeof s | undefined;
    if (!k) return;
    if (k === "patente") {
      const before = conocido();
      s.patente = fmtPatente(t.value);
      // Se vuelve a dibujar solo cuando cambia qué campos hacen falta.
      render("patente");
      if (!before && conocido()) flash(side.querySelector(".ord__car"));
      return;
    }
    if (k === "km") t.value = t.value.replace(/\D/g, "").slice(0, 7);
    (s as Record<string, unknown>)[k] = t.value;
    if (k === "busca") return render("busca");
    side.innerHTML = vistaOrden();
    root.querySelector<HTMLButtonElement>("[data-next]")!.disabled = !puedeSeguir();
  });

  root.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button, [data-close]");
    if (!b) return;
    const d = b.dataset;
    if (d.close !== undefined || b === root) return closeDemo();
    if (d.next !== undefined && puedeSeguir()) {
      s.paso = Math.min(3, s.paso + 1);
      render();
      if (s.paso === 3) gsap.fromTo(".done__ok", { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)" });
      return;
    }
    if (d.back !== undefined) {
      s.paso = Math.max(0, s.paso - 1);
      return render();
    }
    if (d.again !== undefined) {
      s = nuevo();
      return render("patente");
    }
    if (d.act === "ejemplo") {
      s.patente = CONOCIDO.patente;
      render();
      return flash(side.querySelector(".ord__car"));
    }
    if (d.tipo) {
      s.tipo = d.tipo;
      return render();
    }
    if (d.cat) {
      s.cat = Number(d.cat);
      return render();
    }
    if (d.falla) {
      const f = d.falla;
      s.desc = s.desc.trim() ? `${s.desc.trim().replace(/\.$/, "")}. ${f}.` : `${f}.`;
      render();
      return flash(side.querySelector(".ord__desc"));
    }
    if (d.add) {
      const p = PRECIOS[Number(d.add)];
      const ya = s.items.find((i) => i.d === p.d);
      if (ya) ya.c += 1;
      else s.items.push({ ...p, c: 1 });
      render();
      return flash(side.querySelector(".ord__tot"));
    }
    if (d.q) {
      const it = s.items[Number(d.q)];
      it.c += Number(d.d);
      if (it.c <= 0) s.items.splice(Number(d.q), 1);
      return render();
    }
    if (d.estado) {
      s.estado = Number(d.estado);
      return render();
    }
    if (d.vista) {
      s.vista = d.vista as "wa" | "cliente";
      return render();
    }
  });
  root.addEventListener("pointerdown", (e) => {
    if (e.target === root) closeDemo();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !root.hidden) closeDemo();
  });
}

let lastFocus: Element | null = null;
export function openDemo() {
  lastFocus = document.activeElement;
  root.hidden = false;
  document.documentElement.classList.add("demo-open");
  render("patente");
  gsap.fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.3 });
  gsap.fromTo(".demo__win", { y: 30, scale: 0.97 }, { y: 0, scale: 1, duration: 0.5, ease: "power3.out" });
}
export function closeDemo() {
  gsap.to(root, {
    opacity: 0,
    duration: 0.25,
    onComplete: () => {
      root.hidden = true;
      document.documentElement.classList.remove("demo-open");
      (lastFocus as HTMLElement | null)?.focus?.();
    },
  });
}

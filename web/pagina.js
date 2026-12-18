import { CLASICAS, condiciones, Evolucion, generador, minimizar, pago, partida, POR_DEFECTO, reconocer } from "./modelo.js";

const $ = (id) => document.getElementById(id);
const numero = (x, d = 2) => x.toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d });
const letra = (j) => (j ? "C" : "T");
const clase = (j) => (j ? "coopera" : "traiciona");
const ENTEROS = ["T", "R", "P", "S", "jugadores", "rondas", "generaciones", "estados"];
const PORCENTAJES = ["sobreviven", "mutacion"];

const SVG = "http://www.w3.org/2000/svg";
function nodo(padre, nombre, atributos = {}, texto) {
  const e = document.createElementNS(SVG, nombre);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  padre.append(e);
  return e;
}
function html(padre, nombre, texto, nombreClase) {
  const e = document.createElement(nombre);
  if (texto !== undefined) e.textContent = texto;
  if (nombreClase) e.className = nombreClase;
  padre.append(e);
  return e;
}
const fila = (cuerpo, celdas) => { const tr = html(cuerpo, "tr"); for (const c of celdas) html(tr, "td", c); };

// ---------------------------------------------------------------- gráficas

const ANCHO = 520, ALTO = 230, IZQ = 44, ABAJO = 34, ARRIBA = 10, DER = 12;

function grafica(caja, series, escribir) {
  let datos = [], limites = [0, 1], total = 1;
  const svg = nodo(caja, "svg", { viewBox: `0 0 ${ANCHO} ${ALTO}`, role: "img" });
  const globo = html(caja, "div", undefined, "globo");
  globo.hidden = true;
  const x = (g) => IZQ + (g / total) * (ANCHO - IZQ - DER);
  const y = (v) => ALTO - ABAJO - ((v - limites[0]) / (limites[1] - limites[0])) * (ALTO - ABAJO - ARRIBA);

  function pintar() {
    svg.replaceChildren();
    for (let i = 0; i <= 4; i++) {
      const v = limites[0] + (i / 4) * (limites[1] - limites[0]);
      nodo(svg, "line", { class: "regla", x1: IZQ, x2: ANCHO - DER, y1: y(v), y2: y(v) });
      nodo(svg, "text", { x: IZQ - 6, y: y(v) + 4, "text-anchor": "end" }, escribir(v));
    }
    const marcas = total < 4 ? [0, total] : [0, Math.round(total / 2), total];
    for (const g of marcas) nodo(svg, "text", { x: x(g), y: ALTO - ABAJO + 16, "text-anchor": g === total ? "end" : g ? "middle" : "start" }, g);
    nodo(svg, "text", { x: (IZQ + ANCHO - DER) / 2, y: ALTO - 4, "text-anchor": "middle" }, "Generación");
    const salto = Math.max(1, Math.floor(datos.length / 1000));
    const puntos = datos.filter((_, i) => i % salto === 0 || i === datos.length - 1);
    for (const s of series) {
      nodo(svg, "polyline", { class: `serie ${s.clase}`, points: puntos.map((d) => `${x(d.generacion).toFixed(1)},${y(d[s.campo]).toFixed(1)}`).join(" ") });
    }
    const u = datos.at(-1);
    svg.setAttribute("aria-label", u ? `Generación ${u.generacion}. ${series.map((s) => `${s.nombre}: ${escribir(u[s.campo])}`).join(". ")}` : "");
  }

  function senalar(evento) {
    if (!datos.length) return;
    const r = svg.getBoundingClientRect();
    const enX = ((evento.clientX - r.left) / r.width) * ANCHO;
    const g = Math.min(datos.length - 1, Math.max(0, Math.round(((enX - IZQ) / (ANCHO - IZQ - DER)) * total)));
    const d = datos[g];
    pintar();
    nodo(svg, "line", { class: "cursor", x1: x(g), x2: x(g), y1: ARRIBA, y2: ALTO - ABAJO });
    globo.replaceChildren();
    html(globo, "div", `Generación ${g}`);
    for (const s of series) {
      nodo(svg, "circle", { class: `punto ${s.clase}`, cx: x(g), cy: y(d[s.campo]), r: 5 });
      const linea = html(globo, "div");
      html(linea, "i", undefined, s.clase);
      linea.append(`${s.nombre}: ${escribir(d[s.campo])}`);
    }
    globo.hidden = false;
    const cerca = (x(g) / ANCHO) * r.width;
    globo.style.left = `${cerca > r.width / 2 ? Math.max(0, cerca - globo.offsetWidth - 10) : cerca + 10}px`;
  }
  svg.addEventListener("pointermove", senalar);
  svg.addEventListener("pointerdown", senalar);
  svg.addEventListener("pointerleave", () => { globo.hidden = true; pintar(); });
  return (nuevos, cuantas, lim) => { datos = nuevos; total = cuantas; limites = lim; globo.hidden = true; pintar(); };
}

const verCooperacion = grafica($("cooperacion"), [{ campo: "cooperacion", nombre: "Cooperación", clase: "uno" }], (v) => `${numero(v * 100, 0)} %`);
const verGanancia = grafica($("ganancia"), [
  { campo: "promedio", nombre: "Promedio", clase: "uno" },
  { campo: "mejor", nombre: "La mejor", clase: "dos" },
], (v) => numero(v));

// ---------------------------------------------------------------- máquina

const MAX_DIBUJO = 6;

function dibujar(m) {
  const caja = $("maquina");
  caja.replaceChildren();
  const n = m.sal.length;
  if (n > MAX_DIBUJO) {
    const tabla = html(html(caja, "div", undefined, "desliza"), "table");
    const titulos = html(html(tabla, "thead"), "tr");
    for (const t of ["Estado", "Juega", "Si coopera", "Si traiciona"]) html(titulos, "th", t);
    const cuerpo = html(tabla, "tbody");
    m.sal.forEach((s, e) => fila(cuerpo, [e + 1, letra(s), m.c[e] + 1, m.t[e] + 1]));
    return;
  }
  const L = 400, centro = L / 2, radio = n === 1 ? 0 : n < 4 ? 85 : 118, R = 24;
  const alto = n === 1 ? 190 : n === 2 ? 220 : L;
  const svg = nodo(caja, "svg", { viewBox: `0 ${(L - alto) / 2} ${L} ${alto}`, role: "img" });
  svg.setAttribute("aria-label", m.sal.map((s, e) => `Estado ${e + 1}: ${s ? "coopera" : "traiciona"}; si cooperan pasa al ${m.c[e] + 1}, si traicionan al ${m.t[e] + 1}`).join(". "));
  const punta = nodo(nodo(svg, "defs"), "marker", { id: "punta", viewBox: "0 0 8 8", refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, markerUnits: "userSpaceOnUse", orient: "auto" });
  nodo(punta, "path", { d: "M0 0L8 4L0 8z", fill: "var(--tenue)" });
  const lugar = m.sal.map((_, i) => {
    const a = Math.PI + (2 * Math.PI * i) / n;
    return { a, x: centro + radio * Math.cos(a), y: centro + radio * Math.sin(a) };
  });
  const rotulos = [];
  m.sal.forEach((_, e) => {
    const flechas = m.c[e] === m.t[e] ? [[m.c[e], "C o T"]] : [[m.c[e], "C"], [m.t[e], "T"]];
    for (const [d, texto] of flechas) {
      const p = lugar[e], q = lugar[d];
      if (d === e) {
        const a = n === 1 ? -Math.PI / 2 : p.a;
        const en = (giro, r) => `${p.x + r * Math.cos(a + giro)} ${p.y + r * Math.sin(a + giro)}`;
        nodo(svg, "path", { class: "flecha", d: `M${en(-0.45, R)}C${en(-0.6, R + 48)} ${en(0.6, R + 48)} ${en(0.45, R + 3)}`, "marker-end": "url(#punta)" });
        rotulos.push([p.x + (R + 46) * Math.cos(a), p.y + (R + 46) * Math.sin(a), texto]);
      } else {
        const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy);
        const cx = (p.x + q.x) / 2 - (dy / l) * 34, cy = (p.y + q.y) / 2 + (dx / l) * 34;
        const borde = (o, r) => { const h = Math.hypot(cx - o.x, cy - o.y); return `${o.x + ((cx - o.x) / h) * r} ${o.y + ((cy - o.y) / h) * r}`; };
        nodo(svg, "path", { class: "flecha", d: `M${borde(p, R)}Q${cx} ${cy} ${borde(q, R + 3)}`, "marker-end": "url(#punta)" });
        // El punto de la curva más alejado de los rótulos ya puestos y de los nodos.
        const opciones = [0.5, 0.42, 0.34, 0.58].map((t) => [(1 - t) ** 2 * p.x + 2 * t * (1 - t) * cx + t * t * q.x, (1 - t) ** 2 * p.y + 2 * t * (1 - t) * cy + t * t * q.y, texto]);
        const libre = ([x, y]) => Math.min(24, ...rotulos.map((r) => Math.hypot(r[0] - x, r[1] - y)), ...lugar.map((o) => Math.hypot(o.x - x, o.y - y) - R));
        rotulos.push(opciones.reduce((a, b) => (libre(b) > libre(a) ? b : a)));
      }
    }
  });
  for (const [x, y, t] of rotulos) nodo(svg, "text", { class: "rotulo", x, y: y + 4, "text-anchor": "middle" }, t);
  lugar.forEach((p, e) => {
    const g = nodo(svg, "g", { class: `nodo ${clase(m.sal[e])}` });
    nodo(g, "circle", { cx: p.x, cy: p.y, r: R });
    nodo(g, "text", { x: p.x, y: p.y + 6, "text-anchor": "middle" }, letra(m.sal[e]));
  });
  const p = lugar[0], a = n === 1 ? Math.PI : Math.PI * 0.75;
  if (n > 1) nodo(svg, "text", { x: p.x + 46 * Math.cos(a), y: p.y + 50 * Math.sin(a) + 8, "text-anchor": "middle" }, "inicio");
}

// ---------------------------------------------------------------- partida contra una máquina

let mejor = null;
let parametros = POR_DEFECTO;
let juego = null;

const rival = () => ($("oponente").value === "mejor" ? mejor : CLASICAS[+$("oponente").value]);

function empezar() {
  juego = { estado: 0, rondas: [], yo: 0, otro: 0 };
  verJuego();
}

function jugar(yo) {
  const m = rival();
  if (!m) return;
  const otro = m.sal[juego.estado];
  juego.yo += pago(parametros, yo, otro);
  juego.otro += pago(parametros, otro, yo);
  juego.estado = yo ? m.c[juego.estado] : m.t[juego.estado];
  juego.rondas.push([yo, otro]);
  verJuego();
}

function verJuego() {
  const { rondas, yo, otro } = juego;
  const u = rondas.at(-1);
  $("ultima").textContent = u
    ? `Ronda ${rondas.length}: usted ${u[0] ? "cooperó" : "traicionó"} (${pago(parametros, u[0], u[1])}) y la máquina ${u[1] ? "cooperó" : "traicionó"} (${pago(parametros, u[1], u[0])}).`
    : "Elija su primera jugada.";
  const cuerpo = $("marcador").tBodies[0];
  cuerpo.replaceChildren();
  for (const [quien, total] of [["Usted", yo], ["La máquina", otro]]) fila(cuerpo, [quien, total, rondas.length ? numero(total / rondas.length) : "0"]);
  const h = $("historia");
  h.replaceChildren();
  for (const r of rondas.slice(-30)) {
    const s = html(h, "span");
    for (const j of r) html(s, "b", letra(j), clase(j));
  }
  h.setAttribute("aria-label", `Últimas rondas, usted y la máquina: ${rondas.slice(-30).map((r) => r.map(letra).join("")).join(", ")}`);
  const enDibujo = $("oponente").value === "mejor" && rondas.length;
  document.querySelectorAll("#maquina .nodo").forEach((g, e) => g.classList.toggle("actual", !!enDibujo && e === juego.estado));
}

function verMejor(ev) {
  const original = ev.mejor().maquina;
  mejor = minimizar(original);
  const nombre = reconocer(original);
  $("nombre").textContent = nombre ?? "sin nombre";
  const n = mejor.sal.length, antes = original.sal.length;
  $("detalle").textContent = `${n === 1 ? "1 estado" : `${n} estados`}${antes > n ? `, reducida desde ${antes} sin cambiar cómo juega` : ""}`;
  dibujar(mejor);
  const cuerpo = $("clasicas").tBodies[0];
  cuerpo.replaceChildren();
  for (const k of CLASICAS) {
    const r = partida(mejor, k, parametros);
    fila(cuerpo, [k.nombre, numero(r.a / parametros.rondas), numero(r.b / parametros.rondas), `${numero((50 * r.cooperan) / parametros.rondas, 0)} %`]);
  }
  empezar();
}

// ---------------------------------------------------------------- corrida

let corrida = 0;
let pausada = false;

function leer() {
  const p = { acumular: $("acumular").checked };
  for (const id of [...ENTEROS, ...PORCENTAJES, "semilla"]) {
    const campo = $(id);
    if (campo.value === "" || !campo.checkValidity()) {
      campo.closest("details")?.setAttribute("open", "");
      campo.focus();
      throw new Error(`${campo.parentElement.firstChild.textContent}: debe ser un entero de ${campo.min} a ${campo.max}.`);
    }
    p[id] = PORCENTAJES.includes(id) ? +campo.value / 100 : +campo.value;
  }
  return p;
}

function avisar(texto, error = false) {
  $("estado").textContent = texto;
  $("estado").classList.toggle("error", error);
}

function pausar(si) {
  pausada = si;
  $("pausa").textContent = si ? "Seguir" : "Pausar";
}

function evolucionar() {
  let p;
  try { p = leer(); } catch (e) { avisar(e.message, true); return; }
  const esta = ++corrida;
  parametros = p;
  pausar(false);
  $("pausa").hidden = false;
  const ev = new Evolucion(p, generador(p.semilla));
  const datos = [ev.resumen];
  const pagos = [p.T, p.R, p.P, p.S];
  const limites = [Math.min(...pagos), Math.max(...pagos)];
  if (limites[0] === limites[1]) limites[1]++;
  const faltan = condiciones(p);
  const aviso = faltan.length ? ` Con estos pagos no es un dilema del prisionero: no se cumple ${faltan.join(" ni ")}.` : "";
  // Dura unos dos segundos como mínimo, para que se vea el cambio.
  const porCuadro = Math.max(1, Math.ceil(p.generaciones / 120));
  const ver = () => {
    verCooperacion(datos, p.generaciones, [0, 1]);
    verGanancia(datos, p.generaciones, limites);
    verMejor(ev);
  };
  const cuadro = () => {
    if (esta !== corrida) return;
    if (!pausada) {
      const fin = performance.now() + 14;
      for (let i = 0; i < porCuadro && ev.generacion < p.generaciones && performance.now() < fin; i++) datos.push(ev.siguiente());
      ver();
      avisar(`Generación ${ev.generacion} de ${p.generaciones}.${aviso}`);
    }
    if (ev.generacion < p.generaciones) requestAnimationFrame(cuadro);
    else {
      $("pausa").hidden = true;
      avisar(`Tras ${p.generaciones} generaciones se coopera en el ${numero(ev.resumen.cooperacion * 100, 0)} % de las jugadas.${aviso}`);
    }
  };
  cuadro();
}

for (const id of ENTEROS) $(id).value = POR_DEFECTO[id];
for (const id of PORCENTAJES) $(id).value = Math.round(POR_DEFECTO[id] * 100);
html($("oponente"), "option", "La mejor máquina").value = "mejor";
CLASICAS.forEach((k, i) => { html($("oponente"), "option", k.nombre).value = i; });

$("formulario").addEventListener("submit", (e) => { e.preventDefault(); evolucionar(); });
$("otra").addEventListener("click", () => { $("semilla").value = Math.floor(Math.random() * 1e6); evolucionar(); });
$("pausa").addEventListener("click", () => pausar(!pausada));
$("reiniciar").addEventListener("click", empezar);
$("oponente").addEventListener("change", empezar);
document.querySelectorAll(".jugada").forEach((b) => b.addEventListener("click", () => jugar(+b.dataset.jugada)));
evolucionar();

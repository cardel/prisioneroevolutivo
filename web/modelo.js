// El algoritmo de PrisioneroEvolutivo/ en JavaScript. Los sorteos van en el mismo orden que en C++,
// así que con el mismo generador salen las mismas máquinas (lo comprueba pruebas/modelo.test.mjs).
// Una máquina es { sal, c, t }: jugada de cada estado (1 coopera, 0 traiciona) y el estado que sigue
// si el oponente coopera o traiciona. Se empieza en el estado 0.

export const POR_DEFECTO = {
  T: 5, R: 3, P: 1, S: 0, jugadores: 50, rondas: 100, generaciones: 500,
  estados: 8, sobreviven: 0.6, mutacion: 0.1, acumular: false,
};

/** Generador con semilla (mulberry32): enteros de 0 a 2^31 - 1, como rand(). */
export function generador(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 1;
  };
}

export const pago = (p, yo, otro) => (yo ? (otro ? p.R : p.S) : otro ? p.T : p.P);

const clonar = (m) => ({ sal: [...m.sal], c: [...m.c], t: [...m.t] });

function maquinaAlAzar(azar, maximo) {
  const n = (azar() % maximo) + 1;
  const m = { sal: [], c: [], t: [] };
  for (let i = 0; i < n; i++) {
    m.sal.push(azar() % 2);
    m.c.push(azar() % n);
    m.t.push(azar() % n);
  }
  return m;
}

/** La mezcla de Prisionero::ordenar, que decide los empates. */
function ordenar(v) {
  if (v.length < 2) return v;
  const mitad = v.length >> 1;
  const a = ordenar(v.slice(0, mitad));
  const b = ordenar([...v.slice(v.length - mitad).reverse(), ...(v.length % 2 ? [v[mitad]] : [])]);
  const sale = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) sale.push(a[i].ganancia > b[j].ganancia ? a[i++] : b[j++]);
  return sale.concat(a.slice(i), b.slice(j));
}

export class Evolucion {
  constructor(parametros, azar) {
    this.p = { ...POR_DEFECTO, ...parametros };
    this.azar = azar;
    this.generacion = 0;
    this.poblacion = Array.from({ length: this.p.jugadores }, () => ({
      maquina: maquinaAlAzar(azar, this.p.estados), ganancia: 0, propia: 0,
    }));
    this.jugar();
  }

  /** Todos contra todos. `propia` es lo ganado en esta generación; `ganancia`, lo que usa la selección. */
  jugar() {
    const { p, poblacion } = this;
    let cooperan = 0;
    for (const j of poblacion) j.propia = 0;
    for (let i = 0; i < poblacion.length; i++) {
      for (let k = i + 1; k < poblacion.length; k++) {
        const r = partida(poblacion[i].maquina, poblacion[k].maquina, p);
        poblacion[i].propia += r.a;
        poblacion[k].propia += r.b;
        cooperan += r.cooperan;
      }
    }
    for (const j of poblacion) j.ganancia += j.propia;
    const turnos = (poblacion.length - 1) * p.rondas;
    this.resumen = {
      generacion: this.generacion,
      cooperacion: cooperan / (poblacion.length * turnos),
      promedio: poblacion.reduce((s, j) => s + j.propia, 0) / (poblacion.length * turnos),
      mejor: this.mejor().propia / turnos,
    };
  }

  mejor() {
    return this.poblacion.reduce((m, j) => (j.ganancia > m.ganancia ? j : m));
  }

  siguiente() {
    this.reducir();
    this.clonar();
    if (!this.p.acumular) for (const j of this.poblacion) j.ganancia = 0;
    this.mutar();
    this.generacion++;
    this.jugar();
    return this.resumen;
  }

  /** Premia las máquinas con menos estados que el promedio y deja a los de mayor ganancia. */
  reducir() {
    const { poblacion, p } = this;
    const media = poblacion.reduce((s, j) => s + j.maquina.sal.length, 0) / poblacion.length;
    for (const j of poblacion) j.ganancia += Math.trunc(0.1 * ((media - j.maquina.sal.length) / p.estados) * j.ganancia);
    this.poblacion = ordenar(poblacion).slice(0, Math.trunc(p.sobreviven * p.jugadores));
  }

  clonar() {
    const vivos = this.poblacion.length;
    for (let i = vivos; i < this.p.jugadores; i++) {
      this.poblacion.push({ maquina: clonar(this.poblacion[this.azar() % vivos].maquina), ganancia: 0, propia: 0 });
    }
  }

  /** Cambia un estado del jugador sorteado; a veces la flecha nueva apunta a un estado que se crea ahí mismo. */
  mutar() {
    const { azar, poblacion } = this;
    const total = Math.trunc(this.p.mutacion * poblacion.length);
    for (let i = 0; i < total; i++) {
      const m = poblacion[azar() % poblacion.length].maquina;
      const n = m.sal.length;
      const e = azar() % n;
      m.sal[e] = 1 - m.sal[e];
      m.c[e] = azar() % (n + 1);
      m.t[e] = azar() % (n + 1);
      if (m.c[e] === n || m.t[e] === n) {
        m.sal.push(azar() % 2);
        m.c.push(azar() % (n + 1));
        m.t.push(azar() % (n + 1));
      }
    }
  }
}

/** Dos máquinas juegan `p.rondas` rondas. */
export function partida(a, b, p) {
  let ea = 0, eb = 0, cc = 0, ct = 0, tc = 0, tt = 0;
  for (let r = 0; r < p.rondas; r++) {
    const ja = a.sal[ea], jb = b.sal[eb];
    if (ja) jb ? cc++ : ct++;
    else jb ? tc++ : tt++;
    ea = jb ? a.c[ea] : a.t[ea];
    eb = ja ? b.c[eb] : b.t[eb];
  }
  return {
    a: cc * p.R + ct * p.S + tc * p.T + tt * p.P,
    b: cc * p.R + ct * p.T + tc * p.S + tt * p.P,
    cooperan: 2 * cc + ct + tc,
  };
}

/** La máquina más pequeña que juega igual: quita lo inalcanzable, une estados equivalentes y numera a lo ancho. */
export function minimizar(m) {
  const vistos = [0];
  for (const e of vistos) for (const s of [m.c[e], m.t[e]]) if (!vistos.includes(s)) vistos.push(s);
  let clase = new Map(vistos.map((e) => [e, m.sal[e]]));
  for (let antes = 0; ;) {
    const firmas = new Map();
    const nueva = new Map();
    for (const e of vistos) {
      const f = `${clase.get(e)},${clase.get(m.c[e])},${clase.get(m.t[e])}`;
      if (!firmas.has(f)) firmas.set(f, firmas.size);
      nueva.set(e, firmas.get(f));
    }
    clase = nueva;
    if (firmas.size === antes) break;
    antes = firmas.size;
  }
  const orden = [0];
  const indice = new Map([[clase.get(0), 0]]);
  const sale = { sal: [], c: [], t: [] };
  const ver = (e) => {
    if (!indice.has(clase.get(e))) { indice.set(clase.get(e), orden.length); orden.push(e); }
    return indice.get(clase.get(e));
  };
  for (const e of orden) {
    sale.sal.push(m.sal[e]);
    sale.c.push(ver(m.c[e]));
    sale.t.push(ver(m.t[e]));
  }
  return sale;
}

export const CLASICAS = [
  { nombre: "Siempre coopera", sal: [1], c: [0], t: [0] },
  { nombre: "Siempre traiciona", sal: [0], c: [0], t: [0] },
  { nombre: "Ojo por ojo", sal: [1, 0], c: [0, 0], t: [1, 1] },
  { nombre: "Ojo por ojo desconfiado", sal: [0, 1], c: [1, 1], t: [0, 0] },
  { nombre: "Ojo por dos ojos", sal: [1, 1, 0], c: [0, 0, 0], t: [1, 2, 2] },
  { nombre: "Rencorosa", sal: [1, 0], c: [0, 1], t: [1, 1] },
  { nombre: "Pavlov", sal: [1, 0], c: [0, 1], t: [1, 0] },
];

const firma = (m) => JSON.stringify([m.sal, m.c, m.t]);

/** Nombre de la estrategia clásica que juega igual, o null. */
export const reconocer = (m) => CLASICAS.find((k) => firma(k) === firma(minimizar(m)))?.nombre ?? null;

/** Qué condiciones del dilema no cumplen los pagos; vacío si es un dilema del prisionero iterado. */
export function condiciones({ T, R, P, S }) {
  const faltan = [];
  if (!(T > R && R > P && P > S)) faltan.push("T > R > P > S");
  if (!(2 * R > T + S)) faltan.push("2R > T + S");
  return faltan;
}

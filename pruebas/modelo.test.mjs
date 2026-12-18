import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CLASICAS, condiciones, Evolucion, generador, minimizar, pago, partida, POR_DEFECTO, reconocer } from "../web/modelo.js";

const raiz = new URL("..", import.meta.url).pathname;

/** rand() de glibc, para sortear lo mismo que el C++. */
function glibc(semilla) {
  const r = [semilla];
  for (let i = 1; i < 31; i++) r.push(Number((16807n * BigInt(r[i - 1])) % 2147483647n));
  for (let i = 31; i < 34; i++) r.push(r[i - 31]);
  const otro = () => { r.push((r.at(-31) + r.at(-3)) >>> 0); return r.at(-1); };
  for (let i = 34; i < 344; i++) otro();
  return () => otro() >>> 1;
}

const escribir = (ev) => ev.poblacion.map(({ ganancia, maquina: m }) =>
  `${ganancia}:${m.sal.map((s, e) => `${s},${m.c[e]},${m.t[e]};`).join("")} `).join("");

test("da lo mismo que el C++, generación por generación", (t) => {
  const binario = join(mkdtempSync(join(tmpdir(), "prisionero-")), "referencia");
  const fuentes = ["Prisionero", "Jugador", "Estado", "MaquinaDeEstados", "MatrizDePagos"].map((f) => `PrisioneroEvolutivo/${f}.cpp`);
  execFileSync("g++", ["-O2", "-w", "-Ipruebas/qt", "-IPrisioneroEvolutivo", "pruebas/referencia.cpp", ...fuentes, "-o", binario], { cwd: raiz });
  const casos = [[1, 50, 8, 100, 150, 0], [2, 50, 200, 100, 60, 0], [3, 31, 5, 37, 200, 0], [4, 20, 1, 10, 300, 0], [5, 50, 200, 100, 60, 1], [6, 25, 8, 50, 80, 1]];
  for (const [semilla, jugadores, estados, rondas, generaciones, acumular] of casos) {
    const esperado = execFileSync(binario, [semilla, jugadores, estados, rondas, generaciones, acumular].map(String), { encoding: "utf8", maxBuffer: 1 << 30 }).trimEnd().split("\n");
    const ev = new Evolucion({ jugadores, estados, rondas, acumular: !!acumular }, glibc(semilla));
    esperado.forEach((linea, g) => {
      if (g) ev.siguiente();
      assert.equal(escribir(ev).trimEnd(), linea.trimEnd(), `semilla ${semilla}, generación ${g}`);
    });
    t.diagnostic(`semilla ${semilla}: ${esperado.length} generaciones iguales`);
  }
});

test("minimizar conserva el juego", () => {
  const azar = generador(7);
  for (let i = 0; i < 300; i++) {
    const { maquina } = new Evolucion({ jugadores: 1, estados: 12, rondas: 1 }, azar).poblacion[0];
    const chica = minimizar(maquina);
    assert.ok(chica.sal.length <= maquina.sal.length);
    assert.deepEqual(minimizar(chica), chica);
    let a = 0, b = 0;
    for (let r = 0; r < 200; r++) {
      assert.equal(maquina.sal[a], chica.sal[b]);
      const j = azar() % 2;
      a = j ? maquina.c[a] : maquina.t[a];
      b = j ? chica.c[b] : chica.t[b];
    }
  }
});

test("reconoce las clásicas aunque tengan estados de sobra", () => {
  for (const k of CLASICAS) assert.equal(reconocer(k), k.nombre);
  assert.equal(reconocer({ sal: [1, 0, 1, 0], c: [2, 0, 0, 3], t: [1, 1, 1, 3] }), "Ojo por ojo");
  assert.equal(reconocer({ sal: [1, 1, 0, 1], c: [1, 2, 3, 0], t: [1, 2, 3, 0] }), null);
});

test("partidas conocidas", () => {
  const de = (n) => CLASICAS.find((k) => k.nombre === n);
  const p = { ...POR_DEFECTO, rondas: 10 };
  assert.deepEqual(partida(de("Ojo por ojo"), de("Siempre traiciona"), p), { a: 9, b: 14, cooperan: 1 });
  assert.deepEqual(partida(de("Ojo por ojo"), de("Rencorosa"), p), { a: 30, b: 30, cooperan: 20 });
  assert.deepEqual(partida(de("Ojo por ojo"), de("Ojo por ojo desconfiado"), p), { a: 25, b: 25, cooperan: 10 });
  assert.deepEqual([[1, 1], [1, 0], [0, 1], [0, 0]].map(([a, b]) => pago(p, a, b)), [3, 0, 5, 1]);
});

test("misma semilla, misma corrida; y las condiciones del dilema", () => {
  const correr = () => { const e = new Evolucion({ generaciones: 30 }, generador(9)); for (let i = 0; i < 30; i++) e.siguiente(); return e.resumen; };
  assert.deepEqual(correr(), correr());
  assert.deepEqual(condiciones(POR_DEFECTO), []);
  assert.deepEqual(condiciones({ T: 9, R: 3, P: 1, S: 0 }), ["2R > T + S"]);
  assert.equal(condiciones({ T: 1, R: 1, P: 1, S: 1 }).length, 1 + 1);
});

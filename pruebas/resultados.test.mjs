// Las cifras que citan la página y el README, con las semillas 1 a 40 y 500 generaciones.
import assert from "node:assert/strict";
import test from "node:test";
import { Evolucion, generador } from "../web/modelo.js";

function finales(acumular) {
  return Array.from({ length: 40 }, (_, i) => {
    const ev = new Evolucion({ acumular }, generador(i + 1));
    while (ev.generacion < 500) ev.siguiente();
    return ev.resumen.cooperacion;
  });
}

test("reiniciando la ganancia, 29 de 40 cooperan y 10 traicionan", () => {
  const f = finales(false);
  assert.equal(f.filter((x) => x > 0.8).length, 29);
  assert.equal(f.filter((x) => x < 0.2).length, 10);
});

test("con la regla de 2014, las 40 quedan entre 20 y 80 %", () => {
  assert.equal(finales(true).filter((x) => x > 0.8 || x < 0.2).length, 0);
});

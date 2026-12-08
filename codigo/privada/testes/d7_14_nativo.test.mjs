// D7 «Sem limites» (05/12/2026), lote 14: na app, uma resposta a trabalhar dá sinal de vida à parte nativa de
// minuto a minuto, e o telemóvel fica acordado enquanto os sinais chegarem (TrabalhoPrivadoServico), em vez de
// ao fim de 3 horas. Testes de privada/nativo.js, com a app e o relógio a fingir. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avisarEspera, avisarTrabalho, SINAL_DE_VIDA_MS } from '../nativo.js';

/** O relógio a fingir: guarda os setInterval em vez de os correr (o teste fá-los dar a volta quando quer). */
function relogioFalso(t) {
  const originais = { setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval };
  const ativos = new Map();
  let proximo = 1;
  globalThis.setInterval = (fn, ms) => {
    ativos.set(proximo, { fn, ms });
    return proximo++;
  };
  globalThis.clearInterval = (id) => ativos.delete(id);
  t.after(() => Object.assign(globalThis, originais));
  return {
    ativos,
    /** Passa *ms*: cada relógio ativo dá as voltas que lhe cabem. */
    passar(ms) {
      for (const { fn, ms: cada } of [...ativos.values()]) {
        for (let i = 0; i < Math.floor(ms / cada); i += 1) fn();
      }
    },
  };
}

const SINAL = { tipo: 'trabalho', a_trabalhar: true };

test('uma resposta de 4 horas dá sinal de vida de minuto a minuto, do começo ao fim', (t) => {
  const relogio = relogioFalso(t);
  const mensagens = [];
  const janela = { RecatoNativo: { postMessage: (texto) => mensagens.push(JSON.parse(texto)) } };
  avisarTrabalho(true, janela);
  assert.deepEqual(mensagens, [SINAL], 'O começo.');
  assert.equal(SINAL_DE_VIDA_MS, 60_000);
  relogio.passar(4 * 60 * 60 * 1000);
  assert.equal(mensagens.length, 1 + 4 * 60, 'Um sinal por minuto, também passadas as 3 horas de antes.');
  assert.ok(mensagens.every((m) => m.tipo === 'trabalho' && m.a_trabalhar === true));
  avisarTrabalho(false, janela);
  assert.deepEqual(mensagens.at(-1), { tipo: 'trabalho', a_trabalhar: false });
  assert.equal(relogio.ativos.size, 0, 'Acabada, os sinais param.');
  relogio.passar(10 * 60 * 1000);
  assert.equal(mensagens.length, 2 + 4 * 60);
});

test('à espera do «sim» da pessoa não há sinais; com a resposta, voltam', (t) => {
  const relogio = relogioFalso(t);
  const mensagens = [];
  const janela = { RecatoNativo: { postMessage: (texto) => mensagens.push(JSON.parse(texto)) } };
  avisarTrabalho(true, janela);
  avisarEspera(true, janela);
  relogio.passar(30 * 60 * 1000);
  assert.deepEqual(mensagens, [SINAL, { tipo: 'espera', a_espera: true }], 'Parada à espera, sem trabalho.');
  avisarEspera(false, janela);
  relogio.passar(2 * 60 * 1000);
  assert.deepEqual(mensagens.slice(2), [{ tipo: 'espera', a_espera: false }, SINAL, SINAL]);
  avisarTrabalho(false, janela);
  // Sem resposta a meio, a espera que acaba não traz sinais.
  avisarEspera(false, janela);
  relogio.passar(5 * 60 * 1000);
  assert.deepEqual(mensagens.at(-1), { tipo: 'espera', a_espera: false });
  assert.equal(relogio.ativos.size, 0);
});

test('fora da app não há a quem dar sinais', (t) => {
  const relogio = relogioFalso(t);
  assert.doesNotThrow(() => avisarTrabalho(true, {}));
  assert.doesNotThrow(() => avisarEspera(false, {}));
  assert.equal(relogio.ativos.size, 0);
});

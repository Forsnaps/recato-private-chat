// D7 «Sem limites» (05/12/2026), lote 14: os originais dos anexos vão todos com uma resposta à espera (era só 1 MB);
// o limite é o espaço que o browser ou o telemóvel dão. Testes de privada/espera.js e de originaisParaGuardar
// (anexos.js), com o IndexedDB a fingir. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { originaisParaGuardar } from '../anexos.js';
import { criarEsperas } from '../espera.js';
import { criarChaveDoNavegador } from '../navegador.js';

/** O IndexedDB a fingir, com *quota* carateres por valor guardado (o espaço do aparelho): acima dela, recusa. */
function armazem(quota = Infinity) {
  const dados = new Map();
  return {
    dados,
    ler: async (nome) => dados.get(nome),
    gravar: async (nome, valor) => {
      if (JSON.stringify(valor).length > quota) throw new DOMException('Sem espaço.', 'QuotaExceededError');
      dados.set(nome, valor);
    },
    apagar: async (nome) => { dados.delete(nome); },
    nomes: async () => [...dados.keys()],
  };
}

function esperasDe(a) {
  const chave = criarChaveDoNavegador({ ler: a.ler, gravar: a.gravar });
  return criarEsperas({ armazem: a, fechar: chave.fechar, abrir: chave.abrir, conta: 'https://acme.recato.ai' });
}

const mensagens = [{ papel: 'eu', texto: 'Resume isto.', anexos: [{ id: 1, nome: 'a.pdf' }, { id: 2, nome: 'b.pdf' }] }];
const ORIGINAIS = new Map([[1, Uint8Array.from({ length: 1200 * 1024 }, (_, i) => i % 7)],
  [2, Uint8Array.from({ length: 300 * 1024 }, (_, i) => i % 5)]]);
const registo = () => ({ id: 'r1', criado: Date.now(), fase: 'ronda',
  conversa: { mensagens, originais: originaisParaGuardar(mensagens, (id) => ORIGINAIS.get(id) || null) } });

test('com espaço, a espera guarda os originais todos, também acima de 1 MB', async () => {
  const esperas = esperasDe(armazem());
  const r = registo();
  assert.deepEqual(Object.keys(r.conversa.originais), ['1', '2']);
  await esperas.guardar(r);
  const [guardado] = await esperas.lista();
  assert.deepEqual(Object.keys(guardado.conversa.originais), ['1', '2'], 'Os dois, com 1,5 MB juntos.');
  assert.equal(guardado.conversa.originais[1], r.conversa.originais[1]);
});

test('sem espaço para os originais, a espera guarda-se sem eles (a resposta continua à espera)', async () => {
  const esperas = esperasDe(armazem(512 * 1024));
  await esperas.guardar(registo());
  const [guardado] = await esperas.lista();
  assert.deepEqual(guardado.conversa.originais, {});
  assert.deepEqual(guardado.conversa.mensagens, mensagens);
  assert.equal(guardado.fase, 'ronda');
});

test('sem espaço nem para a espera sem originais, o erro chega a quem guarda', async () => {
  const esperas = esperasDe(armazem(512 * 1024));
  // A chave das esperas cabe; a espera, mesmo sem originais, não.
  const grande = { id: 'r2', criado: Date.now(), fase: 'ronda',
    conversa: { mensagens: [{ papel: 'eu', texto: 'x'.repeat(600 * 1024) }], originais: {} } };
  await assert.rejects(esperas.guardar(grande), { name: 'QuotaExceededError' });
});

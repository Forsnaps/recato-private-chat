// D7 «Sem limites» (06/12/2026), lote 20, linha 91: a mensagem de erro de uma ação da app que falha vai inteira ao
// modelo (até aqui, os primeiros 500 carateres). Na conversa, a pessoa vê só que falhou. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { acoesDaPagina, fazerAcao, resultadoDaAcao } from '../acoes.js';

test('91: a mensagem de erro de uma ação que falha vai inteira, até ao que o modelo lê', async () => {
  const longa = `A validação falhou: ${'o campo «email» não é válido; '.repeat(100)}e o resto já não se viu.`;
  assert.ok(longa.length > 500);
  const acoes = acoesDaPagina({ validar: { soLeitura: true, executar: async () => { throw new Error(longa); } } });
  const feito = await fazerAcao(acoes, { nome: 'validar' });
  assert.deepEqual(feito, { ok: false, erro: 'falhou', mensagem: longa });
  assert.ok(resultadoDaAcao(feito).includes('não é válido; e o resto já não se viu.'), 'O modelo lê-a até ao fim.');
});

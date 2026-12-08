// D7 «Sem limites», lote 30 (06/12/2026, decisão 28): o erro de uma leitura de páginas digitalizadas e o de uma parte
// das fichas vão inteiros ao código do chat, no Python do ecrã (privada/anexos.js: eram os primeiros 500 carateres).
// O Python do ecrã é um a fingir, que guarda o que recebe. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fazerFichas, lerAsPaginas } from '../anexos.js';

/** Uma mensagem de erro comprida (mais do que os 500 carateres de antes), com o fim marcado. */
const erroComprido = () => `O modelo das imagens recusou o pedido: ${'a página tem demasiado detalhe; '.repeat(40)}`
  + 'FIM DA MENSAGEM';

test('D7: o erro de uma leitura de páginas vai inteiro ao código do chat (eram 500 carateres)', async () => {
  const mensagem = erroComprido();
  assert.ok(mensagem.length > 1000);
  const recebidos = [];
  const python = {
    paginas: async (json) => {
      const pedido = JSON.parse(json);
      recebidos.push(pedido);
      if (pedido.planear) return JSON.stringify({ pedidos: [{ chave: '7:2', paginas: [2], messages: [] }] });
      return JSON.stringify({ fim: { contexto: 'texto dos anexos' } });
    },
  };
  const lidos = { contexto: 'texto', anexos: [{ id: 7, nome: 'ata.pdf', mime: 'application/pdf' }],
    digitalizadas: [[7, 2]], imagens: [] };
  const contexto = await lerAsPaginas(lidos, [{ dados: new Uint8Array([1, 2, 3]) }], { python,
    desenhar: async (_dados, paginas) => paginas.map((pagina) => ({ pagina, jpeg: 'AAAA' })),
    chamar: async () => { throw new Error(mensagem); } });
  assert.equal(contexto, 'texto dos anexos');
  assert.equal(recebidos.length, 2);
  assert.deepEqual(recebidos[1].respostas, { '7:2': { erro: mensagem } }, 'O erro inteiro, até ao fim.');
});

test('D7: o erro de uma parte das fichas vai inteiro ao código do chat (eram 500 carateres)', async () => {
  const mensagem = erroComprido();
  const recebidos = [];
  const python = {
    fichas: async (json) => {
      const pedido = JSON.parse(json);
      recebidos.push(pedido);
      if (!pedido.respostas.length) return JSON.stringify({ pausa: { messages: [{ role: 'user', content: 'x' }] } });
      return JSON.stringify({ fim: { devolveu: '' } });
    },
  };
  const fichas = await fazerFichas('o texto dos anexos', 'Quanto custa a obra?', { python,
    chamar: async () => { throw new Error(mensagem); } });
  assert.equal(fichas, '', 'Uma parte que falha: fichas vazias, como antes (quem chama decide).');
  assert.equal(recebidos.length, 2);
  assert.deepEqual(recebidos[1].respostas, [{ erro: mensagem }], 'O erro inteiro, até ao fim.');
});

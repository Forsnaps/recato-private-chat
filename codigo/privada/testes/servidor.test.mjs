// Testes de privada/servidor.js (30/10/2026): o consumo de uma resposta, com
// o servidor do Recato a fingir (o fetch). Correm com: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';

import { criarServidor, ESPERAS_DO_CONSUMO_MS } from '../servidor.js';

const fetchVerdadeiro = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchVerdadeiro;
});

/** O servidor a fingir: responde por ordem (*respostas*: [status, corpo]) e guarda os pedidos. */
function servidorQueResponde(...respostas) {
  const pedidos = [];
  globalThis.fetch = async (endereco, opcoes) => {
    pedidos.push({ endereco, corpo: JSON.parse(opcoes.body), autorizacao: opcoes.headers.Authorization });
    const [status, corpo] = respostas.shift();
    return { ok: status < 400, status, json: async () => corpo };
  };
  return pedidos;
}

const usage = { prompt_tokens: 1228, completion_tokens: 610 };

test('o consumo vai com o número do pedido e a sessão; dito uma vez, chega', async () => {
  const pedidos = servidorQueResponde([200, { estado: 'cobrado' }]);
  const esperas = [];
  const servidor = criarServidor('https://acme.recato.ai', () => 'sessao-1', { esperar: async (ms) => esperas.push(ms) });
  assert.deepEqual(await servidor.consumo(usage, 300, '42'), { estado: 'cobrado' });
  assert.deepEqual(pedidos, [{ endereco: 'https://acme.recato.ai/fs_chat/privada/consumo',
    corpo: { entrada: 1228, saida: 610, imagens: 300, pedido: 42 }, autorizacao: 'Bearer sessao-1' }]);
  assert.deepEqual(esperas, []);
});

test('o consumo diz quantos tokens da entrada vieram da cache da caixa-forte, quando vieram (20/11/2026)', async () => {
  const pedidos = servidorQueResponde([200, { estado: 'cobrado' }], [200, { estado: 'cobrado' }]);
  const servidor = criarServidor('https://acme.recato.ai', () => 's', { esperar: async () => assert.fail('sem esperas') });
  await servidor.consumo({ ...usage, prompt_tokens_details: { cached_tokens: 1100 } }, 0, '43');
  await servidor.consumo({ ...usage, prompt_tokens_details: { cached_tokens: 0 } }, 0, '44');
  assert.deepEqual(pedidos.map((p) => p.corpo), [
    { entrada: 1228, saida: 610, imagens: 0, da_cache: 1100, pedido: 43 },
    { entrada: 1228, saida: 610, imagens: 0, pedido: 44 },
  ], 'Sem nada da cache, o corpo fica como antes.');
});

test('com o pedido ainda «a_correr» no carteiro, volta a dizê-lo, com esperas maiores, até ele acabar', async () => {
  // Achado no ensaio de 29/10/2026: a resposta chega inteira ao ecrã antes de o carteiro dar o pedido por acabado.
  const pedidos = servidorQueResponde([200, { estado: 'a_correr' }], [200, { estado: 'a_correr' }],
    [200, { estado: 'cobrado' }]);
  const esperas = [];
  const servidor = criarServidor('https://acme.recato.ai', () => 's', { esperar: async (ms) => esperas.push(ms) });
  assert.deepEqual(await servidor.consumo(usage, 0, 7), { estado: 'cobrado' });
  assert.equal(pedidos.length, 3);
  assert.deepEqual(esperas, ESPERAS_DO_CONSUMO_MS.slice(0, 2));
});

test('enquanto o carteiro disser «a_correr», volta a perguntar sem fim, com a última espera (D7)', async () => {
  // Sem desistir ao fim das quatro esperas (D7, 05/12/2026): o gasto real chega quando o carteiro acabar.
  const pedidos = servidorQueResponde(...Array.from({ length: 10 }, () => [200, { estado: 'a_correr' }]),
    [200, { estado: 'cobrado' }]);
  const esperas = [];
  const servidor = criarServidor('https://acme.recato.ai', () => 's', { esperar: async (ms) => esperas.push(ms) });
  assert.deepEqual(await servidor.consumo(usage, 0, 7), { estado: 'cobrado' });
  assert.equal(pedidos.length, 11);
  const ultima = ESPERAS_DO_CONSUMO_MS.at(-1);
  assert.deepEqual(esperas, [...ESPERAS_DO_CONSUMO_MS,
    ...Array.from({ length: 10 - ESPERAS_DO_CONSUMO_MS.length }, () => ultima)]);
});

test('um erro do servidor chega a quem chama com o estado, sem voltar a tentar', async () => {
  const pedidos = servidorQueResponde([404, { erro: 'sem_pedido' }]);
  const servidor = criarServidor('https://acme.recato.ai', () => 's', { esperar: async () => assert.fail('sem esperas') });
  await assert.rejects(servidor.consumo(usage), { status: 404, codigo: 'sem_pedido' });
  assert.equal(pedidos.length, 1);
  assert.equal('pedido' in pedidos[0].corpo, false, 'Sem número, o servidor junta-o ao pedido mais antigo.');
});

test('o aviso de uma falha do ecrã vai com a sessão e só com os códigos (04/11/2026)', async () => {
  const pedidos = servidorQueResponde([200, { ok: true }]);
  const servidor = criarServidor('https://acme.recato.ai', () => 'sessao-1');
  const campos = { onde: 'responder', motivo: 'acao', versao: '1.0.4', tipo: 'TypeError', sitio: 'privada.js:120:7' };
  assert.deepEqual(await servidor.avisarFalha(campos), { ok: true });
  assert.deepEqual(pedidos, [{ endereco: 'https://acme.recato.ai/fs_chat/privada/falha', corpo: campos,
    autorizacao: 'Bearer sessao-1' }]);
});

test('o porquê de um fluxo que acabou sem o fim: pergunta-se pelo número do pedido do carteiro (14/11/2026)', async () => {
  const pedidos = [];
  globalThis.fetch = async (endereco, opcoes) => {
    pedidos.push({ endereco, metodo: opcoes.method, autorizacao: opcoes.headers.Authorization });
    return { ok: true, status: 200, json: async () => ({ estado: 'cobrado_estimado', corte: 'saldo_em_uso' }) };
  };
  const servidor = criarServidor('https://acme.recato.ai', () => 'sessao-1');
  assert.equal(await servidor.corteDoFluxo({ pedidoDoCarteiro: '41' }), 'saldo_em_uso');
  assert.deepEqual(pedidos, [{ endereco: 'https://acme.recato.ai/fs_chat/privada/pedido/41', metodo: 'GET',
    autorizacao: 'Bearer sessao-1' }]);
  assert.equal(await servidor.corteDoFluxo({}), null, 'sem o número do pedido não se pergunta');
  assert.equal(pedidos.length, 1);
});

test('a conversa privada nunca se grava (19/11/2026): o ecrã já não tem as rotas do histórico', () => {
  const servidor = criarServidor('https://acme.recato.ai', () => 'sessao-1');
  for (const nome of ['lerCofre', 'gravarCofre', 'listarConversas', 'lerConversa', 'gravarConversa', 'apagarConversa']) {
    assert.equal(servidor[nome], undefined, nome);
  }
  const codigo = readFileSync(new URL('../servidor.js', import.meta.url), 'utf8');
  assert.doesNotMatch(codigo, /\/fs_chat\/privada\/(cofre|conversas?)\b/);
});

test('o aspeto da janela num site (29/11/2026): pede-se ao carteiro com o passe', async () => {
  const pedidos = [];
  globalThis.fetch = async (endereco, opcoes) => {
    pedidos.push({ endereco, metodo: opcoes.method, autorizacao: opcoes.headers.Authorization, corpo: opcoes.body });
    return { ok: true, status: 200, json: async () => ({ titulo: 'Acme', cor: '#0A7E5C', sites: ['https://acme.pt'],
      logotipo: null, disponivel: true }) };
  };
  const aspeto = await criarServidor('https://acme.recato.ai', () => 'passe-1').aspeto();
  assert.equal(aspeto.titulo, 'Acme');
  assert.deepEqual(pedidos, [{ endereco: 'https://acme.recato.ai/fs_chat/janela/aspeto', metodo: 'GET',
    autorizacao: 'Bearer passe-1', corpo: undefined }]);
});

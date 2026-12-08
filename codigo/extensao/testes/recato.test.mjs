// Testes da ponte entre a página do Recato e a extensão (extensao/recato.js), com a página e a API do browser a
// fingir. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

const ORIGEM = 'https://ana.recato.ai';
const janela = new EventTarget();
const enviadas = [];
janela.postMessage = (dados, origem) => enviadas.push({ dados, origem });
const pedidosAoFundo = [];
globalThis.window = janela;
globalThis.location = { origin: ORIGEM };
globalThis.chrome = {
  runtime: {
    getManifest: () => ({ version: '1.0.15' }),
    // O fundo a fingir: cada pedido fica à espera de que o teste lhe responda (ou o faça falhar).
    sendMessage: (pedido) => new Promise((resolve, reject) => pedidosAoFundo.push({ pedido, resolve, reject })),
  },
};
await import('../recato.js');

/** O relógio a fingir: guarda os setInterval em vez de os correr (o teste chama-os quando quer). */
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
  return ativos;
}

/** Uma mensagem da página (ou de outra janela, ou de outra origem) para a extensão. */
function daPagina(dados, { origem = ORIGEM, fonte = janela } = {}) {
  const evento = new Event('message');
  Object.defineProperties(evento, { data: { value: dados }, origin: { value: origem }, source: { value: fonte } });
  janela.dispatchEvent(evento);
}

/** O que a extensão disse à página desde a última vez (sempre só para a origem da própria página). */
function respostas() {
  return enviadas.splice(0).map(({ dados, origem }) => {
    assert.equal(origem, ORIGEM);
    return dados.recato_privada;
  });
}

const aResposta = () => new Promise((fim) => setImmediate(fim));

test('abrir: sinal de vida logo e de 2 em 2 s enquanto o fundo abre o ecrã; com o ecrã aberto, o sinal para', async (t) => {
  const intervalos = relogioFalso(t);
  daPagina({ recato_privada: 'abrir', sessao: 's-1', carteiro: ORIGEM, prazo: 600, lingua: 'pt_PT' });
  assert.deepEqual(respostas(), ['a_abrir']);
  assert.deepEqual(pedidosAoFundo.map((p) => p.pedido),
    [{ tipo: 'abrir', sessao: 's-1', carteiro: ORIGEM, prazo: 600, lingua: 'pt_PT' }]);
  assert.deepEqual([...intervalos.values()].map((i) => i.ms), [2000]);
  // Um browser ocupado: passam 6 s sem o fundo responder e a página continua a ter sinal de vida (antes desistia
  // aos 5 s, com o ecrã a abrir).
  const [sinal] = intervalos.values();
  sinal.fn();
  sinal.fn();
  sinal.fn();
  assert.deepEqual(respostas(), ['a_abrir', 'a_abrir', 'a_abrir']);
  pedidosAoFundo.shift().resolve({ aberta: true });
  await aResposta();
  assert.deepEqual(respostas(), ['aberta']);
  assert.equal(intervalos.size, 0, 'o sinal de vida tem de parar quando o fundo responde');
});

test('abrir: recusado pelo fundo, ou com o fundo morto a meio, diz «recusada» e o sinal para', async (t) => {
  const intervalos = relogioFalso(t);
  daPagina({ recato_privada: 'abrir', sessao: 's-2', carteiro: ORIGEM });
  pedidosAoFundo.shift().resolve({ aberta: false });
  await aResposta();
  assert.deepEqual(respostas(), ['a_abrir', 'recusada']);
  assert.equal(intervalos.size, 0);

  daPagina({ recato_privada: 'abrir', sessao: 's-3', carteiro: ORIGEM });
  pedidosAoFundo.shift().reject(new Error('The message port closed before a response was received.'));
  await aResposta();
  assert.deepEqual(respostas(), ['a_abrir', 'recusada']);
  assert.equal(intervalos.size, 0);
});

test('só responde à própria página: «ola» dá «estou» com a versão; outras janelas e origens ficam sem nada', (t) => {
  const intervalos = relogioFalso(t);
  daPagina({ recato_privada: 'ola' });
  assert.deepEqual(enviadas.splice(0), [{ dados: { recato_privada: 'estou', versao: '1.0.15' }, origem: ORIGEM }]);
  daPagina({ recato_privada: 'abrir', sessao: 's-4', carteiro: ORIGEM }, { origem: 'https://outra.example' });
  daPagina({ recato_privada: 'abrir', sessao: 's-4', carteiro: ORIGEM }, { fonte: {} });
  daPagina('abrir');
  assert.deepEqual(enviadas, []);
  assert.deepEqual(pedidosAoFundo, []);
  assert.equal(intervalos.size, 0);
});

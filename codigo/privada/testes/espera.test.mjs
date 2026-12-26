// Testes de privada/espera.js (28/10/2026, pedido do Pedro: fechar o separador
// não interrompe a resposta): o que fica guardado neste aparelho, cifrado, e a
// resposta que o carteiro guardou, lida aos bocados e aberta como o SDK a
// abre (com a resposta verdadeira da caixa-forte de dados/). O que o ecrã faz
// com isto está em espera_no_ecra.test.mjs. Correm com: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { aleatorio } from '../bytes.js';
import {
  bytesDaResposta, comAsPorLerNoFim, criarEsperas, criarRegisto, fluxoGuardado, INTERVALO_MS, PRAZO_DIAS, quandoAVista,
  semAsPorLer,
} from '../espera.js';
import { criarChaveDoNavegador } from '../navegador.js';
import { RespostaParada } from '../pesquisa.js';

/** O IndexedDB a fingir: o que lá fica guardado vê-se, para conferir que vai cifrado. */
function armazem() {
  const dados = new Map();
  return {
    dados,
    ler: async (nome) => dados.get(nome),
    gravar: async (nome, valor) => { dados.set(nome, valor); },
    apagar: async (nome) => { dados.delete(nome); },
    nomes: async () => [...dados.keys()],
  };
}

/** As esperas de uma conta, com a chave do browser (WebCrypto, não exportável) no mesmo armazém. */
function esperasDe(a, conta = 'https://acme.recato.ai') {
  const chave = criarChaveDoNavegador({ ler: a.ler, gravar: a.gravar });
  return criarEsperas({ armazem: a, fechar: chave.fechar, abrir: chave.abrir, conta });
}

test('a espera fica guardada cifrada, só desta conta, e apaga-se quando a resposta fica mostrada', async () => {
  const a = armazem();
  const esperas = esperasDe(a);
  const registo = { id: 'r1', criado: Date.now(), fase: 'ronda', conversa: { mensagens: [{ papel: 'eu', texto: 'segredo da Ana' }] },
    ronda: { numero: 'n1', segredo: { id: 's', data: 'AAAA' }, mensagens: [] } };
  await esperas.guardar(registo);
  const guardado = JSON.stringify([...a.dados.values()]);
  assert.ok(!guardado.includes('segredo da Ana'), 'Nada da conversa fica em claro.');
  assert.deepEqual(await esperas.lista(), [registo]);
  assert.deepEqual(await esperasDe(a, 'https://outra.recato.ai').lista(), [], 'Cada conta tem as suas.');
  await esperas.apagar('r1');
  assert.deepEqual(await esperas.lista(), []);
});

test('pela ordem em que ficaram; as que passaram dos 7 dias, ou já não abrem, apagam-se', async () => {
  assert.equal(PRAZO_DIAS, 7, 'O mesmo prazo do servidor (decisão do Pedro, 28/10/2026).');
  const a = armazem();
  const esperas = esperasDe(a);
  const agora = Date.now();
  await esperas.guardar({ id: 'nova', criado: agora - 1000 });
  await esperas.guardar({ id: 'velha', criado: agora - 8 * 86400_000 });
  await esperas.guardar({ id: 'antiga', criado: agora - 5000 });
  a.dados.set('privada.espera.https://acme.recato.ai.estragada', { iv: 'AAAAAAAAAAAAAAAA', dados: 'AAAA' });
  assert.deepEqual((await esperas.lista(agora)).map((r) => r.id), ['antiga', 'nova']);
  assert.deepEqual([...a.dados.keys()].filter((n) => !n.includes('chave') && n !== 'dispositivo').sort(),
    ['privada.espera.https://acme.recato.ai.antiga', 'privada.espera.https://acme.recato.ai.nova']);
});

test('noutro browser (outra chave do browser), as esperas deste não abrem', async () => {
  const a = armazem();
  await esperasDe(a).guardar({ id: 'r1', criado: Date.now() });
  a.dados.delete('dispositivo');
  assert.deepEqual(await esperasDe(a).lista(), []);
});

/** O carteiro a fingir: a resposta guardada vai chegando (*leituras*, uma por pergunta). */
function servidorCom(leituras) {
  const pedidos = [];
  return {
    pedidos,
    async lerResposta(numero, desde) {
      pedidos.push({ numero, desde });
      const lida = leituras.shift();
      if (!lida) throw Object.assign(new Error('HTTP 404'), { status: 404 });
      return { estado_http: 200, cabecalho_pedido: ':x:', cabecalho_resposta: ':y:', pedido: 7, mais: false, ...lida };
    },
  };
}

const base64 = (texto) => Buffer.from(texto).toString('base64');

async function todos(iteravel) {
  const lidos = [];
  for await (const x of iteravel) lidos.push(x);
  return lidos;
}

test('a resposta que ainda está a chegar lê-se aos bocados, a perguntar de segundo a segundo, até ao fim', async () => {
  const servidor = servidorCom([
    { estado: 'a_receber', bocados: [base64('um')], seguinte: 1 },
    { estado: 'a_receber', bocados: [], seguinte: 1 },
    { estado: 'a_receber', bocados: [base64('dois'), base64('três')], seguinte: 3, mais: true },
    { estado: 'completa', bocados: [base64('quatro')], seguinte: 4 },
  ]);
  const esperas = [];
  let primeira = null;
  const bocados = await todos(bytesDaResposta(servidor, 'n1', { esperar: async (ms) => esperas.push(ms),
    aoComecar: (l) => { primeira = l; } }));
  assert.deepEqual(bocados.map((b) => Buffer.from(b).toString()), ['um', 'dois', 'três', 'quatro']);
  assert.deepEqual(servidor.pedidos.map((p) => p.desde), [0, 1, 1, 3], 'Só pede o que ainda não tem.');
  assert.deepEqual(esperas, [INTERVALO_MS, INTERVALO_MS], 'Com «mais», pede logo o resto, sem esperar.');
  assert.equal(primeira.pedido, 7);
});

test('sem a resposta no servidor, com erro da caixa-forte, cortada ou parada: cada uma diz o seu', async () => {
  const semEspera = { esperar: async () => {} };
  await assert.rejects(todos(bytesDaResposta(servidorCom([]), 'n1', semEspera)), { status: 404 });
  await assert.rejects(todos(bytesDaResposta(servidorCom([{ estado: 'completa', estado_http: 500, bocados: [],
    seguinte: 0 }]), 'n1', semEspera)), { status: 500 });
  await assert.rejects(todos(bytesDaResposta(servidorCom([{ estado: 'cortada', bocados: [base64('x')], seguinte: 1 }]),
    'n1', semEspera)), { codigo: 'cortada' });
  const lidos = [];
  await assert.rejects(async () => {
    for await (const b of bytesDaResposta(servidorCom([{ estado: 'parada', bocados: [base64('meia')], seguinte: 1 }]),
      'n1', semEspera)) lidos.push(b);
  }, RespostaParada);
  assert.equal(lidos.length, 1, 'Parada no «Parar»: o que chegou fica.');
  const paragem = new AbortController();
  paragem.abort();
  await assert.rejects(todos(bytesDaResposta(servidorCom([]), 'n1', { ...semEspera, sinal: paragem.signal })),
    RespostaParada);
});

test('o fluxo guardado abre-se como o do SDK, com o número do pedido para o consumo', async () => {
  const dados = JSON.parse(readFileSync(new URL('./dados/resposta_da_caixa_forte.json', import.meta.url), 'utf8'));
  const corpo = Buffer.from(dados.corpo, 'base64');
  const metade = Math.floor(corpo.length / 2);
  const servidor = servidorCom([
    { estado: 'a_receber', bocados: [corpo.subarray(0, metade).toString('base64')], seguinte: 1,
      cabecalho_pedido: dados.cabecalhoDoPedido, cabecalho_resposta: dados.cabecalhoDaResposta, pedido: 42 },
    { estado: 'completa', bocados: [corpo.subarray(metade).toString('base64')], seguinte: 2,
      cabecalho_pedido: dados.cabecalhoDoPedido, cabecalho_resposta: dados.cabecalhoDaResposta, pedido: 42 },
  ]);
  const fluxo = await fluxoGuardado({ servidor, numero: 'n1', segredo: { id: 's', data: dados.segredo },
    esperar: async () => {} });
  assert.equal(fluxo.pedidoDoCarteiro, 42);
  assert.equal(fluxo.gastoContado, false, 'Ninguém disse ainda o consumo: quem a lê di-lo.');
  const pedacos = await todos(fluxo);
  assert.equal(pedacos.map((p) => p.choices?.[0]?.delta?.content || '').join(''), dados.texto);
});

test('o fluxo guardado diz se o consumo dele já foi dito (o ecrã de antes de fechar, ou a estimativa)', async () => {
  const dados = JSON.parse(readFileSync(new URL('./dados/resposta_da_caixa_forte.json', import.meta.url), 'utf8'));
  const servidor = servidorCom([{ estado: 'completa', bocados: [dados.corpo], seguinte: 1, gasto_contado: true,
    cabecalho_pedido: dados.cabecalhoDoPedido, cabecalho_resposta: dados.cabecalhoDaResposta, pedido: 42 }]);
  const fluxo = await fluxoGuardado({ servidor, numero: 'n1', segredo: { id: 's', data: dados.segredo },
    esperar: async () => {} });
  assert.equal(fluxo.gastoContado, true);
  assert.equal((await todos(fluxo)).map((p) => p.choices?.[0]?.delta?.content || '').join(''), dados.texto);
});

test('sem o segredo, ou sem a resposta no servidor, o fluxo guardado falha logo (pede-se outra vez)', async () => {
  await assert.rejects(fluxoGuardado({ servidor: servidorCom([]), numero: 'n1', segredo: null, esperar: async () => {} }),
    { codigo: 'segredo' });
  await assert.rejects(fluxoGuardado({ servidor: servidorCom([]), numero: 'n1',
    segredo: { data: Buffer.from(aleatorio(32)).toString('base64') }, esperar: async () => {} }), { status: 404 });
});

test('a espera só se dá por acabada com o ecrã à vista: escondido (o separador fechado ainda vivo), quando voltar', async () => {
  // Achado no Chrome do Android (30/10/2026): o separador fechado fica vivo uns segundos e acabava a resposta sozinho.
  const documento = new EventTarget();
  documento.visibilityState = 'visible';
  const feitos = [];
  await quandoAVista(documento, async () => {
    await new Promise(setImmediate);
    feitos.push('à vista');
  }, () => feitos.push('depois'));
  assert.deepEqual(feitos, ['à vista'], 'À vista: já, e acaba com ela feita.');
  documento.visibilityState = 'hidden';
  await quandoAVista(documento, () => feitos.push('à vista'), () => feitos.push('depois'));
  documento.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(feitos, ['à vista'], 'Escondido: ainda não.');
  documento.visibilityState = 'visible';
  documento.dispatchEvent(new Event('visibilitychange'));
  documento.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(feitos, ['à vista', 'depois'], 'De volta à vista: uma vez só.');
});

test('cortada pelo saldo (14/11/2026): lê-se o que chegou, e quem volta acaba a resposta com o porquê', async () => {
  const semEspera = { esperar: async () => {} };
  const bocados = await todos(bytesDaResposta(servidorCom([{ estado: 'cortada', corte: 'sem_saldo',
    bocados: [base64('meia')], seguinte: 1 }]), 'n1', semEspera));
  assert.deepEqual(bocados.map((b) => Buffer.from(b).toString()), ['meia'],
    'não se pede outra vez: pagava-se de novo o que já se tinha lido');
});

// O que a pessoa escreve a meio de uma resposta (24/12/2026): só ia para a espera com a ronda seguinte, e perdia-se se o
// ecrã fechasse antes dela.
test('o que se escreve a meio fica logo na espera, com a ronda em curso; retomada, junta-se-lhe o que vier', async () => {
  const esperas = esperasDe(armazem());
  const porLer = [];
  const dados = { fase: 'ronda', conversa: { mensagens: [{ papel: 'eu', texto: 'Marca a reunião.' }] },
    ronda: { numero: 'n1', segredo: null, mensagens: [] } };
  const registo = criarRegisto('r1', { esperas: () => esperas, porLer: () => [...porLer] });
  await registo.outraVez();
  assert.deepEqual(await esperas.lista(), [], 'Sem nada gravado ainda, vai com a primeira gravação.');
  await registo.gravar(dados);
  porLer.push('Afinal é quarta.');
  await registo.outraVez();
  const [guardado] = await esperas.lista();
  assert.deepEqual(guardado, { ...dados, id: 'r1', criado: guardado.criado, porLer: ['Afinal é quarta.'] });
  // O ecrã fechou e voltou a abrir, com a mesma ronda ainda a chegar.
  const retomado = criarRegisto('r1', { esperas: () => esperas, porLer: () => [...porLer], gravado: guardado });
  porLer.push('E avisa a Ana.');
  await retomado.outraVez();
  const [outra] = await esperas.lista();
  assert.deepEqual([outra.porLer, outra.ronda], [['Afinal é quarta.', 'E avisa a Ana.'], dados.ronda]);
  // A ronda seguinte já as leva: o que está por ler é o de agora, não o de quando a resposta se retomou.
  porLer.length = 0;
  await retomado.gravar({ ...dados, ronda: { ...dados.ronda, numero: 'n2' } });
  const [depois] = await esperas.lista();
  assert.deepEqual([depois.porLer, depois.ronda.numero], [[], 'n2']);
});

test('grava-se uma vez de cada vez, pela ordem; sem espaço a resposta continua, e o que se apagou não volta', async () => {
  const feito = [];
  let soltar;
  const presa = new Promise((resolver) => { soltar = resolver; });
  const esperas = {
    guardar: async ({ fase }) => {
      if (fase === 'preparar') await presa;
      feito.push(`guardar ${fase}`);
      if (fase === 'ronda 1') throw new DOMException('Sem espaço.', 'QuotaExceededError');
    },
    apagar: async (id) => { feito.push(`apagar ${id}`); },
  };
  const registo = criarRegisto('r1', { esperas: () => esperas, porLer: () => [] });
  const gravadas = ['preparar', 'ronda 1', 'ronda 2'].map((fase) => registo.gravar({ fase }));
  const apagado = registo.apagar();
  registo.outraVez();
  soltar();
  await apagado;
  await registo.outraVez();
  assert.deepEqual(feito, ['guardar preparar', 'guardar ronda 1', 'guardar ronda 2', 'apagar r1']);
  assert.deepEqual(await Promise.all(gravadas), [true, false, true], 'Quem gravou sabe se ficou.');
  // Antes de as esperas da conta estarem prontas, não há onde guardar.
  const cedo = criarRegisto('r2', { esperas: () => null, porLer: () => [] });
  await cedo.gravar({ fase: 'preparar' });
  assert.equal(await cedo.meu(), false);
});

test('cada ecrã sabe se o que está guardado ainda é o dele, ou se outro o continuou ou apagou (24/12/2026)', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const depois = () => t.mock.timers.tick(5);
  const deste = esperasDe(armazem());
  let semEspaco = false;
  const esperas = { ...deste, guardar: async (registo) => {
    if (semEspaco) throw new DOMException('Sem espaço.', 'QuotaExceededError');
    await deste.guardar(registo);
  } };
  await esperas.guardar({ id: 'r0', criado: Date.now() });
  depois();
  const abrir = (gravado = null) => criarRegisto('r1', { esperas: () => esperas, porLer: () => [], gravado });
  const primeiro = abrir();
  await primeiro.gravar({ fase: 'preparar' });
  depois();
  await primeiro.gravar({ fase: 'ronda' });
  assert.equal(await primeiro.meu(), true);
  // Sem espaço, fica o que já lá estava, que também é dele. Sem se conseguir ler o que lá está, não se sabe.
  depois();
  semEspaco = true;
  await primeiro.gravar({ fase: 'ronda' });
  semEspaco = false;
  assert.equal(await primeiro.meu(), true);
  esperas.lista = async () => { throw new Error('sem IndexedDB'); };
  assert.equal(await primeiro.meu(), false);
  esperas.lista = deste.lista;
  // Outro ecrã retoma-o: enquanto não grava nada, é dos dois; depois, só dele.
  const segundo = abrir((await esperas.lista())[1]);
  assert.deepEqual([await primeiro.meu(), await segundo.meu()], [true, true]);
  depois();
  await segundo.outraVez();
  assert.deepEqual([await primeiro.meu(), await segundo.meu()], [false, true]);
  await segundo.apagar();
  assert.deepEqual([await primeiro.meu(), await segundo.meu()], [false, false]);
});

test('o que o modelo ainda não leu não vai no histórico, e passa para depois da resposta que o apanhou', () => {
  const [pergunta, lida, uma, outra, resposta] = [{ papel: 'eu', texto: 'Marca a reunião.' },
    { papel: 'eu', texto: 'É em Lisboa.', aMeio: 'entregue' }, { papel: 'eu', texto: 'Afinal é quarta.', aMeio: 'a_caminho' },
    { papel: 'eu', texto: 'E avisa a Ana.', aMeio: 'a_caminho' }, { papel: 'recato', texto: 'Marquei.' }];
  const fila = [{ entrada: uma }, { entrada: outra }];
  assert.deepEqual(semAsPorLer([pergunta, lida, uma, outra, resposta], fila), [pergunta, lida, resposta]);
  assert.deepEqual(comAsPorLerNoFim([pergunta, lida, uma, outra, resposta], fila), [pergunta, lida, resposta, uma, outra]);
});

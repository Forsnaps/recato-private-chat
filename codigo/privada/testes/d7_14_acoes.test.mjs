// D7 «Sem limites» (05/12/2026), lote 14: as ações da app na janela do Recato.
// - 568: o resultado de uma ação vem inteiro do carregador e o modelo lê-o aos bocados (ler_resultado_da_app); até aí
//   cortava-se nos 30 000 carateres e o resto perdia-se.
// - 569: o carregador põe a versão dele na ligação da janela; a um com versão, a janela pergunta a lista das ações
//   antes de cada resposta, sem prazo (só o «Parar»). Até aí esperava 3 s e, sem resposta à 1.ª, nunca mais perguntava.
// Testes de privada/acoes.js, navegador.js, plataforma.js e carregador.js. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  acoesDaPagina, acoesValidas, BOCADO_DO_RESULTADO, bocadoDoResultado, fazerAcao, ferramentasDaJanela,
  LER_RESULTADO_DA_APP, PREFIXO_DAS_ACOES, resultadoDaAcao, resultadoParaAJanela, VERSAO_DO_CARREGADOR,
} from '../acoes.js';
import { aMensagemDaJanela, enderecoDaJanela } from '../carregador.js';
import { acoesDoSite, carregadorDaLigacao, fazerNoSite, PRAZO_DA_LISTA_DAS_ACOES_MS } from '../navegador.js';
import { pedidoAoModelo, responder } from '../pesquisa.js';
import { criarPlataforma } from '../plataforma.js';

const JANELA = 'https://janela.recato.ai';
const SITE = 'https://cliente.oficina.pt';
/** Um resultado com *n* carateres, todos diferentes de 10 em 10, para se ver que os bocados se juntam certos. */
const resultadoCom = (n) => Array.from({ length: Math.ceil(n / 10) }, (_, i) => `<${String(i).padStart(8, '0')}>`)
  .join('').slice(0, n);
const RELATORIO = { relatorio: { titulo: 'Relatório', soLeitura: true, executar: () => resultadoCom(75_000) } };

/** O site (com o carregador) e a janela a fingir, ligados como no browser (como em acoes.test.mjs). Com *ocupado*, o
 *  site só atende quando se chamar *atender()* (a página da app ocupada). Os prazos que a janela marca ficam em
 *  *prazos*. */
function siteComJanela({ acoes, ocupado = false } = {}) {
  const ouvintes = { site: [], janela: [] };
  const site = {};
  const prazos = [];
  const janela = {
    addEventListener: (_t, f) => ouvintes.janela.push(f),
    removeEventListener: (_t, f) => { ouvintes.janela = ouvintes.janela.filter((g) => g !== f); },
    setTimeout: (f, ms) => { prazos.push(ms); return setTimeout(f, ms); },
    clearTimeout,
  };
  const entregar = (lista, evento) => lista.forEach((f) => f(evento));
  janela.postMessage = (dados, origem) => {
    if (origem === JANELA) entregar(ouvintes.janela, { source: site, origin: SITE, data: structuredClone(dados) });
  };
  const porAtender = [];
  site.postMessage = (dados, origem) => {
    if (origem !== SITE) return;
    const evento = { source: janela, origin: JANELA, data: structuredClone(dados) };
    if (ocupado) porAtender.push(evento);
    else entregar(ouvintes.site, evento);
  };
  janela.parent = site;
  const iframe = { contentWindow: janela };
  ouvintes.site.push((evento) => aMensagemDaJanela(evento, { iframe, origem: JANELA, fechar() {}, passeNovo() {},
    acoes }));
  const atender = () => porAtender.splice(0).forEach((evento) => entregar(ouvintes.site, evento));
  return { janela, ouvintes, prazos, atender };
}

/** Uma janela do Recato em janela.recato.ai, aberta com a *ligacao* (como em navegador.test.mjs). */
function janelaComLigacao(ligacao, separador = new Map()) {
  const url = new URL(ligacao);
  const j = {
    location: {
      get hash() { return url.hash; },
      get pathname() { return url.pathname; },
      get search() { return url.search; },
      protocol: url.protocol,
      hostname: url.hostname,
      ancestorOrigins: [SITE],
    },
    history: { replaceState() { url.hash = ''; } },
    sessionStorage: { getItem: (k) => separador.get(k) ?? null, setItem: (k, v) => separador.set(k, String(v)) },
    top: {},
  };
  j.self = j;
  return j;
}

// ── 568: o resultado aos bocados ──

test('568: o carregador manda o resultado inteiro à janela (ia cortado nos 30 000 carateres)', async () => {
  const texto = resultadoCom(75_000);
  assert.deepEqual(resultadoParaAJanela(texto), { resultado: texto, tamanho: 75_000 });
  const { janela } = siteComJanela({ acoes: () => acoesDaPagina(RELATORIO) });
  const feito = await fazerNoSite(SITE, 'relatorio', {}, {}, janela);
  assert.equal(feito.ok, true);
  assert.equal(feito.resultado, texto, 'Chega inteiro à janela.');
});

test('568: o modelo lê o 1.º bocado, sabe quanto há ao todo e pede os seguintes até ao fim', () => {
  const texto = resultadoCom(75_000);
  const resultados = [];
  const primeiro = resultadoDaAcao({ ok: true, resultado: texto, tamanho: texto.length }, resultados);
  assert.equal(BOCADO_DO_RESULTADO, 30_000);
  assert.ok(primeiro.startsWith(texto.slice(0, BOCADO_DO_RESULTADO)));
  assert.equal(primeiro.slice(BOCADO_DO_RESULTADO), '\n\n[Resultado 1 da app: carateres 1 a 30000 de 75000. Para '
    + 'leres o resto, chama ler_resultado_da_app com resultado 1 e desde 30000 (a ação não se volta a fazer).]');
  assert.deepEqual(resultados, [texto], 'A janela guarda-o inteiro durante a resposta.');

  const segundo = bocadoDoResultado(resultados, { resultado: 1, desde: 30_000 });
  assert.match(segundo, new RegExp('\\[Resultado 1 da app: carateres 30001 a 60000 de 75000\\. Para leres o resto, '
    + 'chama ler_resultado_da_app com resultado 1 e desde 60000'));
  const terceiro = bocadoDoResultado(resultados, { resultado: 1, desde: 60_000 });
  assert.match(terceiro, /\[Resultado 1 da app: carateres 60001 a 75000 de 75000; é o fim\.\]$/);
  const semNota = (bocado) => bocado.replace(/\n\n\[Resultado 1 da app: [^\]]*\]$/, '');
  assert.equal(semNota(primeiro) + semNota(segundo) + semNota(terceiro), texto, 'Os bocados juntam-se sem falhas.');

  // Um segundo resultado grande na mesma resposta é o 2; um pequeno vai inteiro, sem nota.
  assert.match(resultadoDaAcao({ ok: true, resultado: resultadoCom(40_000) }, resultados), /resultado 2 e desde 30000/);
  assert.equal(resultadoDaAcao({ ok: true, resultado: 'pequeno' }, resultados), 'pequeno');
  assert.equal(resultados.length, 2);
  // Em inglês, para a conversa em inglês.
  assert.match(bocadoDoResultado(resultados, { resultado: 2, desde: 30_000 }, 'en'),
    /\[App result 2: characters 30001 to 40000 of 40000; that is the end\.\]$/);
});

test('568: os bocados que não há dizem-se ao modelo, e um carregador antigo (já cortado) também', () => {
  const resultados = [resultadoCom(40_000)];
  for (const argumentos of [{ resultado: 2, desde: 0 }, { resultado: 0, desde: 0 }, {}, null]) {
    assert.match(JSON.parse(bocadoDoResultado(resultados, argumentos)).error,
      /^Não há esse resultado nesta resposta, ou já não está guardado/);
  }
  assert.match(JSON.parse(bocadoDoResultado(resultados, { resultado: 1, desde: 40_000 })).error,
    /^O resultado 1 tem 40000 carateres: já o leste até ao fim\./);
  // Um carregador de antes de 05/12/2026 manda só os primeiros 30 000, com o tamanho que tinha.
  const antigo = resultadoDaAcao({ ok: true, resultado: 'x'.repeat(30_000), tamanho: 75_000 }, resultados);
  assert.match(antigo, new RegExp('\\[Resultado cortado: a app devolveu 75000 carateres, mas a janela da app \\(de '
    + 'uma versão anterior\\) só passou os primeiros 30000\\.'));
  assert.equal(resultados.length, 1, 'Esse não se guarda: não há resto para ler.');
});

test('568: a ferramenta que lê o resto vai com as ações da app (e só com elas) e corre na resposta', async () => {
  const acoes = acoesValidas(acoesDaPagina(RELATORIO).lista);
  assert.deepEqual(ferramentasDaJanela([], 'pt'), []);
  const ferramentas = ferramentasDaJanela(acoes, 'pt');
  assert.deepEqual(ferramentas.map((f) => f.function.name), ['app_relatorio', LER_RESULTADO_DA_APP]);
  assert.deepEqual(ferramentas[1].function.parameters.required, ['resultado', 'desde']);
  assert.ok(!LER_RESULTADO_DA_APP.startsWith(PREFIXO_DAS_ACOES), 'Não se confunde com uma ação da app.');
  assert.ok(pedidoAoModelo([], { acoes: ferramentas }).tools.some((f) => f.function.name === LER_RESULTADO_DA_APP));

  // Como em privada.js (acoesDaResposta): a ação pelo carregador; o resto, dos resultados desta resposta.
  const texto = resultadoCom(75_000);
  const resultados = [];
  const doCarregador = acoesDaPagina(RELATORIO);
  const executar = async (nome, argumentos) => (nome === LER_RESULTADO_DA_APP
    ? bocadoDoResultado(resultados, argumentos)
    : resultadoDaAcao(await fazerAcao(doCarregador, { nome: nome.slice(PREFIXO_DAS_ACOES.length), argumentos }),
      resultados));
  const pedidos = [];
  const fluxo = async function* fluxo(...pedacos) { for (const p of pedacos) yield p; };
  const chamada = (id, nome, argumentos) => ({ choices: [{ delta: { tool_calls: [{ index: 0, id, type: 'function',
    function: { name: nome, arguments: argumentos } }] } }] });
  const rondas = [
    [chamada('c1', 'app_relatorio', '{}')],
    [chamada('c2', LER_RESULTADO_DA_APP, '{"resultado":1,"desde":30000}')],
    [chamada('c3', LER_RESULTADO_DA_APP, '{"resultado":1,"desde":60000}')],
    [{ choices: [{ delta: { content: 'Li o relatório todo.' } }] }],
  ];
  const resposta = await responder({
    mensagens: [{ role: 'user', content: 'Lê o relatório.' }],
    pedir: async (pedido) => { pedidos.push(structuredClone(pedido)); return fluxo(...rondas[pedidos.length - 1]); },
    confirmar: async () => true, pesquisar: async () => '{}',
    acoes: { ferramentas, executar },
  });
  assert.equal(resposta, 'Li o relatório todo.');
  const lidos = pedidos.at(-1).messages.filter((m) => m.role === 'tool').map((m) => m.content);
  assert.equal(lidos.length, 3);
  assert.equal(lidos.map((bocado) => bocado.replace(/\n\n\[Resultado 1 da app: [^\]]*\]$/, '')).join(''), texto,
    'O modelo leu o resultado todo, aos bocados.');
});

// ── 569: a lista das ações, antes de cada resposta ──

test('569: o carregador põe a versão dele na ligação da janela, e a janela guarda-a no separador', () => {
  assert.equal(VERSAO_DO_CARREGADOR, 2);
  const ligacao = enderecoDaJanela(JANELA, { sessao: 'p.1', carteiro: 'https://acme.recato.ai', prazo: 3600 });
  assert.equal(new URLSearchParams(new URL(ligacao).hash.slice(1)).get('carregador'), '2');

  const separador = new Map();
  const j = janelaComLigacao(ligacao, separador);
  assert.equal(carregadorDaLigacao(j), 2);
  j.history.replaceState();
  assert.equal(carregadorDaLigacao(j), 2, 'Depois de a sessão tirar a ligação (e ao recarregar), a do separador.');
  // Um carregador antigo (sem versão), mesmo com outra guardada no separador: o que vem na ligação manda.
  const antiga = janelaComLigacao(`${JANELA}/#sessao=p.2&carteiro=https%3A%2F%2Facme.recato.ai&prazo=3600`, separador);
  assert.equal(carregadorDaLigacao(antiga), 1);
  assert.equal(separador.get('privada.carregador'), '1');
  assert.equal(carregadorDaLigacao({ location: {} }), 1, 'Sem ligação nem separador: um antigo.');
});

test('569: a um carregador com versão, a lista pede-se sem prazo: espera pela página ocupada, até ao «Parar»',
  async () => {
  const lista = { procurar_cliente: { soLeitura: true, executar: () => [] } };
  const ocupado = siteComJanela({ acoes: () => acoesDaPagina(lista), ocupado: true });
  let chegou = null;
  const aEspera = acoesDoSite(SITE, ocupado.janela, { comVersao: true }).then((acoes) => { chegou = acoes; });
  await new Promise((resolve) => { setTimeout(resolve, 40); });
  assert.equal(chegou, null, 'Ainda à espera da página da app.');
  assert.deepEqual(ocupado.prazos, [], `Sem prazo (eram ${PRAZO_DA_LISTA_DAS_ACOES_MS} ms).`);
  ocupado.atender();
  await aEspera;
  assert.deepEqual(chegou.map((a) => a.nome), ['procurar_cliente']);

  // O «Parar»: fica sem a lista (null) e deixa de ouvir.
  const parado = siteComJanela({ acoes: () => acoesDaPagina(lista), ocupado: true });
  const paragem = new AbortController();
  const aPararSe = acoesDoSite(SITE, parado.janela, { comVersao: true, sinal: paragem.signal });
  paragem.abort();
  assert.equal(await aPararSe, null);
  assert.equal(parado.ouvintes.janela.length, 0);

  // Um sem versão (pode ser de antes das ações, que não responde): os 3 s de antes.
  const antigo = siteComJanela({ acoes: () => acoesDaPagina(lista) });
  assert.deepEqual((await acoesDoSite(SITE, antigo.janela)).map((a) => a.nome), ['procurar_cliente']);
  assert.deepEqual(antigo.prazos, [PRAZO_DA_LISTA_DAS_ACOES_MS]);
});

test('569: a plataforma da janela sabe se o carregador tem versão e pede a lista com o «Parar»', async () => {
  const comVersao = criarPlataforma(janelaComLigacao(enderecoDaJanela(JANELA,
    { sessao: 'p.1', carteiro: 'https://acme.recato.ai', prazo: 3600 })));
  assert.equal(comVersao.onde, 'janela');
  assert.equal(comVersao.carregadorComVersao, true);
  const semVersao = criarPlataforma(janelaComLigacao(`${JANELA}/#sessao=p.1&carteiro=https%3A%2F%2Facme.recato.ai`
    + '&prazo=3600'));
  assert.equal(semVersao.carregadorComVersao, false);

  // Com o «Parar» já carregado, nem chega a perguntar: null (ficam as ações da última vez, em privada.js).
  const paragem = new AbortController();
  paragem.abort();
  assert.equal(await comVersao.acoesDaApp({ sinal: paragem.signal }), null);
});

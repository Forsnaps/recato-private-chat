// Testes do carregador da janela do Recato num site (privada/carregador.js, 29/11/2026) e da conversa entre ele e a
// janela (privada/navegador.js, passeDoSite): o passe pede-se ao próprio site, vai à janela depois do «#», e o passe
// novo só chega à janela que o pediu. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  aMensagemDaJanela, CSS_DO_CARREGADOR, enderecoDaJanela, entradaValida, lerConfiguracao, MENSAGEM_DE_FECHAR,
  MENSAGEM_DO_PASSE, pedirPasse, TEXTOS_DO_CARREGADOR, textoDaFalhaDoPasse, topoDaBarra, botaoDoClique,
} from '../carregador.js';
import { MENSAGENS_DA_JANELA, passeDoSite } from '../navegador.js';
import { TEXTOS_DA_JANELA } from '../textos.js';

const JANELA = 'https://janela.recato.ai';
const SITE = 'https://acme.pt';
const documento = (lang = 'pt-PT') => ({ baseURI: `${SITE}/loja/`, documentElement: { lang } });
const script = (dados) => ({ src: `${JANELA}/janela.js`, dataset: dados });

test('a configuração vem no <script>: o passe pede-se sempre ao próprio site', () => {
  assert.deepEqual(lerConfiguracao(script({ passe: '/recato/passe' }), documento()),
    { origem: JANELA, passe: `${SITE}/recato/passe`, pt: true, cor: '#161616', esquerda: false, botao: '' });
  const outra = lerConfiguracao(script({ passe: 'passe', lingua: 'en', cor: '#7A3B17', posicao: 'esquerda' }),
    documento());
  assert.deepEqual(outra, { origem: JANELA, passe: `${SITE}/loja/passe`, pt: false, cor: '#7A3B17', esquerda: true,
    botao: '' });
  assert.equal(lerConfiguracao(script({ passe: '/p' }), documento('en-GB')).pt, false, 'sem data-lingua, a da página');
  assert.equal(lerConfiguracao(script({ passe: '/p', cor: 'red' }), documento()).cor, '#161616');
  for (const mau of [script({}), script({ passe: 'https://outro.pt/passe' }), script({ passe: '//outro.pt/x' }),
    { dataset: { passe: '/p' } }, null]) {
    assert.equal(lerConfiguracao(mau, documento()), null, JSON.stringify(mau));
  }
});

test('o endereço da janela leva o passe depois do «#», que nunca chega a servidor nenhum', () => {
  const endereco = enderecoDaJanela(JANELA, { sessao: 'p.1', carteiro: 'https://acme.recato.ai', prazo: 3600,
    lingua: 'en-GB' });
  const url = new URL(endereco);
  assert.equal(url.origin + url.pathname, `${JANELA}/`);
  assert.equal(url.search, '');
  const parametros = new URLSearchParams(url.hash.slice(1));
  // Com a versão do carregador (D7, 05/12/2026): a janela sabe que ele responde sempre à lista das ações.
  assert.deepEqual(Object.fromEntries(parametros), { sessao: 'p.1', carteiro: 'https://acme.recato.ai', prazo: '3600',
    lingua: 'en-GB', carregador: '2' });
});

test('o passe pede-se ao site com o cookie dele, e só serve se trouxer o passe', async () => {
  const pedidos = [];
  const responde = (status, corpo) => async (endereco, opcoes) => {
    pedidos.push({ endereco, opcoes });
    return { ok: status < 400, status, json: async () => corpo };
  };
  const passe = await pedirPasse(`${SITE}/recato/passe`, 'pt-PT',
    responde(200, { sessao: 's', carteiro: 'https://acme.recato.ai', prazo: 3600, lingua: 'pt-PT', extra: 1 }));
  assert.deepEqual(passe, { sessao: 's', carteiro: 'https://acme.recato.ai', prazo: 3600, lingua: 'pt-PT' });
  assert.equal(pedidos[0].opcoes.method, 'POST');
  assert.equal(pedidos[0].opcoes.credentials, 'same-origin', 'o site conhece a pessoa pelo cookie dela');
  assert.deepEqual(JSON.parse(pedidos[0].opcoes.body), { lingua: 'pt-PT', language: 'pt-PT' },
    'a língua vai com os dois nomes: o servidor do site lê o que conhecer');
  await assert.rejects(pedirPasse('/p', 'pt-PT', responde(401, { erro: 'chave' })), /HTTP 401/);
  await assert.rejects(pedirPasse('/p', 'pt-PT', responde(200, { sessao: 's' })), /não traz um passe/);
  await assert.rejects(pedirPasse('/p', 'pt-PT', responde(200, { sessao: 's', carteiro: 'c', prazo: 0 })));
  await assert.rejects(pedirPasse('/p', 'pt-PT', responde(200, null)), /não traz um passe/);
});

test('o passe recusado com 402: o painel diz que a conta não tem saldo; as outras falhas, a geral (03/12/2026)', async () => {
  // O 402 do passe (fs_chat_autonomo, controllers/janela.py): no Recato completo, a conta da app sem saldo para a conta
  // de um cliente novo. O site passa-o como o recebe ({"erro": "sem_saldo"} ou {"error": "no_balance"}).
  const falha = (status, corpo) => pedirPasse('/p', 'pt-PT', async () => ({ ok: false, status, json: async () => corpo }))
    .then(() => assert.fail('o passe não podia servir'), (erro) => erro);
  for (const corpo of [{ erro: 'sem_saldo' }, { error: 'no_balance' }, null]) {
    const erro = await falha(402, corpo);
    assert.equal(erro.status, 402);
    assert.equal(textoDaFalhaDoPasse(erro), 'sem_saldo');
  }
  for (const status of [400, 401, 403, 500, 503]) {
    assert.equal(textoDaFalhaDoPasse(await falha(status, {})), 'erro', String(status));
  }
  // O 403 «setor» (07/12/2026): o Recato completo não existe naquela conta, e o painel di-lo em vez do texto geral.
  for (const corpo of [{ erro: 'setor' }, { error: 'sector' }]) {
    const erro = await falha(403, corpo);
    assert.equal(erro.status, 403);
    assert.equal(textoDaFalhaDoPasse(erro), 'sem_setor');
  }
  // Com os particulares desde 22/12/2026 (decisão do Pedro), como na página /window.
  assert.deepEqual(TEXTOS_DO_CARREGADOR.sem_setor,
                   ['O assistente não está disponível: o Recato completo só existe nas contas dos particulares e '
                    + 'nas do setor Programação.',
                    'The assistant isn\'t available: the full Recato only exists in individuals\' accounts and in '
                    + 'accounts in the Programming sector.']);
  // Um 403 sem corpo, ou com um corpo que não é JSON, continua a ser a falha geral.
  assert.equal(textoDaFalhaDoPasse(await falha(403, null)), 'erro');
  const semJson = await pedirPasse('/p', 'pt-PT', async () => ({
    ok: false, status: 403, json: async () => { throw new SyntaxError('sem JSON'); },
  })).then(() => assert.fail('o passe não podia servir'), (erro) => erro);
  assert.equal(semJson.status, 403);
  assert.equal(semJson.motivo, undefined);
  assert.equal(textoDaFalhaDoPasse(semJson), 'erro');
  assert.equal(textoDaFalhaDoPasse(new TypeError('Failed to fetch')), 'erro', 'sem rede');
  assert.equal(textoDaFalhaDoPasse(new Error('passe: a resposta não traz um passe')), 'erro');
  // O mesmo texto da janela, com «a» e «conta» sempre juntos.
  assert.deepEqual(TEXTOS_DO_CARREGADOR.sem_saldo, TEXTOS_DA_JANELA.sem_saldo);
  assert.deepEqual(TEXTOS_DO_CARREGADOR.sem_saldo, ['O assistente não está disponível: a conta não tem saldo.',
    'The assistant isn\'t available: the account has no balance left.']);
});

test('o Recato completo: o passe traz o endereço de entrada na conta, com os nomes das duas línguas', async () => {
  // 01/12/2026 (fs_chat_autonomo, janela_completa.py): em vez da sessão da conversa privada, o endereço onde a
  // pessoa entra na conta, com o token depois do «#».
  const responde = (corpo) => async () => ({ ok: true, status: 200, json: async () => corpo });
  const entrada = 'https://acme.recato.ai/fs_chat/janela/entrar?janela=3#t=abc.def&lingua=pt-PT';
  assert.deepEqual(await pedirPasse('/p', 'pt-PT', responde({ entrada, prazo: 120, lingua: 'pt-PT' })),
    { entrada, lingua: 'pt-PT' });
  assert.deepEqual(await pedirPasse('/p', 'en-GB', responde({ entry: entrada, expires_in: 120, language: 'en-GB' })),
    { entrada, lingua: 'en-GB' });
  // Só https (ou o computador do programador): um endereço estranho não abre nada.
  await assert.rejects(pedirPasse('/p', 'pt-PT', responde({ entrada: 'javascript:alert(1)' })), /não traz um passe/);
  await assert.rejects(pedirPasse('/p', 'pt-PT', responde({ entrada: 'http://acme.recato.ai/x' })), /não traz um passe/);
  assert.equal(entradaValida('http://localhost:28821/fs_chat/janela/entrar'), 'http://localhost:28821/fs_chat/janela/entrar');
  assert.equal(entradaValida('ftp://x'), '');
  assert.equal(entradaValida(null), '');
});

test('os nomes em inglês, para os programadores de fora, valem o mesmo que os portugueses', async () => {
  // Pedido do Pedro (29/11/2026): data-pass, data-language, data-color, data-position e o passe do Recato em
  // /fs_chat/widget/pass ({session, server, expires_in, language}).
  assert.deepEqual(lerConfiguracao(script({ pass: '/recato/pass' }), documento()),
    { origem: JANELA, passe: `${SITE}/recato/pass`, pt: true, cor: '#161616', esquerda: false, botao: '' });
  assert.deepEqual(
    lerConfiguracao(script({ pass: '/recato/pass', language: 'en', color: '#7A3B17', position: 'left' }), documento()),
    { origem: JANELA, passe: `${SITE}/recato/pass`, pt: false, cor: '#7A3B17', esquerda: true, botao: '' });
  assert.equal(lerConfiguracao(script({ pass: '/p', position: 'right' }), documento()).esquerda, false);
  assert.equal(lerConfiguracao(script({ pass: 'https://outro.pt/pass' }), documento()), null,
    'também em inglês, o passe pede-se só ao próprio site');
  const passe = await pedirPasse(`${SITE}/recato/pass`, 'en-GB', async () => ({ ok: true, status: 200,
    json: async () => ({ session: 's', server: 'https://acme.recato.ai', expires_in: 3600, language: 'en-GB' }) }));
  assert.deepEqual(passe, { sessao: 's', carteiro: 'https://acme.recato.ai', prazo: 3600, lingua: 'en-GB' });
  assert.equal(new URLSearchParams(new URL(enderecoDaJanela(JANELA, passe)).hash.slice(1)).get('sessao'), 's',
    'a janela recebe o passe como sempre');
});

test('o carregador só atende a janela que abriu, da origem dela', async () => {
  const aJanela = { postMessage: (dados, origem) => enviadas.push({ dados, origem }) };
  const iframe = { contentWindow: aJanela };
  const enviadas = [];
  let fechada = 0;
  const opcoes = { iframe, origem: JANELA, fechar: () => { fechada += 1; },
    passeNovo: async () => ({ sessao: 'nova', carteiro: 'https://acme.recato.ai', prazo: 3600 }) };
  const pedido = { tipo: MENSAGEM_DO_PASSE, numero: 'n-1' };
  assert.equal(await aMensagemDaJanela({ source: {}, origin: JANELA, data: pedido }, opcoes), false,
    'outra janela da página');
  assert.equal(await aMensagemDaJanela({ source: aJanela, origin: 'https://mau.pt', data: pedido }, opcoes), false,
    'outra origem');
  assert.equal(await aMensagemDaJanela({ source: aJanela, origin: JANELA, data: pedido }, { ...opcoes, iframe: null }),
    false, 'antes de abrir');
  assert.deepEqual(enviadas, []);
  assert.equal(await aMensagemDaJanela({ source: aJanela, origin: JANELA, data: pedido }, opcoes), true);
  assert.deepEqual(enviadas, [{ dados: { tipo: MENSAGEM_DO_PASSE, numero: 'n-1', sessao: 'nova',
    carteiro: 'https://acme.recato.ai', prazo: 3600 }, origem: JANELA }], 'o passe vai só para a origem da janela');
  assert.equal(await aMensagemDaJanela({ source: aJanela, origin: JANELA, data: { tipo: MENSAGEM_DE_FECHAR } },
    opcoes), true);
  assert.equal(fechada, 1);
  // Sem passe do site, não rebenta: a janela espera e diz que não abre.
  assert.equal(await aMensagemDaJanela({ source: aJanela, origin: JANELA, data: pedido },
    { ...opcoes, passeNovo: async () => { throw new Error('HTTP 500'); } }), true);
  assert.equal(enviadas.length, 1);
});

/** O site e a janela a fingir, ligados como no browser: o postMessage de um chega ao outro, com a origem de quem
 *  mandou e a janela de onde veio. */
function siteComJanela() {
  const ouvintes = { site: [], janela: [] };
  const separador = new Map();
  const site = { addEventListener: (_t, f) => ouvintes.site.push(f) };
  const janela = {
    addEventListener: (_t, f) => ouvintes.janela.push(f),
    removeEventListener: (_t, f) => { ouvintes.janela = ouvintes.janela.filter((g) => g !== f); },
    setTimeout, clearTimeout,
    sessionStorage: { getItem: (k) => separador.get(k) ?? null, setItem: (k, v) => separador.set(k, String(v)) },
    separador,
  };
  const entregar = (lista, evento) => lista.forEach((f) => f(evento));
  janela.postMessage = (dados, origem) => {
    if (origem === JANELA) entregar(ouvintes.janela, { source: site, origin: SITE, data: dados });
  };
  site.postMessage = (dados, origem) => {
    if (origem === SITE) entregar(ouvintes.site, { source: janela, origin: JANELA, data: dados });
  };
  janela.parent = site;
  return { site, janela, ouvintes };
}

test('o passe novo: a janela pede ao site, o site pede ao servidor dele e responde só a essa janela', async () => {
  const { site, janela } = siteComJanela();
  const iframe = { contentWindow: janela };
  site.addEventListener('message', (evento) => aMensagemDaJanela(evento, { iframe, origem: JANELA, fechar() {},
    passeNovo: async () => ({ sessao: 'passe-novo', carteiro: 'https://acme.recato.ai', prazo: 3600 }) }));
  const sessao = await passeDoSite(SITE, janela);
  assert.equal(sessao.sessao, 'passe-novo');
  assert.equal(sessao.carteiro, 'https://acme.recato.ai');
  assert.ok(sessao.prazo > 3590);
  assert.equal(JSON.parse(janela.separador.get('privada.sessao')).sessao, 'passe-novo', 'fica no separador');
});

test('a janela não aceita um passe de outra origem nem de outro pedido, e desiste ao fim do prazo', async () => {
  const { janela, ouvintes } = siteComJanela();
  janela.parent = { postMessage: () => {
    // Um passe que chega de outro sítio (ou para outro pedido) não conta.
    for (const evento of [{ source: {}, origin: SITE, data: { tipo: MENSAGENS_DA_JANELA.passe, numero: 'x' } },
      { source: janela.parent, origin: 'https://mau.pt', data: { tipo: MENSAGENS_DA_JANELA.passe } }]) {
      ouvintes.janela.forEach((f) => f(evento));
    }
  } };
  await assert.rejects(passeDoSite(SITE, janela, { prazoMs: 30 }), /sem_passe/);
  assert.equal(ouvintes.janela.length, 0, 'deixa de ouvir');
  await assert.rejects(passeDoSite(null, janela), /sem_site/);
});

test('os textos do carregador em português e em inglês, e o desenho sem comentários «//»', () => {
  for (const [chave, valor] of Object.entries(TEXTOS_DO_CARREGADOR)) {
    assert.ok(Array.isArray(valor) && valor.length === 2 && valor.every((t) => t.trim()), chave);
  }
  assert.ok(!/(^|[^:])\/\//m.test(CSS_DO_CARREGADOR), 'um «//» no CSS deita fora a regra seguinte');
  assert.ok(CSS_DO_CARREGADOR.includes('prefers-reduced-motion'));
  assert.match(CSS_DO_CARREGADOR, /z-index: 2147483\d{3}/, 'por cima de tudo o que a app tiver');
  // O modo «barra» (30/11/2026, «Como na Forsnaps» do K3.1): o painel começa no fundo da barra da app.
  assert.ok(CSS_DO_CARREGADOR.includes('.na-barra'));
  assert.ok(CSS_DO_CARREGADOR.includes('var(--recato-topo'));
});

test('o botão da barra da app: data-botao (ou data-button), e o painel começa onde a barra acaba', () => {
  // 30/11/2026, decisão do Pedro: o lugar por omissão é o da Forsnaps — um botão na barra da app, o painel por baixo.
  assert.equal(lerConfiguracao(script({ passe: '/p', botao: ' #assistente ' }), documento()).botao, '#assistente');
  assert.equal(lerConfiguracao(script({ pass: '/p', button: '#assistant' }), documento()).botao, '#assistant');
  assert.equal(lerConfiguracao(script({ passe: '/p' }), documento()).botao, '', 'sem ele, o botão do canto');
  const caixa = (fundo) => ({ getBoundingClientRect: () => ({ bottom: fundo }) });
  const barra = caixa(63.2);
  assert.equal(topoDaBarra({ ...caixa(50), closest: (seletor) => (seletor === 'header, nav' ? barra : null) }), 64,
    'o fundo do <header>/<nav> que tem o botão');
  assert.equal(topoDaBarra({ ...caixa(41.5), closest: () => null }), 42, 'sem <header>/<nav>, o fundo do botão');
  assert.equal(topoDaBarra({ ...caixa(-30), closest: () => null }), 0, 'nunca acima do topo do ecrã');
});

test('o clique no botão da app conta pelo caminho todo, mesmo que a app desenhe a barra depois do carregador', () => {
  // O carregador ouve os cliques na página inteira (e não só no botão que lá estava ao abrir): as apps de uma só página
  // desenham a barra mais tarde, ou trocam-na.
  const doSeletor = (sim) => ({ matches: (seletor) => sim && seletor === '#assistente' });
  const botaoDaApp = doSeletor(true);
  const icone = doSeletor(false);
  const clique = (caminho) => ({ composedPath: () => caminho });
  assert.equal(botaoDoClique(clique([icone, botaoDaApp, doSeletor(false), {}, {}]), '#assistente'), botaoDaApp,
    'o ícone dentro do botão conta como o botão');
  assert.equal(botaoDoClique(clique([doSeletor(false), {}, {}]), '#assistente'), null, 'fora do botão, nada');
  assert.equal(botaoDoClique(clique([]), '#assistente'), null);
  assert.equal(botaoDoClique({}, '#assistente'), null, 'sem o caminho do clique, nada');
});

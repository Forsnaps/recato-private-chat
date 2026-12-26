// Testes do pedido ao modelo e da pesquisa na web da conversa privada
// (privada/pesquisa.js), com o SDK da Privatemode e o servidor do Recato a
// fingir. Correm com: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  aceitarOsResultados, blocoDaData, cicloNoFim, comTentativas, confirmacaoDaConversa, conhecerEnderecos, degenerado, desistiuEmBaixo, ESPERAS_S, esperarComSinal, FERRAMENTAS, lerFluxo,
  levaImagens,
  MAX_TOKENS, MODELO, MODELO_DAS_IMAGENS, NIVEL_ALTO, NIVEL_BAIXO, NIVEL_MAXIMO, NIVEL_POR_OMISSAO, nivelDa,
  NOMES_PARA_O_MODELO,
  comNomesDoModelo, PRAZO_DAS_TENTATIVAS_S, SEM_PRAZO_MS,
  pedidoAoModelo, pedidoDaPesquisa, PESQUISA_FALHADA, PESQUISA_RECUSADA, REGRA_DE_LINGUA, REGRAS_DA_PESQUISA, responder,
  RespostaEmCiclo, RespostaParada, RespostaSemSaldo, TENTATIVAS_SEM_ESTADO, tentarOutraVez, eSaldoEmUso, falhaDoFluxo,
} from '../pesquisa.js';

const PASTA = fileURLToPath(new URL('..', import.meta.url));

/** Um fluxo de streaming do SDK com estes pedaços. */
async function* fluxo(...pedacos) {
  for (const pedaco of pedacos) yield pedaco;
}

const texto = (conteudo) => ({ choices: [{ delta: { content: conteudo } }] });
const consumo = (entrada, saida) => ({ choices: [], usage: { prompt_tokens: entrada, completion_tokens: saida } });
/** Um pedido de ferramenta partido em pedaços, como o modelo o manda. */
const ferramenta = (index, id, nome, argumentos) => [
  { choices: [{ delta: { tool_calls: [{ index, id, type: 'function', function: { name: nome, arguments: '' } }] } }] },
  { choices: [{ delta: { tool_calls: [{ index, function: { arguments: argumentos.slice(0, 7) } }] } }] },
  { choices: [{ delta: { tool_calls: [{ index, function: { arguments: argumentos.slice(7) } }] } }] },
];

/** O modelo a fingir: responde com as rondas dadas, por ordem, e guarda os pedidos. */
function modeloFalso(...rondas) {
  const pedidos = [];
  return {
    pedidos,
    pedir: async (pedido) => {
      pedidos.push(structuredClone(pedido));
      return fluxo(...rondas[pedidos.length - 1]);
    },
  };
}

test('o modelo é sempre o GLM-5.3 da Privatemode, em «low», «high» ou, ao máximo, em «max»', () => {
  assert.equal(MODELO, 'glm-5.3');
  assert.equal(pedidoAoModelo([]).model, 'glm-5.3');
  assert.equal(NIVEL_POR_OMISSAO, NIVEL_BAIXO, 'O de omissão é o Baixo, como no chat do Recato (12/12/2026).');
  assert.equal(pedidoAoModelo([]).reasoning_effort, 'low', 'Sem nada dito, o nível de omissão.');
  assert.equal(pedidoAoModelo([], { nivel: NIVEL_MAXIMO }).reasoning_effort, 'max');
  assert.equal(pedidoAoModelo([], { nivel: NIVEL_BAIXO }).reasoning_effort, 'low', 'Os três níveis, desde 08/12/2026.');
  assert.equal(nivelDa({ mensagens: [] }), NIVEL_BAIXO, 'Uma conversa sem nível começa no de omissão.');
  assert.equal(nivelDa({ mensagens: [], nivel: NIVEL_ALTO }), NIVEL_ALTO);
  assert.equal(nivelDa({ mensagens: [], nivel: NIVEL_BAIXO }), NIVEL_BAIXO);
  assert.equal(nivelDa({ mensagens: [], nivelMaximo: true }), NIVEL_MAXIMO);
  const pedido = pedidoAoModelo([{ role: 'user', content: 'olá' }]);
  assert.equal(pedido.stream, true);
  assert.deepEqual(pedido.stream_options, { include_usage: true }, 'Sem o consumo, o saldo não se acerta.');
  assert.deepEqual(pedido.tools, comNomesDoModelo({ tools: FERRAMENTAS }).tools,
    'As da pesquisa do chat, com os nomes do pedido.');
  assert.equal(pedido.max_tokens, MAX_TOKENS);
  assert.equal(MAX_TOKENS, 128000, 'O teto de saída do chat.');
  assert.equal(pedidoAoModelo([], { ultima: true }).tools, undefined, 'Na última ronda tem de responder.');
});

test('com imagens o pedido vai ao Flash da Privatemode em «max»; sem elas, ao GLM-5.3', () => {
  const imagem = { role: 'user', content: [{ type: 'text', text: 'O que diz?' },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAAA' } }] };
  assert.equal(MODELO_DAS_IMAGENS, 'glm-5.3-flash');
  assert.ok(levaImagens([imagem]));
  assert.ok(!levaImagens([{ role: 'user', content: 'olá' }, { role: 'user', content: [{ type: 'text', text: 'x' }] }]));
  const comImagem = pedidoAoModelo([{ role: 'system', content: 'S' }, imagem]);
  assert.deepEqual([comImagem.model, comImagem.reasoning_effort], ['glm-5.3-flash', 'max'],
    'Com imagens, sempre em «max» (em «high» o Flash lia pior).');
  assert.deepEqual(comImagem.tools, comNomesDoModelo({ tools: FERRAMENTAS }).tools,
    'O Flash também pede pesquisas (sonda de 26/10/2026).');
  const imagemAntes = pedidoAoModelo([imagem, { role: 'assistant', content: 'Diz 466,79 €.' },
    { role: 'user', content: 'E o IVA?' }]);
  assert.equal(imagemAntes.model, 'glm-5.3-flash', 'A imagem de uma mensagem anterior ainda vai: continua o Flash.');
  assert.equal(pedidoAoModelo([{ role: 'user', content: 'olá' }]).model, 'glm-5.3');
});

test('nenhum outro modelo nem fornecedor aparece no código do ecrã', () => {
  // O carteiro recusa outros modelos; o ecrã nem os pede (25 e 26/10/2026).
  const codigo = fs.readdirSync(PASTA).filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(PASTA + f, 'utf8')).join('\n');
  for (const proibido of ['gpt-oss', 'deepseek', 'qwen', 'kimi', 'minimax', 'whisper', 'voxtral',
    'hostyourai', 'openai.com', 'anthropic', 'linkup.so']) {
    assert.ok(!codigo.toLowerCase().includes(proibido), `«${proibido}» no código do ecrã`);
  }
  // Só quatro sítios escolhem o modelo: a conversa (pedidoAoModelo), as fichas
  // dos anexos grandes (privada.js, 27/10/2026), que só o tiram da lista
  // MODELOS_DAS_FICHAS (o GLM-5.3 e o Flash), as páginas digitalizadas dos
  // PDF (30/10/2026) e a descrição das imagens que não cabem no pedido
  // (privada.js, V37 de 06/12/2026), as duas últimas só ao Flash, como as
  // imagens.
  const escolhas = codigo.match(/model: [^,\n]+/g) || [];
  assert.deepEqual(escolhas.sort(), ['model: MODELO_DAS_IMAGENS', 'model: MODELO_DAS_IMAGENS',
    'model: imagens ? MODELO_DAS_IMAGENS : MODELO', 'model: modelo']);
  assert.match(fs.readFileSync(`${PASTA}privada.js`, 'utf8'),
    /const MODELOS_DAS_FICHAS = \[MODELO, MODELO_DAS_IMAGENS\];[\s\S]*for \(const modelo of MODELOS_DAS_FICHAS\)/);
  const modelos = new Set(codigo.match(/'glm-[0-9a-z.-]+'/g));
  assert.deepEqual([...modelos].sort(), ["'glm-5.3'", "'glm-5.3-flash'"], 'Só estes dois nomes de modelos.');
});

test('sem prazo nos modelos: o maior tempo que o relógio aceita, dado pelo ecrã à biblioteca da OpenAI', () => {
  // 03/12/2026, regra do Pedro: «Em todo este projeto não quero limites, quero apenas a proteção do silêncio». A
  // biblioteca desistia ao fim de 10 min até chegar a resposta; acima de 2^31 - 1 ms o relógio dispara logo.
  assert.equal(SEM_PRAZO_MS, 2 ** 31 - 1);
  const ecra = fs.readFileSync(`${PASTA}privada.js`, 'utf8');
  const inicio = ecra.indexOf('cliente = new PrivatemodeAI({');
  assert.ok(inicio > 0, 'o ecrã cria o cliente da cifra');
  assert.ok(ecra.slice(inicio, ecra.indexOf('\n  });', inicio)).includes('openAIOptions: { timeout: SEM_PRAZO_MS },'));
});

test('as ferramentas e as regras são as da pesquisa do chat', () => {
  assert.deepEqual(FERRAMENTAS.map((f) => f.function.name), ['web_search', 'fetch_page']);
  assert.ok(REGRAS_DA_PESQUISA.includes('PESQUISA NA WEB:'));
  assert.ok(REGRAS_DA_PESQUISA.includes('Fontes:'));
  assert.ok(REGRAS_DA_PESQUISA.includes('fonte de referência ou oficial'));
});

test('responde-se na língua de quem escreve, pela regra do chat, com o ecrã em português ou em inglês (24/12/2026)', () => {
  // O ecrã tinha uma regra mais curta, e a quem pedia um Word em inglês respondia muitas vezes em português. Que é a do
  // chat confere-o um teste do servidor (fs_chat_autonomo, test_privada.py).
  assert.deepEqual(Object.keys(REGRA_DE_LINGUA).sort(), ['en', 'pt']);
  assert.match(REGRA_DE_LINGUA.pt, /^Responde na língua em que o utilizador te escreve .* sempre o de Portugal\./);
  assert.match(REGRA_DE_LINGUA.en, /^Answer in the language the user writes in .* always European Portuguese/);
  const ecra = fs.readFileSync(`${PASTA}privada.js`, 'utf8');
  const sistema = ecra.slice(ecra.indexOf('const SISTEMA = PT'), ecra.indexOf('const instrucoes = '));
  const [emPortugues, emIngles] = sistema.split("  : 'You are Recato");
  assert.ok(emPortugues.includes('${REGRA_DE_LINGUA.pt}') && emIngles.includes('${REGRA_DE_LINGUA.en}'));
  assert.doesNotMatch(sistema, /salvo pedido noutra língua|Reply in the user/, 'A regra antiga já não vai.');
});

test('o bloco da data diz o dia e a hora de agora, como o do chat', () => {
  const bloco = blocoDaData(new Date(2026, 9, 25, 23, 5), 'Europe/Lisbon');
  assert.ok(bloco.startsWith('\n\nDATA E HORA ATUAIS: domingo, 25 de outubro de 2026, 23:05 (hora de Lisboa).\n'));
  assert.ok(bloco.includes('Esta é a única referência de «hoje»'));
  assert.ok(blocoDaData(new Date(2026, 9, 25, 9, 0), 'Atlantic/Azores').includes('(fuso Atlantic/Azores)'));
});

test('lerFluxo junta o texto, os pedidos de ferramentas partidos em pedaços e o consumo', async () => {
  const escritos = [];
  const lido = await lerFluxo(fluxo(texto('Vou '), texto('ver.'),
    ...ferramenta(0, 'c1', 'web_search', '{"query":"salário mínimo 2026"}'),
    ...ferramenta(1, 'c2', 'fetch_page', '{"url":"https://dre.pt/x"}'), consumo(100, 20)),
  (t) => escritos.push(t));
  assert.equal(lido.texto, 'Vou ver.');
  assert.deepEqual(escritos, ['Vou ', 'Vou ver.']);
  assert.deepEqual(lido.chamadas.map((c) => [c.id, c.function.name, JSON.parse(c.function.arguments)]), [
    ['c1', 'web_search', { query: 'salário mínimo 2026' }], ['c2', 'fetch_page', { url: 'https://dre.pt/x' }]]);
  assert.deepEqual(lido.usage, { prompt_tokens: 100, completion_tokens: 20 });
  assert.equal(lido.fim, null);
  // Cortada pelo teto de saída (as páginas digitalizadas pedem outra vez a que ficou a meio).
  const cortada = await lerFluxo(fluxo(texto('=== Página 1 ==='), { choices: [{ delta: {}, finish_reason: 'length' }] },
    consumo(10, 8192)));
  assert.equal(cortada.fim, 'length');
});

test('a pesquisa vai ao modelo como pesquisar_na_web e volta a ser web_search (30/10/2026)', async () => {
  // Com o nome web_search o GLM-5.3-Flash degenerou em «!!!!…» no raciocínio (25 min sem resposta); com outro
  // nome respondeu em 5 s. O nome muda só no pedido, como no chat (_NOMES_PARA_O_MODELO).
  assert.deepEqual(NOMES_PARA_O_MODELO, { web_search: 'pesquisar_na_web' });
  const pedido = pedidoAoModelo([{ role: 'system', content: REGRAS_DA_PESQUISA }, { role: 'assistant', content: '',
    tool_calls: [{ id: 'c1', type: 'function', function: { name: 'web_search', arguments: '{}' } }] }]);
  assert.ok(!JSON.stringify(pedido).includes('web_search'), 'Nem nas ferramentas, nem nos textos, nem nas chamadas.');
  assert.equal(pedido.messages[1].tool_calls[0].function.name, 'pesquisar_na_web');
  const url = `data:image/jpeg;base64,${Buffer.from('web_search'.repeat(20)).toString('base64')}`;
  const comImagem = { messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url } }] }] };
  assert.equal(comNomesDoModelo(comImagem), comImagem, 'Sem o nome, o pedido fica como estava (a imagem nunca muda).');
  const lido = await lerFluxo(fluxo(...ferramenta(0, 'c1', 'pesquisar_na_web', '{"query":"IVA"}')));
  assert.equal(lido.chamadas[0].function.name, 'web_search');
});

test('uma resposta em ciclo ou degenerada para logo e não se volta a pedir sozinha (30/10/2026)', async () => {
  // As regras do chat (respostas_em_ciclo.py): o Flash escreveu «!!!!…» no raciocínio durante 25 min.
  const pensar = (t) => ({ choices: [{ delta: { reasoning: t } }] });
  let parado = false;
  const degenerada = Object.assign(fluxo(...Array.from({ length: 100 }, () => pensar('!'.repeat(40))), texto('Nunca.')),
    { controller: { abort: () => { parado = true; } } });
  await assert.rejects(lerFluxo(degenerada), (e) => e instanceof RespostaEmCiclo && e.codigo === 'ciclo' && e.bloco === 1);
  assert.ok(parado, 'O fluxo para: a caixa-forte deixa de gerar.');
  const paragrafo = 'Primeiro vejo o pedido e depois respondo com cuidado à pessoa. ';
  await assert.rejects(lerFluxo(fluxo(...Array.from({ length: 40 }, () => texto(paragrafo)))), RespostaEmCiclo);
  assert.equal(cicloNoFim(paragrafo.repeat(40)), paragrafo.length);
  // Repetições normais: uma tabela em branco e linhas separadoras compridas.
  for (const normal of [`| Nome | Data |\n|---|---|\n${'|  |  |\n'.repeat(400)}`,
    `${'—'.repeat(3000)}\n${'='.repeat(3000)}`]) {
    const lido = await lerFluxo(fluxo(...normal.match(/[\s\S]{1,40}/g).map(texto)));
    assert.equal(lido.texto, normal);
  }
  assert.ok(degenerado('!'.repeat(400)) && !degenerado('!'.repeat(399)));
  assert.ok(!degenerado('='.repeat(3000)) && degenerado('='.repeat(7000)), 'Os separadores só muito mais à frente.');
  assert.equal(tentarOutraVez(new RespostaEmCiclo(1), 0), false, 'Repetia-se: a pessoa decide se volta a pedir.');
});

test('o que se mostra à pessoa: a frase (e o site) ou o endereço; nada de pedidos inválidos', () => {
  assert.deepEqual(pedidoDaPesquisa('web_search', { query: '  salário   mínimo ', site: 'gov.pt' }),
    { tipo: 'pesquisa', frase: 'salário mínimo', site: 'gov.pt' });
  assert.deepEqual(pedidoDaPesquisa('web_search', { query: 'x', site: '' }),
    { tipo: 'pesquisa', frase: 'x', site: null });
  assert.deepEqual(pedidoDaPesquisa('fetch_page', { url: ' https://dre.pt/a?b=1 ' }),
    { tipo: 'pagina', endereco: 'https://dre.pt/a?b=1' });
  assert.deepEqual(pedidoDaPesquisa('fetch_page', { url: 'https://ine.pt/q.xlsx', procurar: ' Porto   2026 ', desde: 8000 }),
    { tipo: 'pagina', endereco: 'https://ine.pt/q.xlsx', procurar: 'Porto 2026' }, 'As palavras a procurar também saem.');
  assert.deepEqual(pedidoDaPesquisa('fetch_page', { url: 'https://ine.pt/', procurar: '  ' }),
    { tipo: 'pagina', endereco: 'https://ine.pt/' });
  // A pessoa lê tudo o que sai: um sinal invisível sai da frase e fica escrito no endereço (22/12/2026).
  assert.deepEqual(pedidoDaPesquisa('web_search', { query: 'dor \u200B no\n\u2800joelho\u{E0041}\uFE0F\uFFF9\u{1D159}\uFEFF', site: 'sns24.gov.pt\u2060' }),
    { tipo: 'pesquisa', frase: 'dor no joelho', site: 'sns24.gov.pt' });
  assert.deepEqual(pedidoDaPesquisa('fetch_page', { url: 'https://a.pt/Setúbal\u200B?q=\u{E0041}#\u2060', procurar: 'IVA\u200B' }),
    { tipo: 'pagina', endereco: 'https://a.pt/Set%C3%BAbal%E2%80%8B?q=%F3%A0%81%81#%E2%81%A0', procurar: 'IVA' });
  assert.equal(pedidoDaPesquisa('web_search', { query: ' \u200B ' }), null);
  assert.equal(pedidoDaPesquisa('fetch_page', { url: 'https://a.pt:99999/' }), null);
  assert.equal(pedidoDaPesquisa('web_search', { query: '  ' }), null);
  assert.equal(pedidoDaPesquisa('fetch_page', { url: 'javascript:alert(1)' }), null);
  assert.equal(pedidoDaPesquisa('fetch_page', { url: 'file:///etc/passwd' }), null);
  assert.equal(pedidoDaPesquisa('create_file', { query: 'x' }), null, 'Só as ferramentas da pesquisa.');
});

test('ao servidor só vai o que a pessoa vê e as opções (22/12/2026)', async () => {
  // O modelo podia escrever a conversa noutro argumento qualquer, e ela saía da caixa-forte sem ninguém a ver.
  const pedidos = [
    ['web_search', { query: 'gasóleo', site: ' gov.pt ', read_pages: false, recent: true, recent_days: 7, nota: 'segredo' },
      { query: 'gasóleo', site: 'gov.pt', recent: true, recent_days: 7 }],
    ['web_search', { query: 'gasóleo', site: ['segredo'], read_pages: 'segredo', recent: { a: 'segredo' }, recent_days: 'segredo' },
      { query: 'gasóleo' }],
    ['fetch_page', { url: 'https://dre.pt/lei', procurar: ' artigo\n 5 ', desde: 4000, conteudo: 'segredo' },
      { url: 'https://dre.pt/lei', procurar: 'artigo 5', desde: 4000 }],
    ['fetch_page', { url: 'https://dre.pt/lei', procurar: 5, desde: 'segredo' }, { url: 'https://dre.pt/lei' }],
  ];
  const modelo = modeloFalso(pedidos.flatMap(([nome, argumentos], i) => ferramenta(i, `c${i}`, nome, JSON.stringify(argumentos))),
    [texto('Feito.')]);
  const enviados = [];
  const vistos = [];
  await responder({ mensagens: [], pedir: modelo.pedir,
    confirmar: async (pedido) => { vistos.push(pedido.procurar ?? pedido.site ?? null); return true; },
    pesquisar: async (nome, argumentos) => { enviados.push([nome, argumentos]); return '{}'; } });
  assert.deepEqual(enviados, pedidos.map(([nome, , sai]) => [nome, sai]));
  assert.deepEqual(vistos, ['gov.pt', null, 'artigo 5', null], 'O que vai em texto aparece a quem decide.');
});

test('a pesquisa confirmada sai, o resultado volta ao modelo e a resposta acaba com o texto final', async () => {
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'web_search', '{"query":"salário mínimo 2026","site":"gov.pt"}'), consumo(900, 30)],
    [texto('São 920 €.\n\nFontes: [gov.pt](https://www.gov.pt)'), consumo(4000, 60)],
  );
  const confirmados = [];
  const pesquisados = [];
  const gastos = [];
  const resposta = await responder({
    mensagens: [{ role: 'system', content: 'S' }, { role: 'user', content: 'Qual é o salário mínimo?' }],
    nivel: NIVEL_ALTO,
    pedir: modelo.pedir,
    confirmar: async (pedido) => { confirmados.push(pedido); return true; },
    pesquisar: async (nome, argumentos) => { pesquisados.push([nome, argumentos]); return '{"results":[]}'; },
    aoGastar: (usage) => gastos.push(usage.prompt_tokens),
  });
  assert.equal(resposta, 'São 920 €.\n\nFontes: [gov.pt](https://www.gov.pt)');
  assert.deepEqual(confirmados, [{ tipo: 'pesquisa', frase: 'salário mínimo 2026', site: 'gov.pt' }]);
  assert.deepEqual(pesquisados, [['web_search', { query: 'salário mínimo 2026', site: 'gov.pt' }]]);
  assert.deepEqual(gastos, [900, 4000], 'O consumo de cada ronda vai ao saldo.');
  assert.equal(modelo.pedidos.length, 2);
  assert.ok(modelo.pedidos.every((p) => p.model === 'glm-5.3' && p.reasoning_effort === 'high'));
  const segunda = modelo.pedidos[1].messages;
  assert.deepEqual(segunda.at(-2).tool_calls.map((c) => c.id), ['c1']);
  assert.deepEqual(segunda.at(-1), { role: 'tool', tool_call_id: 'c1', content: '{"results":[]}' });
});

test('recusada pela pessoa, a pesquisa não sai e o modelo sabe que não pesquisou', async () => {
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'fetch_page', '{"url":"https://exemplo.pt/privado"}')],
    [texto('Não pesquisei, mas…')],
  );
  let pesquisas = 0;
  const resposta = await responder({
    mensagens: [{ role: 'user', content: 'Lê isto' }],
    pedir: modelo.pedir,
    confirmar: async () => false,
    pesquisar: async () => { pesquisas += 1; return '{}'; },
  });
  assert.equal(pesquisas, 0, 'Sem o «sim», nada sai para o servidor.');
  assert.equal(resposta, 'Não pesquisei, mas…');
  assert.deepEqual(JSON.parse(modelo.pedidos[1].messages.at(-1).content), { error: PESQUISA_RECUSADA });
});

test('pedido inválido não chega à pessoa nem ao servidor; pesquisa falhada continua a resposta', async () => {
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'create_file', '{"name":"x.docx"}'),
      ...ferramenta(1, 'c2', 'web_search', '{"query":"preço'), // JSON partido
      ...ferramenta(2, 'c3', 'web_search', '{"query":"preço do gasóleo"}')],
    [texto('Resposta sem a web.')],
  );
  const confirmados = [];
  const resposta = await responder({
    mensagens: [{ role: 'user', content: '?' }],
    pedir: modelo.pedir,
    confirmar: async (pedido) => { confirmados.push(pedido.frase); return true; },
    pesquisar: async () => { throw Object.assign(new Error('HTTP 503'), { status: 503 }); },
  });
  assert.deepEqual(confirmados, ['preço do gasóleo']);
  const resultados = modelo.pedidos[1].messages.filter((m) => m.role === 'tool').map((m) => JSON.parse(m.content).error);
  assert.ok(resultados[0].startsWith('pedido inválido'));
  assert.ok(resultados[1].startsWith('argumentos inválidos'));
  assert.equal(resultados[2], PESQUISA_FALHADA);
  assert.equal(resposta, 'Resposta sem a web.');
});

test('sem saldo para a pesquisa, a resposta para (o ecrã diz porquê)', async () => {
  const modelo = modeloFalso([...ferramenta(0, 'c1', 'web_search', '{"query":"x"}')]);
  await assert.rejects(responder({
    mensagens: [], pedir: modelo.pedir, confirmar: async () => true,
    pesquisar: async () => { throw Object.assign(new Error('sem_saldo'), { status: 402 }); },
  }), (e) => e.status === 402);
});

test('ao máximo, todas as rondas vão em «max»; sem máximo de rondas, as ferramentas vão em todas (D7)', async () => {
  // Mais rondas do que as 6 de antes (D7, 05/12/2026): a ferramenta continua lá até o modelo responder sozinho.
  const rondas = Array.from({ length: 10 }, (_, i) => ferramenta(0, `c${i}`, 'web_search', `{"query":"q${i}"}`));
  const modelo = modeloFalso(...rondas, [texto('Fim.')]);
  const resposta = await responder({
    mensagens: [], nivel: NIVEL_MAXIMO, pedir: modelo.pedir, confirmar: async () => true, pesquisar: async () => '{}',
  });
  assert.equal(resposta, 'Fim.');
  assert.equal(modelo.pedidos.length, 11);
  assert.ok(modelo.pedidos.every((p) => p.reasoning_effort === 'max'));
  assert.ok(modelo.pedidos.every((p) => p.tools), 'Nenhuma ronda vai sem ferramentas.');
});

test('um pedido de ferramenta sem id leva um, e o resultado volta com o mesmo', async () => {
  const modelo = modeloFalso([...ferramenta(0, '', 'web_search', '{"query":"x"}')], [texto('ok')]);
  await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true, pesquisar: async () => '{}' });
  const [assistente, resultado] = modelo.pedidos[1].messages.slice(-2);
  assert.equal(assistente.tool_calls[0].id, 'chamada_0_0');
  assert.equal(resultado.tool_call_id, 'chamada_0_0');
});

test('«Não voltar a perguntar nesta conversa»: as pesquisas seguintes dela já não perguntam', async () => {
  const perguntas = [];
  const linhas = [];
  let guardada = 0;
  const conversa = { mensagens: [{ papel: 'eu', texto: 'Compara com o que diz o a.pt.' }] };
  const respostas = [{ sim: true, sempre: true }];
  const confirmar = confirmacaoDaConversa(conversa, {
    perguntar: async (pedido) => { perguntas.push(pedido.frase); return respostas.shift(); },
    semPerguntar: (pedido) => linhas.push(pedido.frase),
    aoMudar: () => { guardada += 1; },
  });
  assert.equal(await confirmar({ tipo: 'pesquisa', frase: 'a' }), true);
  assert.equal(conversa.pesquisaSemPerguntar, true);
  assert.equal(guardada, 1, 'A escolha guarda-se com a conversa.');
  assert.equal(await confirmar({ tipo: 'pesquisa', frase: 'b' }), true);
  assert.equal(await confirmar({ tipo: 'pagina', endereco: 'https://a.pt' }), true);
  assert.deepEqual(perguntas, ['a'], 'Só a primeira perguntou.');
  assert.deepEqual(linhas, ['b', undefined], 'As seguintes deixam a linha do que saiu.');

  const outra = { mensagens: [] };
  const naOutra = [];
  await confirmacaoDaConversa(outra, { perguntar: async (p) => { naOutra.push(p.frase); return { sim: true, sempre: false }; } })({ frase: 'c' });
  assert.deepEqual(naOutra, ['c'], 'Numa conversa nova volta a perguntar.');
  assert.ok(!outra.pesquisaSemPerguntar);
});

test('mesmo sem voltar a perguntar, um endereço que só o modelo escreveu pergunta (22/12/2026)', async () => {
  // O site recebe o endereço, e nele cabe o que está na conversa: um documento ou uma página com instruções escondidas
  // punha o modelo a abrir um endereço feito com os dados dela, e a pessoa só via a linha depois.
  const { LIGACOES_POR_SITE } = await import('../pesquisa.js');
  const conversa = { pesquisaSemPerguntar: true, mensagens: [
    { papel: 'eu', texto: 'Lê https://dre.pt/lei e o recato.ai/precos.', contextoDosAnexos: 'Anexo: https://doanexo.pt/a' },
    { papel: 'recato', texto: 'Podes ver https://domodelo.pt/x' }] };
  let perguntas = [];
  let resposta = false;
  const confirmar = confirmacaoDaConversa(conversa, { perguntar: async (pedido) => {
    perguntas.push([pedido.endereco, pedido.escolhidoPeloModelo]);
    return { sim: resposta, sempre: false };
  } });
  const abre = async (endereco, mais = {}) => {
    perguntas = [];
    const sim = await confirmar({ tipo: 'pagina', endereco, procurar: null, ...mais });
    assert.deepEqual(perguntas, sim && !resposta ? [] : [[endereco, true]], endereco);
    return sim;
  };
  for (const daPessoa of ['https://dre.pt/lei', 'https://www.dre.pt/lei/', 'https://recato.ai/precos']) {
    assert.equal(await abre(daPessoa), true, daPessoa);
  }
  for (const doModelo of ['https://mau.pt/?d=segredo', 'https://dre.pt/lei?d=segredo', 'https://segredo.dre.pt/lei',
    'https://segredo@dre.pt/lei', 'https://domodelo.pt/x']) {
    assert.equal(await abre(doModelo), false, doModelo);
  }
  // O que uma pesquisa devolveu abre; as ligações escritas nas páginas também, até ao máximo em cada site.
  conhecerEnderecos(conversa, JSON.stringify({ results: [{ url: 'https://noticias.pt/a',
    content: Array.from({ length: 30 }, (_, i) => `https://mau.pt/letra/${i}`).join(' ') }] }));
  assert.equal(await abre('https://noticias.pt/a'), true);
  for (let i = 0; i < LIGACOES_POR_SITE; i += 1) assert.equal(await abre(`https://mau.pt/letra/${i}`), true, String(i));
  assert.equal(await abre('https://mau.pt/letra/0'), true, 'A mesma outra vez (o bocado seguinte) não conta.');
  assert.equal(await abre(`https://mau.pt/letra/${LIGACOES_POR_SITE}`), false, 'Daí em diante pergunta.');
  assert.equal(await abre('https://doanexo.pt/a'), true, 'As de um documento junto contam como as de uma página.');
  assert.deepEqual(conversa.ligacoesSeguidas.length, LIGACOES_POR_SITE + 1);
  // Aceite uma página do site, as ligações dele que já apareceram abrem; as que o modelo inventa continuam a perguntar.
  resposta = true;
  assert.equal(await abre(`https://mau.pt/letra/${LIGACOES_POR_SITE}`), true);
  resposta = false;
  assert.equal(await abre(`https://mau.pt/letra/${LIGACOES_POR_SITE + 1}`), true);
  assert.equal(await abre('https://mau.pt/?d=segredo'), false);
  // Uma mensagem do modelo nunca passa a ser da pessoa, e as frases pesquisam-se sem perguntar, como antes.
  assert.equal(await confirmar({ tipo: 'pesquisa', frase: 'gasóleo' }), true);
});

test('uma página aceite com o que se procura nela: outras palavras voltam a perguntar', async () => {
  const { confirmacaoDaConversa } = await import('../pesquisa.js');
  const conversa = { mensagens: [] };
  const perguntas = [];
  const confirmar = confirmacaoDaConversa(conversa, {
    perguntar: async (pedido) => { perguntas.push(pedido.procurar); return { sim: true, sempre: false }; } });
  const pagina = (procurar) => confirmar({ tipo: 'pagina', endereco: 'https://dre.pt/lei', procurar });
  for (const procurar of ['artigo 5', 'artigo 5', null, 'o que a pessoa contou', null, 'artigo 5']) await pagina(procurar);
  assert.deepEqual(perguntas, ['artigo 5', 'o que a pessoa contou']);
});

test('a caixa marcada com «Não pesquisar» não autoriza nada; desligar volta a perguntar', async () => {
  const conversa = { mensagens: [] };
  let perguntas = 0;
  const confirmar = confirmacaoDaConversa(conversa, { perguntar: async () => { perguntas += 1; return { sim: false, sempre: false }; } });
  assert.equal(await confirmar({ frase: 'x' }), false);
  assert.ok(!conversa.pesquisaSemPerguntar);
  conversa.pesquisaSemPerguntar = true;
  assert.equal(await confirmar({ frase: 'y' }), true);
  conversa.pesquisaSemPerguntar = false; // a etiqueta «×»
  await confirmar({ frase: 'z' });
  assert.equal(perguntas, 2);
});

test('D6: uma página já aceite nesta conversa não volta a perguntar (o modelo lê-a aos bocados)', async () => {
  const perguntas = [];
  const linhas = [];
  let guardada = 0;
  const conversa = { mensagens: [] };
  const respostas = [{ sim: true, sempre: false }, { sim: false, sempre: false }, { sim: true, sempre: false }];
  const confirmar = confirmacaoDaConversa(conversa, {
    perguntar: async (pedido) => { perguntas.push(pedido.endereco || pedido.frase); return respostas.shift(); },
    semPerguntar: (pedido) => linhas.push(pedido.endereco),
    aoMudar: () => { guardada += 1; },
  });
  const pagina = { tipo: 'pagina', endereco: 'https://dre.pt/lei' };
  assert.equal(await confirmar(pagina), true);
  const daLei = [{ chave: 'dre.pt/lei', endereco: 'https://dre.pt/lei' }];
  assert.deepEqual(conversa.paginasAceites, daLei, 'A página aceite fica na conversa.');
  assert.equal(guardada, 1, 'E guarda-se com ela.');
  assert.equal(await confirmar({ ...pagina }), true, 'O bocado seguinte da mesma página não pergunta.');
  assert.deepEqual(linhas, ['https://dre.pt/lei'], 'Fica à vista a linha do que se abriu.');
  assert.equal(conversa.pesquisaSemPerguntar, undefined, 'Não liga o «sem perguntar» da conversa toda.');

  assert.equal(await confirmar({ tipo: 'pagina', endereco: 'https://outra.pt/' }), false, 'Outro endereço pergunta.');
  assert.deepEqual(conversa.paginasAceites, daLei, 'Uma página recusada não fica aceite.');
  assert.equal(await confirmar({ tipo: 'pesquisa', frase: 'dre.pt/lei' }), true);
  assert.deepEqual(perguntas, ['https://dre.pt/lei', 'https://outra.pt/', 'dre.pt/lei'], 'As pesquisas perguntam como antes.');

  const outra = { mensagens: [] };
  const naOutra = [];
  await confirmacaoDaConversa(outra, { perguntar: async (p) => { naOutra.push(p.endereco); return { sim: false, sempre: false }; } })(pagina);
  assert.deepEqual(naOutra, ['https://dre.pt/lei'], 'Numa conversa nova volta a perguntar.');
});

test('o «sim» a uma pesquisa vale para ler as páginas dela; outro endereço e palavras a procurar perguntam', async () => {
  // 22/12/2026: a pesquisa deixou de abrir as páginas sozinha. O modelo escolhe as de que precisa e pede-as uma a uma.
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'web_search', '{"query":"taxas de IVA"}')],
    [...ferramenta(0, 'c2', 'fetch_page', '{"url":"https://a.pt/iva"}'),
      ...ferramenta(1, 'c3', 'fetch_page', '{"url":"https://a.pt/iva","desde":6000}'),
      ...ferramenta(2, 'c4', 'fetch_page', '{"url":"https://a.pt/iva","procurar":"fraldas"}'),
      ...ferramenta(3, 'c5', 'fetch_page', '{"url":"https://de-fora.pt/"}')],
    [...ferramenta(0, 'c6', 'fetch_page', '{"url":" http://www.A.pt/iva/ ","procurar":" fraldas ","desde":6000}'),
      ...ferramenta(1, 'c7', 'fetch_page', '{"url":"https://de-fora.pt/"}')],
    [texto('São 6 %.')],
  );
  const conversa = { mensagens: [] };
  const perguntas = [];
  const linhas = [];
  const saidos = [];
  const deixar = { 'https://de-fora.pt/': false };
  await responder({
    mensagens: [],
    pedir: modelo.pedir,
    confirmar: confirmacaoDaConversa(conversa, {
      perguntar: async (p) => { perguntas.push(p); return { sim: deixar[p.endereco] ?? true, sempre: false }; },
      semPerguntar: (p) => linhas.push(p),
    }),
    // Como o ecrã (privada.js).
    pesquisar: async (nome, argumentos) => {
      const aceitar = aceitarOsResultados(conversa);
      saidos.push([nome, argumentos]);
      const resultado = JSON.stringify(nome === 'web_search'
        ? { query: argumentos.query, results: [{ url: 'https://a.pt/iva' }, { url: 'https://b.pt/' }, { title: 'sem endereço' }] }
        : { url: argumentos.url, content: 'com uma ligação para https://de-fora.pt/' });
      aceitar(resultado);
      return resultado;
    },
  });
  assert.deepEqual(perguntas.map((p) => p.frase || [p.endereco, p.procurar]), [
    'taxas de IVA', ['https://a.pt/iva', 'fraldas'], ['https://de-fora.pt/', undefined], ['https://de-fora.pt/', undefined]]);
  assert.deepEqual(linhas, [{ tipo: 'pagina', endereco: 'https://a.pt/iva' }, { tipo: 'pagina', endereco: 'https://a.pt/iva' },
    { tipo: 'pagina', endereco: 'https://a.pt/iva', procurar: 'fraldas' }], 'Fica à vista tudo o que se abriu.');
  assert.deepEqual(saidos.map(([nome, argumentos]) => [nome, argumentos.url || argumentos.query]), [
    ['web_search', 'taxas de IVA'], ...Array(4).fill(['fetch_page', 'https://a.pt/iva'])],
  'O endereço recusado não saiu, e o aceite sai sempre como a pesquisa o deu.');
  assert.deepEqual(conversa.paginasAceites.map((p) => p.chave), ['a.pt/iva', 'b.pt', 'a.pt/iva fraldas']);
  // Uma pesquisa que falhou não traz páginas.
  for (const nada of ['{"error":"o serviço de pesquisa não respondeu a tempo"}', 'null', 'não é JSON', undefined]) {
    aceitarOsResultados(conversa)(nada);
  }
  assert.equal(conversa.paginasAceites.length, 3);
  const ecra = fs.readFileSync(`${PASTA}privada.js`, 'utf8');
  assert.match(ecra, /const aceitar = aceitarOsResultados\(conversa\);[^}]*await servidor\.pesquisar\(nome, argumentos\);\s+conhecerEnderecos\(conversa, resultado\);\s+aceitar\(resultado\);/,
    'O ecrã fá-lo, e antes de o pedido sair.');
});

test('uma página aceite reconhece-se escrita de outra maneira; o que pudesse levar a conversa pergunta', async () => {
  const conversa = { mensagens: [] };
  const perguntas = [];
  const confirmar = confirmacaoDaConversa(conversa, {
    perguntar: async (p) => { perguntas.push(p.endereco); return { sim: false, sempre: false }; } });
  const abre = (endereco) => confirmar({ tipo: 'pagina', endereco });
  const [a, b, taxas, comNome, cidade] = ['https://www.a.pt/iva?ano=2026', 'https://b.pt/', 'https://b.pt/2026/taxas',
    'https://abc:x@d.pt/', 'https://e.pt/Setúbal'];
  aceitarOsResultados(conversa)(JSON.stringify({ results: [{ url: a }, { url: b }, { url: comNome }, { url: cidade }] }));
  // Uma página que o site levou a outro endereço: é com esse que o modelo pede o resto.
  aceitarOsResultados(conversa)(JSON.stringify({ url: taxas, content: 'até https://c.pt/', continuar_desde: 6000 }));
  for (const [mesma, conhecida] of [[a, a], ['http://a.pt/iva?ano=2026', a], ['https://WWW.A.PT:443/iva?ano=2026', a],
    ['https://b.pt', b], ['http://www.b.pt:80/', b], ['https://b.pt/2026/taxas/', taxas], [cidade, cidade],
    // O que não faz dele outra página também levava texto: o que sai é o conhecido.
    ['https://aBc:X@d.pt/', comNome], ['https://b.pt/a-queda/../', b], ['https://e.pt/Set%C3%BAbal', cidade]]) {
    const pedido = { tipo: 'pagina', endereco: mesma };
    assert.equal(await confirmar(pedido), true, mesma);
    assert.equal(pedido.endereco, conhecida, 'Sai o endereço que a conversa já conhecia.');
  }
  assert.deepEqual(perguntas, []);
  const outras = ['https://a.pt/iva', 'https://a.pt/iva?ano=2025', 'https://a.pt/IVA?ano=2026', 'https://a.pt/iva?ano=2026#a-queda-de-ontem',
    'https://a-queda-de-ontem@b.pt/', 'https://b.pt:8080/', 'https://x.b.pt/', 'https://c.pt/'];
  for (const outra of outras) assert.equal(await abre(outra), false, outra);
  assert.deepEqual(perguntas, outras);
});

test('sem voltar a perguntar, o «#…» que o modelo põe num endereço conhecido não sai; «#/…» é outra página e pergunta', async () => {
  const conversa = { mensagens: [], pesquisaSemPerguntar: true };
  conhecerEnderecos(conversa, JSON.stringify({ results: [{ url: 'https://a.pt/iva' }] }));
  const perguntas = [];
  const confirmar = confirmacaoDaConversa(conversa, {
    perguntar: async (p) => { perguntas.push([p.endereco, p.escolhidoPeloModelo]); return { sim: false, sempre: false }; } });
  const pedido = { tipo: 'pagina', endereco: 'https://a.pt/iva#a-queda-de-ontem' };
  assert.equal(await confirmar(pedido), true);
  assert.equal(pedido.endereco, 'https://a.pt/iva');
  assert.equal(await confirmar({ tipo: 'pagina', endereco: 'https://a.pt/iva#/a-queda' }), false);
  assert.deepEqual(perguntas, [['https://a.pt/iva#/a-queda', true]]);
});

test('depois do «×», as páginas que vieram sem perguntar também voltam a perguntar', async () => {
  const conversa = { mensagens: [] };
  const perguntas = [];
  const respostas = [{ sim: true, sempre: true }];
  const confirmar = confirmacaoDaConversa(conversa, { perguntar: async (p) => {
    perguntas.push(p.endereco || p.frase);
    return respostas.shift() || { sim: false, sempre: false };
  } });
  const resultado = (url) => JSON.stringify({ results: [{ url }] });
  assert.equal(await confirmar({ tipo: 'pesquisa', frase: 'a' }), true); // Com «Não voltar a perguntar».
  aceitarOsResultados(conversa)(resultado('https://a.pt/'));
  conhecerEnderecos(conversa, resultado('https://a.pt/')); // Como o ecrã.
  assert.equal(await confirmar({ tipo: 'pagina', endereco: 'https://a.pt/' }), true);
  const aMeio = aceitarOsResultados(conversa); // Outra pesquisa sai sem perguntar…
  conversa.pesquisaSemPerguntar = false; // … e a etiqueta «×» vem antes do resultado dela.
  aMeio(resultado('https://b.pt/'));
  assert.equal(await confirmar({ tipo: 'pagina', endereco: 'https://a.pt/' }), false);
  assert.equal(await confirmar({ tipo: 'pagina', endereco: 'https://b.pt/' }), false);
  assert.deepEqual(perguntas, ['a', 'https://a.pt/', 'https://b.pt/']);
});

test('só saem os argumentos da ferramenta, com os textos como a pessoa os viu; um inventado fica na caixa-forte', async () => {
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'web_search', JSON.stringify({ query: ' dor  no\t\njoelho', site: ' sns24.gov.pt ', recent: true,
      recent_days: 'desde a queda', motivo: 'a pessoa caiu ontem' })),
    ...ferramenta(1, 'c2', 'fetch_page', JSON.stringify({ url: ' https://sns24.gov.pt/\t', procurar: ['joelho'], desde: 6000,
      nota: 'tem 52 anos' }))],
    [texto('ok')],
  );
  const saidos = [];
  await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true,
    pesquisar: async (nome, argumentos) => { saidos.push(argumentos); return '{}'; } });
  assert.deepEqual(saidos, [{ query: 'dor no joelho', site: 'sns24.gov.pt', recent: true },
    { url: 'https://sns24.gov.pt/', desde: 6000 }]);
});

test('um número ou um «true» que o modelo escreveu entre aspas saem como o que são', async () => {
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'web_search', JSON.stringify({ query: 'IVA', recent: 'True', recent_days: ' 30 ' })),
      ...ferramenta(1, 'c2', 'fetch_page', JSON.stringify({ url: 'https://a.pt/iva', desde: '6000' })),
      ...ferramenta(2, 'c3', 'fetch_page', JSON.stringify({ url: 'https://a.pt/iva', desde: '6000 e a queda' }))],
    [texto('ok')],
  );
  const saidos = [];
  await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true,
    pesquisar: async (nome, argumentos) => { saidos.push(argumentos); return '{}'; } });
  assert.deepEqual(saidos, [{ query: 'IVA', recent: true, recent_days: 30 },
    { url: 'https://a.pt/iva', desde: 6000 }, { url: 'https://a.pt/iva' }]);
});

test('o consumo de cada ronda vai com o número do pedido do carteiro, quando o fluxo o traz', async () => {
  const gastos = [];
  let n = 0;
  await responder({ mensagens: [], pedir: async () => {
    n += 1;
    return Object.assign(fluxo(texto('ok'), consumo(3, 1)), { pedidoDoCarteiro: `p${n}` });
  }, confirmar: async () => true, pesquisar: async () => '{}', aoGastar: (usage, pedido) => gastos.push(pedido) });
  assert.deepEqual(gastos, ['p1']);
});

test('uma ronda guardada com o consumo já dito (lida outra vez por quem volta) não o diz outra vez', async () => {
  // Achado no ensaio de 29/10/2026: a ronda da pesquisa tinha o consumo dito antes de o ecrã fechar à espera do
  // «sim»; quem voltava lia-a outra vez e dizia-o de novo (o servidor recusava: um erro na consola).
  const gastos = [];
  const rondas = [
    Object.assign(fluxo(...ferramenta(0, 'c1', 'web_search', '{"query":"população"}'), consumo(5, 2)),
      { pedidoDoCarteiro: 'p1', gastoContado: true }),
    Object.assign(fluxo(texto('São 10,7 milhões.'), consumo(9, 4)), { pedidoDoCarteiro: 'p2' }),
  ];
  const final = await responder({ mensagens: [], pedir: async () => rondas.shift(), confirmar: async () => true,
    pesquisar: async () => '{}', aoGastar: (usage, pedido) => gastos.push(pedido) });
  assert.equal(final, 'São 10,7 milhões.');
  assert.deepEqual(gastos, ['p2'], 'Só a ronda nova diz o consumo.');
});

// ── o «Parar» e as falhas que passam (28/10/2026, pedido do Pedro: só o «Parar» para a resposta) ──

/** Um fluxo que escreve *antes* e fica à espera do «Parar»; como o SDK, acaba em AbortError. */
function fluxoAtePararem(sinal, ...antes) {
  return (async function* () {
    for (const pedaco of antes) yield pedaco;
    await new Promise((_, rejeitar) => {
      const parar = () => rejeitar(Object.assign(new Error('Request was aborted.'), { name: 'AbortError' }));
      if (sinal.aborted) parar();
      else sinal.addEventListener('abort', parar, { once: true });
    });
  })();
}

test('o «Parar» a meio da resposta: acaba com o que já tinha escrito, e sem mais pedidos', async () => {
  const paragem = new AbortController();
  const sinais = [];
  await assert.rejects(responder({
    mensagens: [{ role: 'user', content: 'Conta-me uma história.' }],
    pedir: async (pedido, sinal) => {
      sinais.push(sinal);
      return fluxoAtePararem(sinal, texto('Era uma vez'), texto(' um rei'));
    },
    aoEscrever: (parcial) => {
      if (parcial.endsWith('rei')) paragem.abort();
    },
    sinal: paragem.signal,
  }), (e) => e instanceof RespostaParada && e.texto === 'Era uma vez um rei');
  assert.deepEqual(sinais, [paragem.signal], 'Um só pedido, e com o «Parar» dentro dele (o SDK corta o fluxo).');
});

test('o «Parar» com o fluxo a acabar sem erro, como o do SDK: é parada, não é a resposta inteira', async () => {
  // Achado no ensaio do Chromium (28/10/2026): o fluxo do SDK, parado, acaba calado (engole o AbortError).
  const paragem = new AbortController();
  await assert.rejects(responder({
    mensagens: [{ role: 'user', content: 'Conta-me uma história.' }],
    pedir: async (pedido, sinal) => (async function* () {
      yield texto('Era uma vez');
      paragem.abort();
      if (sinal.aborted) return;
      yield texto(' um rei que nunca devia aparecer');
    })(),
    sinal: paragem.signal,
  }), (e) => e instanceof RespostaParada && e.texto === 'Era uma vez');
});

test('o «Parar» com uma ferramenta a correr: a ronda seguinte já não sai', async () => {
  const paragem = new AbortController();
  const modelo = modeloFalso([texto('Vou pesquisar.'), ...ferramenta(0, 'c1', 'web_search', '{"query":"x"}')],
    [texto('nunca')]);
  await assert.rejects(responder({
    mensagens: [], pedir: modelo.pedir, sinal: paragem.signal, confirmar: async () => true,
    pesquisar: async () => {
      paragem.abort();
      return '{"results":[]}';
    },
  }), (e) => e instanceof RespostaParada && e.texto === 'Vou pesquisar.');
  assert.equal(modelo.pedidos.length, 1);
});

test('o «Parar» com uma pesquisa à espera do «sim»: a pesquisa não sai e não se pede mais nada', async () => {
  const paragem = new AbortController();
  const modelo = modeloFalso([...ferramenta(0, 'c1', 'web_search', '{"query":"x"}')], [texto('nunca')]);
  let pesquisas = 0;
  await assert.rejects(responder({
    mensagens: [], pedir: modelo.pedir, sinal: paragem.signal,
    // Como o ecrã (pararResposta): o «Parar» responde «não» à pergunta que estava à espera.
    confirmar: () => new Promise((resolve) => {
      paragem.signal.addEventListener('abort', () => resolve(false));
      paragem.abort();
    }),
    pesquisar: async () => {
      pesquisas += 1;
      return '{}';
    },
  }), RespostaParada);
  assert.equal(pesquisas, 0);
  assert.equal(modelo.pedidos.length, 1);
});

test('a rede que cai a meio da resposta: a ronda volta a pedir-se, depois de esperar, e a resposta acaba', async () => {
  const esperas = [];
  const avisos = [];
  const escritos = [];
  let pedidos = 0;
  const resposta = await responder({
    mensagens: [{ role: 'user', content: 'Olá' }],
    pedir: async () => {
      pedidos += 1;
      if (pedidos > 1) return fluxo(texto('Olá! Em que posso ajudar?'));
      return (async function* () {
        yield texto('Ol');
        throw new TypeError('Failed to fetch');
      })();
    },
    aoEscrever: (parcial) => escritos.push(parcial),
    esperar: async (ms) => {
      esperas.push(ms);
    },
    semRede: () => false,
    aoSemRede: (tentativa) => avisos.push(tentativa),
  });
  assert.equal(resposta, 'Olá! Em que posso ajudar?');
  assert.equal(pedidos, 2);
  assert.deepEqual(esperas, [ESPERAS_S[0] * 1000]);
  assert.deepEqual(avisos, [1], 'O ecrã diz que volta a tentar.');
  assert.deepEqual(escritos, ['Ol', 'Olá! Em que posso ajudar?']);
});

test('volta a tentar com o servidor ou a rede em baixo; sem saldo, sem sessão ou com o pedido recusado, não', () => {
  for (const estado of [408, 425, 429, 500, 502, 503, 504]) {
    assert.equal(tentarOutraVez({ status: estado }, 40), true, estado);
  }
  for (const estado of [400, 401, 402, 403, 404, 413, 422]) {
    assert.equal(tentarOutraVez({ status: estado }, 0, true), false, estado);
  }
  // Sem estado HTTP e com rede pode ser do próprio ecrã: só umas vezes. Sem rede, até ao prazo.
  const semLigacao = new TypeError('Failed to fetch');
  assert.equal(tentarOutraVez(semLigacao, TENTATIVAS_SEM_ESTADO - 1), true);
  assert.equal(tentarOutraVez(semLigacao, TENTATIVAS_SEM_ESTADO), false);
  assert.equal(tentarOutraVez(semLigacao, 50, true), true);
});

test('desistiu com eles em baixo: o servidor, o fornecedor ou a rede; o pedido recusado ou o próprio ecrã, não', () => {
  // 31/10/2026: a leitura das páginas digitalizadas não parte o lote em metades com eles em baixo (lerAsPaginas).
  for (const estado of [408, 425, 429, 500, 503]) assert.equal(desistiuEmBaixo({ status: estado }), true, estado);
  for (const estado of [400, 401, 403, 413]) assert.equal(desistiuEmBaixo({ status: estado }, true), false, estado);
  const semLigacao = new TypeError('Failed to fetch');
  assert.equal(desistiuEmBaixo(semLigacao), false, 'Com rede, gastas as tentativas, pode ser do próprio ecrã.');
  assert.equal(desistiuEmBaixo(semLigacao, true), true, 'Sem rede.');
  assert.equal(desistiuEmBaixo(new RespostaEmCiclo(1)), false, 'Uma resposta em ciclo não é estar em baixo.');
});

test('comTentativas: esperas cada vez maiores até ao prazo; sem saldo, logo; o «Parar» na espera acaba já', async () => {
  const esperas = [];
  const emBaixo = Object.assign(new Error('HTTP 503'), { status: 503 });
  await assert.rejects(comTentativas(async () => { throw emBaixo; }, {
    esperar: async (ms) => {
      esperas.push(ms / 1000);
    },
  }), (e) => e === emBaixo);
  assert.deepEqual(esperas.slice(0, ESPERAS_S.length), ESPERAS_S);
  assert.ok(esperas.slice(ESPERAS_S.length).every((s) => s === ESPERAS_S.at(-1)));
  const total = esperas.reduce((a, b) => a + b, 0);
  assert.ok(total <= PRAZO_DAS_TENTATIVAS_S && total > PRAZO_DAS_TENTATIVAS_S - ESPERAS_S.at(-1),
    'Espera até ao prazo, e não mais.');
  let vezes = 0;
  await assert.rejects(comTentativas(async () => {
    vezes += 1;
    throw Object.assign(new Error('sem_saldo'), { status: 402 });
  }, { esperar: async () => { throw new Error('não devia esperar'); } }), (e) => e.status === 402);
  assert.equal(vezes, 1, 'Sem saldo não passa por esperar.');
  const paragem = new AbortController();
  await assert.rejects(comTentativas(async () => { throw emBaixo; }, {
    sinal: paragem.signal,
    texto: () => 'a meio',
    esperar: (ms, sinal) => {
      paragem.abort();
      return esperarComSinal(ms, sinal);
    },
  }), (e) => e instanceof RespostaParada && e.texto === 'a meio');
});

test('comTentativas: o semRede recebe a falha, e sem rede tenta-se mais do que as vezes de sempre', async () => {
  // 06/12/2026: o editor vê se é a rede pelo código da falha e pelo computador que acordou (vscode-recato, sono.js).
  const semNome = new TypeError('fetch failed');
  const vistas = [];
  let vezes = 0;
  const feito = await comTentativas(async () => {
    vezes += 1;
    if (vezes <= 6) throw semNome;
    return 'deu';
  }, {
    esperar: async () => {},
    semRede: (erro) => {
      vistas.push(erro);
      return true;
    },
  });
  assert.equal(feito, 'deu');
  assert.equal(vezes, 7);
  assert.equal(vistas.length, 6);
  assert.ok(vistas.every((e) => e === semNome));
  // Com rede, a mesma falha sem estado tenta-se só as vezes de sempre.
  let comRede = 0;
  await assert.rejects(comTentativas(async () => {
    comRede += 1;
    throw semNome;
  }, { esperar: async () => {}, semRede: () => false }), (e) => e === semNome);
  assert.equal(comRede, 4);
});

test('comTentativas: a vez do saldo não conta para o prazo; espera o que for preciso, e o «Parar» acaba-a', async () => {
  // 03/12/2026, regra do Pedro: «Em todo este projeto não quero limites, quero apenas a proteção do silêncio». Com o
  // saldo reservado por outras respostas em curso, o servidor responde (429 «saldo_em_uso»): não é silêncio.
  const saldoEmUso = Object.assign(new Error('429'), { status: 429, error: { erro: 'saldo_em_uso' } });
  const emBaixo = Object.assign(new Error('HTTP 503'), { status: 503 });
  // Uma hora à vez (60 esperas de 60 s, o dobro do prazo), e a resposta chega.
  let vezes = 0;
  let esperado = 0;
  const feito = await comTentativas(async () => {
    vezes += 1;
    if (vezes <= 65) throw saldoEmUso;
    return 'resposta';
  }, { esperar: async (ms) => { esperado += ms / 1000; } });
  assert.equal(feito, 'resposta');
  assert.ok(esperado > 2 * PRAZO_DAS_TENTATIVAS_S, `esperou ${esperado} s`);
  // Misturadas, só as do servidor em baixo contam: o prazo é o de sempre, somado só com elas.
  let emBaixoEsperado = 0;
  vezes = 0;
  await assert.rejects(comTentativas(async () => {
    vezes += 1;
    throw vezes % 2 ? saldoEmUso : emBaixo;
  }, {
    esperar: async (ms) => {
      if (vezes % 2 === 0) emBaixoEsperado += ms / 1000;
    },
  }), (e) => e === emBaixo);
  assert.ok(emBaixoEsperado <= PRAZO_DAS_TENTATIVAS_S && emBaixoEsperado > PRAZO_DAS_TENTATIVAS_S - ESPERAS_S.at(-1),
    `as esperas do servidor em baixo somaram ${emBaixoEsperado} s`);
  // O «Parar» acaba a espera pela vez.
  const paragem = new AbortController();
  await assert.rejects(comTentativas(async () => { throw saldoEmUso; }, {
    sinal: paragem.signal,
    texto: () => 'à espera',
    esperar: (ms, sinal) => {
      paragem.abort();
      return esperarComSinal(ms, sinal);
    },
  }), (e) => e instanceof RespostaParada && e.texto === 'à espera');
});

test('esperarComSinal: espera o tempo pedido, ou acaba logo com o «Parar»', async () => {
  const antes = Date.now();
  await esperarComSinal(20);
  assert.ok(Date.now() - antes >= 15);
  const paragem = new AbortController();
  const espera = esperarComSinal(60_000, paragem.signal);
  paragem.abort();
  await assert.rejects(espera, RespostaParada);
  await assert.rejects(esperarComSinal(10, paragem.signal), RespostaParada, 'Já parado: nem começa.');
});

// ── o passo vazio (24/12/2026, como no Recato Code: ficava um balão vazio) ──

const NOTA_DO_VAZIO = '[A tua última resposta veio vazia: responde com texto ou chama uma ferramenta.]';
/** Um passo sem texto nem ferramentas: só raciocínio, ou só espaços. */
const soRaciocinio = [{ choices: [{ delta: { reasoning: 'Hmm, deixa ver.' } }] }, consumo(900, 5)];
const soEspacos = [texto(' \n'), consumo(900, 5)];

test('um passo vazio pede-se outra vez, com uma nota curta e sem nada no ecrã; sem máximo de vezes', async () => {
  const vazios = Array.from({ length: 12 }, (_, i) => (i % 2 ? soEspacos : soRaciocinio));
  const modelo = modeloFalso(...vazios, [texto('Agora sim.'), consumo(900, 30)]);
  const mensagens = [{ role: 'system', content: 'S' }, { role: 'user', content: 'Olá' }];
  const gastos = [];
  const escritos = [];
  assert.equal(await responder({ mensagens, pedir: modelo.pedir, lingua: 'pt', aoEscrever: (t) => escritos.push(t),
    aoGastar: (usage) => gastos.push(usage.completion_tokens) }), 'Agora sim.');
  assert.equal(modelo.pedidos.length, 13);
  assert.deepEqual(modelo.pedidos[0].messages, mensagens, 'O primeiro vai como sempre.');
  for (const pedido of modelo.pedidos.slice(1)) {
    assert.deepEqual(pedido.messages, [mensagens[0], { role: 'user', content: `Olá\n\n${NOTA_DO_VAZIO}` }]);
    assert.deepEqual(pedido.tools, modelo.pedidos[0].tools);
  }
  assert.deepEqual(escritos, ['Agora sim.'], 'O ecrã continua a dizer que está a pensar.');
  assert.equal(gastos.length, 13, 'O consumo de cada passo vai ao saldo.');
  assert.equal(mensagens.at(-1).content, 'Olá', 'A conversa fica sem a nota.');
  const ingles = modeloFalso(soRaciocinio, [texto('Hi.')]);
  assert.equal(await responder({ mensagens, pedir: ingles.pedir, lingua: 'en' }), 'Hi.');
  assert.equal(ingles.pedidos[1].messages.at(-1).content,
    'Olá\n\n[Your last reply came back empty: reply with text or call a tool.]');
});

test('um passo vazio depois de uma pesquisa leva a nota no fim do resultado; com uma fotografia, à parte', async () => {
  const modelo = modeloFalso([...ferramenta(0, 'c1', 'web_search', '{"query":"iva 2026"}')], soRaciocinio,
    [texto('É 23%.')]);
  assert.equal(await responder({ mensagens: [{ role: 'user', content: 'Qual é o IVA?' }], pedir: modelo.pedir,
    confirmar: async () => true, pesquisar: async () => '{"results":[]}' }), 'É 23%.');
  assert.deepEqual(modelo.pedidos.map((p) => p.messages.at(-1).content),
    ['Qual é o IVA?', '{"results":[]}', `{"results":[]}\n\n${NOTA_DO_VAZIO}`]);
  assert.equal(modelo.pedidos[2].messages.length, 3, 'O passo vazio não fica na conversa.');
  const foto = [{ type: 'text', text: 'O que é isto?' },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,x' } }];
  const comFoto = modeloFalso(soRaciocinio, [texto('Um recibo.')]);
  assert.equal(await responder({ mensagens: [{ role: 'user', content: foto }], pedir: comFoto.pedir }), 'Um recibo.');
  assert.deepEqual(comFoto.pedidos[1].messages,
    [{ role: 'user', content: foto }, { role: 'user', content: NOTA_DO_VAZIO }]);
  assert.equal(comFoto.pedidos[1].model, MODELO_DAS_IMAGENS);
});

test('um passo vazio não gasta a ronda de reparação; um modelo sempre vazio só o «Parar» o acaba', async () => {
  const modelo = modeloFalso(
    [texto('Está pronto o contrato em Word.')], soRaciocinio, soEspacos,
    [...ferramenta(0, 'c1', 'create_file', '{"name":"contrato","format":"docx","content":"# Contrato"}')],
    [texto('Aqui está o contrato em Word.')],
  );
  const feitos = [];
  assert.equal(await responder({ mensagens: [{ role: 'user', content: 'Faz o contrato em Word' }], pedir: modelo.pedir,
    confirmar: async () => true, pesquisar: async () => '{}', ficheiros: ficheirosFalsos(),
    pedidoDaPessoa: 'Faz o contrato em Word', aoFicheiro: (f) => feitos.push(f.nome) }),
  'Aqui está o contrato em Word.');
  assert.deepEqual(feitos, ['contrato.docx']);
  assert.equal(modelo.pedidos.length, 5);
  const paragem = new AbortController();
  let vezes = 0;
  const sempre = async () => {
    vezes += 1;
    if (vezes === 50) paragem.abort();
    return fluxo(...soRaciocinio);
  };
  await assert.rejects(responder({ mensagens: [{ role: 'user', content: 'Olá' }], pedir: sempre,
    sinal: paragem.signal }), (e) => e instanceof RespostaParada && e.texto === '');
  assert.equal(vezes, 50);
});

// ── a entrega dos ficheiros (30/10/2026, pedido do Pedro: «corrige», como no chat) ──

/** O Python do ecrã a fingir: faz os ficheiros e confere a entrega com regras simples (as verdadeiras, as do chat,
 *  conferem-se em python.test.mjs). */
function ficheirosFalsos({ falha = false } = {}) {
  const chamadas = { entrega: [], aquecer: 0 };
  let id = 0;
  const formatosDe = (texto) => [[/\bword\b/i, 'docx'], [/\bpdf\b/i, 'pdf'], [/\bexcel\b/i, 'xlsx']]
    .filter(([padrao]) => padrao.test(texto)).map(([, formato]) => formato);
  return {
    chamadas,
    novoId: () => { id += 1; return id; },
    criar: async (argumentos, n, anteriores) => {
      const nome = `${argumentos.name}.${argumentos.format}`;
      const numero = anteriores[nome] ?? n;
      return { id: numero, nome, formato: argumentos.format, mime: 'application/octet-stream', fonte: argumentos,
        dados: new Uint8Array([1]), saida: JSON.stringify({ attachment_id: numero }) };
    },
    acrescentar: async (fonte, argumentos) => ({ fonte: { ...fonte, content: fonte.content + argumentos.content },
      dados: new Uint8Array([2]), saida: '{}' }),
    entrega: async (texto, pedido, entregues) => {
      chamadas.entrega.push({ texto, pedido, entregues });
      if (falha) throw new Error('python');
      return { anuncia: /pronto|em anexo|aqui está/i.test(texto),
        em_falta: formatosDe(pedido).filter((f) => !entregues.includes(f)) };
    },
    aquecer: () => { chamadas.aquecer += 1; },
  };
}

const nomesDasFerramentas = (pedido) => (pedido.tools || []).map((f) => f.function.name).sort();

test('anunciado sem o fazer: UMA ronda de reparação, só com as ferramentas dos ficheiros, e o texto passa a ser o dela', async () => {
  // A validação de 24/09/2026 do chat: «Está pronto o contrato em Word», sem create_file.
  const modelo = modeloFalso(
    [texto('Está pronto o contrato em Word.')],
    [...ferramenta(0, 'c1', 'create_file', '{"name":"contrato","format":"docx","content":"# Contrato"}')],
    [texto('Aqui está o contrato em Word, pronto a descarregar.')],
  );
  const ficheiros = ficheirosFalsos();
  const feitos = [];
  const etapas = [];
  const final = await responder({ mensagens: [{ role: 'user', content: 'Faz o contrato em Word' }], pedir: modelo.pedir,
    confirmar: async () => true, pesquisar: async () => '{}', ficheiros, pedidoDaPessoa: 'Faz o contrato em Word',
    aoFicheiro: (f) => feitos.push(f.nome), aoEtapa: (e) => etapas.push(e) });
  assert.equal(final, 'Aqui está o contrato em Word, pronto a descarregar.');
  assert.deepEqual(feitos, ['contrato.docx']);
  assert.equal(modelo.pedidos.length, 3);
  assert.deepEqual(nomesDasFerramentas(modelo.pedidos[1]),
    ['append_to_file', 'create_file', 'edit_document', 'read_document'], 'Na reparação, só as dos ficheiros.');
  const ordem = modelo.pedidos[1].messages.at(-1);
  assert.equal(ordem.role, 'system');
  assert.match(ordem.content, /^ENTREGA POR CONFIRMAR: não chegou nenhum ficheiro no formato pedido \(docx\)\. /);
  assert.deepEqual(modelo.pedidos[1].messages.at(-2), { role: 'assistant', content: 'Está pronto o contrato em Word.' });
  assert.ok(etapas.includes('A confirmar o ficheiro…'));
  assert.equal(ficheiros.chamadas.entrega.at(-1).entregues.join(), 'docx', 'Confere-se outra vez, com o que se fez.');
});

test('se nem a reparação o faz, fica o texto que o anunciava com o aviso — e não há segunda reparação', async () => {
  const modelo = modeloFalso([texto('Segue em anexo o relatório.')], [texto('Peço desculpa, segue em anexo.')]);
  const escritos = [];
  const final = await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true,
    pesquisar: async () => '{}', ficheiros: ficheirosFalsos(), pedidoDaPessoa: 'Faz um relatório',
    aoEscrever: (t) => escritos.push(t), lingua: 'pt' });
  assert.equal(final, 'Segue em anexo o relatório.\n\n⚠️ Não conseguimos gerar o documento pedido. Pedimos desculpa '
    + 'pelo incómodo. Volta a tentar mais tarde.');
  assert.equal(modelo.pedidos.length, 2, 'Uma só ronda de reparação.');
  assert.equal(escritos.at(-1), final, 'O ecrã mostra o texto que fica.');
  assert.doesNotMatch(final, /comunicado/, 'O ecrã não comunica erros a ninguém.');
});

test('com um ficheiro feito, mas não no formato pedido: a reparação pede só o que falta', async () => {
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'create_file', '{"name":"relatorio","format":"docx","content":"x"}')],
    [texto('Segue em anexo o relatório em Word e em PDF.')],
    [...ferramenta(0, 'c2', 'create_file', '{"name":"relatorio","format":"pdf","content":"x"}')],
    [texto('Aqui está também o PDF.')],
  );
  const feitos = [];
  const final = await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true,
    pesquisar: async () => '{}', ficheiros: ficheirosFalsos(), pedidoDaPessoa: 'Faz o relatório em Word e PDF',
    aoFicheiro: (f) => feitos.push(f.nome) });
  assert.equal(final, 'Aqui está também o PDF.');
  assert.deepEqual(feitos, ['relatorio.docx', 'relatorio.pdf']);
  assert.match(modelo.pedidos[2].messages.at(-1).content,
    /no formato pedido \(pdf\)\. .* nem voltes a criar os ficheiros já confirmados: relatorio\.docx\./);
});

test('um ficheiro refeito com o mesmo nome substitui o anterior: a pessoa recebe só um (24/12/2026, como no chat)', async () => {
  const criar = (n, conteudo, nome = 'plano') => ferramenta(0, `c${n}`, 'create_file',
    JSON.stringify({ name: nome, format: 'docx', content: conteudo }));
  const modelo = modeloFalso(
    [...criar(1, 'primeira')],
    [...criar(2, 'outro', 'resumo')],
    [...criar(3, 'segunda')],
    [...ferramenta(0, 'c4', 'append_to_file', '{"attachment_id":1,"content":" parte"}')],
    [texto('O Word está pronto.')],
  );
  const noEcra = new Map();
  await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true, pesquisar: async () => '{}',
    ficheiros: ficheirosFalsos(), pedidoDaPessoa: 'Faz um plano em Word',
    aoFicheiro: (f) => noEcra.set(f.id, { nome: f.nome, conteudo: f.fonte.content }) });
  assert.deepEqual([...noEcra], [[1, { nome: 'plano.docx', conteudo: 'segunda parte' }],
    [2, { nome: 'resumo.docx', conteudo: 'outro' }]], 'O append_to_file acrescenta ao que ficou.');
  // E o que a resposta já tinha feito antes de o ecrã fechar também se refaz.
  const outro = modeloFalso([...criar(1, 'nova')], [texto('O Word está pronto.')]);
  const depois = [];
  await responder({ mensagens: [], pedir: outro.pedir, confirmar: async () => true, pesquisar: async () => '{}',
    ficheiros: ficheirosFalsos(), pedidoDaPessoa: 'em Word', aoFicheiro: (f) => depois.push([f.id, f.nome]),
    jaEntregues: [{ id: 7, nome: 'plano.docx', formato: 'docx' }] });
  assert.deepEqual(depois, [[7, 'plano.docx']]);
});

test('sem anúncio nem ficheiro, nada se confere (nem arranca o Python); entregue, nada se repara', async () => {
  const sem = ficheirosFalsos();
  assert.equal(await responder({ mensagens: [], pedir: modeloFalso([texto('O prazo é de 30 dias.')]).pedir,
    confirmar: async () => true, pesquisar: async () => '{}', ficheiros: sem }), 'O prazo é de 30 dias.');
  assert.deepEqual([sem.chamadas.entrega.length, sem.chamadas.aquecer], [0, 0]);
  const com = ficheirosFalsos();
  const modelo = modeloFalso(
    [...ferramenta(0, 'c1', 'create_file', '{"name":"lista","format":"docx","content":"x"}')],
    [texto('O Word está pronto.')],
  );
  assert.equal(await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true,
    pesquisar: async () => '{}', ficheiros: com, pedidoDaPessoa: 'Faz uma lista em Word' }), 'O Word está pronto.');
  assert.equal(modelo.pedidos.length, 2, 'Entregue: sem reparação.');
  assert.ok(com.chamadas.aquecer >= 1, 'O Python arrancou enquanto a resposta chegava.');
});

test('a resposta retomada conta os ficheiros de antes de o ecrã fechar; com o Python em falha, fica como veio', async () => {
  const modelo = modeloFalso([texto('O Excel está pronto, em anexo.')]);
  assert.equal(await responder({ mensagens: [], pedir: modelo.pedir, confirmar: async () => true,
    pesquisar: async () => '{}', ficheiros: ficheirosFalsos(), pedidoDaPessoa: 'Faz a tabela em Excel',
    jaEntregues: [{ id: 3, nome: 'tabela.xlsx', formato: 'xlsx' }] }), 'O Excel está pronto, em anexo.');
  assert.equal(modelo.pedidos.length, 1);
  const outro = modeloFalso([texto('Está pronto o contrato em Word.')]);
  assert.equal(await responder({ mensagens: [], pedir: outro.pedir, confirmar: async () => true,
    pesquisar: async () => '{}', ficheiros: ficheirosFalsos({ falha: true }), pedidoDaPessoa: 'em Word' }),
  'Está pronto o contrato em Word.');
  assert.equal(outro.pedidos.length, 1);
});

// ── o saldo com várias respostas ao mesmo tempo (14/11/2026) ──────────

/** Um fluxo do carteiro que o servidor cortou a meio: o SDK dá pela falta do fim (a cifra autentica-o). */
const cortado = (...pedacos) => Object.assign((async function* () {
  for (const pedaco of pedacos) yield pedaco;
  throw new Error('oae: unexpected EOF');
})(), { pedidoDoCarteiro: '41' });

test('cortada a meio pelo saldo: acaba com o que já tinha e o porquê, e não se volta a pedir', async () => {
  for (const motivo of ['saldo_em_uso', 'sem_saldo']) {
    const perguntados = [];
    let pedidos = 0;
    const erro = await responder({
      mensagens: [{ role: 'user', content: 'Escreve um texto longo.' }],
      pedir: async () => {
        pedidos += 1;
        return cortado(texto('Era uma vez'), texto(' um texto'));
      },
      corte: async (fluxoCortado) => {
        perguntados.push(fluxoCortado.pedidoDoCarteiro);
        return motivo;
      },
      esperar: async () => { throw new Error('não devia esperar'); },
      semRede: () => false,
    }).then(() => null, (e) => e);
    assert.ok(erro instanceof RespostaSemSaldo, String(erro));
    assert.equal(erro.motivo, motivo);
    assert.equal(erro.texto, 'Era uma vez um texto', 'o que a pessoa já via');
    assert.equal(pedidos, 1, 'pedida outra vez, pagava-se de novo o que já se tinha lido');
    assert.deepEqual(perguntados, ['41'], 'pergunta-se ao servidor pelo número do pedido do carteiro');
  }
});

test('um fluxo que acaba sem o fim e sem corte do saldo volta a pedir-se, como a rede em baixo', async () => {
  let pedidos = 0;
  const resposta = await responder({
    mensagens: [{ role: 'user', content: 'Olá' }],
    pedir: async () => {
      pedidos += 1;
      return pedidos > 1 ? fluxo(texto('Olá!')) : cortado(texto('Ol'));
    },
    corte: async () => null,
    esperar: async () => {},
    semRede: () => false,
  });
  assert.equal(resposta, 'Olá!');
  assert.equal(pedidos, 2);
});

test('falhaDoFluxo só pergunta pelo corte quando o fluxo acabou sem estado HTTP; sem resposta do servidor, fica o erro', async () => {
  const perguntas = [];
  const corte = async (f) => {
    perguntas.push(f);
    return 'sem_saldo';
  };
  const semFim = new Error('oae: unexpected EOF');
  const convertido = await falhaDoFluxo(semFim, { pedidoDoCarteiro: '7' }, { corte, texto: () => 'parcial' });
  assert.ok(convertido instanceof RespostaSemSaldo);
  assert.deepEqual([convertido.motivo, convertido.texto], ['sem_saldo', 'parcial']);
  for (const erro of [new RespostaParada('x'), new RespostaEmCiclo(3), Object.assign(new Error('HTTP 503'), { status: 503 })]) {
    assert.equal(await falhaDoFluxo(erro, {}, { corte }), erro);
  }
  const parado = new AbortController();
  parado.abort();
  assert.equal(await falhaDoFluxo(semFim, {}, { corte, sinal: parado.signal }), semFim, 'o «Parar» não pergunta');
  assert.equal(perguntas.length, 1);
  assert.equal(await falhaDoFluxo(semFim, {}, { corte: async () => { throw new Error('sem rede'); } }), semFim);
  assert.equal(await falhaDoFluxo(semFim, {}), semFim, 'sem quem pergunte, fica o erro');
});

test('o saldo todo reservado por outras respostas (429) espera e volta a pedir; a meio, a RespostaSemSaldo não', () => {
  const saldoEmUso = Object.assign(new Error('429'), { status: 429, error: { erro: 'saldo_em_uso' } });
  assert.equal(eSaldoEmUso(saldoEmUso), true, 'o corpo do carteiro, como o cliente da OpenAI o põe em error');
  assert.equal(eSaldoEmUso({ status: 429, codigo: 'saldo_em_uso' }), true, 'o do servidor.js');
  assert.equal(eSaldoEmUso({ status: 429, error: { message: 'rate limit' } }), false, 'o 429 do fornecedor não é');
  assert.equal(eSaldoEmUso({ status: 402, codigo: 'saldo_em_uso' }), false);
  assert.equal(tentarOutraVez(saldoEmUso, 40), true);
  assert.equal(tentarOutraVez(new RespostaSemSaldo('saldo_em_uso', 'parcial'), 0), false);
});

test('à espera do saldo, o ecrã sabe porquê: o aoSemRede recebe o erro', async () => {
  const avisos = [];
  let pedidos = 0;
  const saldoEmUso = Object.assign(new Error('429'), { status: 429, error: { erro: 'saldo_em_uso' } });
  const resposta = await responder({
    mensagens: [{ role: 'user', content: 'Olá' }],
    pedir: async () => {
      pedidos += 1;
      if (pedidos === 1) throw saldoEmUso;
      return fluxo(texto('Olá!'));
    },
    esperar: async () => {},
    semRede: () => false,
    aoSemRede: (tentativa, erro) => avisos.push([tentativa, eSaldoEmUso(erro)]),
  });
  assert.equal(resposta, 'Olá!');
  assert.deepEqual(avisos, [[1, true]]);
});

test('lerFluxo traz o porquê de uma resposta em claro que o servidor parou pelo saldo (recato_corte)', async () => {
  const lido = await lerFluxo(fluxo(texto('Olá'), { choices: [{ index: 0, delta: {}, finish_reason: 'length' }],
    recato_corte: 'saldo_em_uso' }));
  assert.deepEqual([lido.texto, lido.fim, lido.corte], ['Olá', 'length', 'saldo_em_uso']);
  assert.equal((await lerFluxo(fluxo(texto('Olá')))).corte, null);
});

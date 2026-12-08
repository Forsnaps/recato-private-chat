// D7 «Sem limites», V37 (06/12/2026, decisão 4 = A): as imagens da conversa privada que não cabem no pedido ao modelo
// descrevem-se uma vez, como no chat, com a etapa «A ver as imagens da conversa: 1 de 2…»; a descrição fica na conversa
// e vai como texto nas respostas seguintes. Até aí o modelo só sabia quantas eram. Testes de privada/imagens.js (e da
// ligação no privada.js). Correm com: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  avisoDasImagensDeFora, chaveDaImagem, descreverAsDeFora, notaDaImagemDescrita, notaDasImagensDeFora, paraOModelo,
  PROMPT_DESCREVER,
} from '../imagens.js';
import { TEXTOS } from '../textos.js';

/** Uma imagem a fingir com *n* bytes em base64. */
const imagem = (n, marca = 'A') => `data:image/jpeg;base64,${marca.repeat(n - 23)}`;
const eu = (texto, imagens) => ({ papel: 'eu', texto, ...(imagens ? { imagens } : {}) });
const recato = (texto) => ({ papel: 'recato', texto });
const textoDe = (mensagem) => (Array.isArray(mensagem.content)
  ? mensagem.content.filter((b) => b.type === 'text').map((b) => b.text).join('') : mensagem.content);

// Seis fotos de 100 bytes; no pedido cabem 400: as 2 mais antigas ficam de fora.
const FOTOS = ['B', 'C', 'D', 'E', 'F', 'G'].map((marca) => imagem(100, marca));
const CONVERSA = [eu('Fotos da obra.', FOTOS.slice(0, 3)), recato('Vi.'), eu('Mais estas.', FOTOS.slice(3)),
  recato('Vi.'), eu('O que achas do telhado?')];
const CABEM = { bytesPorPedido: 400 };

test('paraOModelo diz quais ficaram de fora, pela ordem em que deixaram de caber', () => {
  const { deFora } = paraOModelo('S', CONVERSA, CABEM);
  assert.deepEqual(deFora, [{ i: 0, url: FOTOS[1] }, { i: 0, url: FOTOS[0] }]);
});

test('com descrições, as de fora vão como texto e o aviso do sistema conta só as sem descrição', () => {
  const descricoes = new Map([[chaveDaImagem(FOTOS[0]), 'Telhado com 3 telhas partidas.']]);
  const { mensagens } = paraOModelo('S', CONVERSA, { ...CABEM, descricoes });
  assert.equal(textoDe(mensagens[1]), `Fotos da obra.${notaDaImagemDescrita('Telhado com 3 telhas partidas.')}`
    + notaDasImagensDeFora(1));
  assert.equal(mensagens[0].content, `S${avisoDasImagensDeFora(1)}`);
  descricoes.set(chaveDaImagem(FOTOS[1]), 'Caleira solta.');
  const todas = paraOModelo('S', CONVERSA, { ...CABEM, descricoes }).mensagens;
  assert.equal(textoDe(todas[1]), `Fotos da obra.${notaDaImagemDescrita('Telhado com 3 telhas partidas.')}`
    + notaDaImagemDescrita('Caleira solta.'));
  assert.equal(todas[0].content, 'S', 'Todas descritas: sem o aviso das que não vê.');
  assert.ok(!textoDe(todas[1]).includes('Não as vês'));
});

test('cada imagem de fora descreve-se uma vez, com a etapa «1 de 2…» e «2 de 2…»', async () => {
  const descricoes = new Map();
  const pedidas = [];
  const etapas = [];
  const descrever = async (url) => {
    pedidas.push(url);
    return `descrição ${pedidas.length}`;
  };
  const etapa = (feitas, total) => etapas.push(TEXTOS.a_ver_imagens_da_conversa[0].replace('{feitas}', feitas)
    .replace('{total}', total));
  await descreverAsDeFora(paraOModelo('S', CONVERSA, CABEM).deFora, descricoes, { descrever, etapa });
  assert.deepEqual(pedidas, [FOTOS[1], FOTOS[0]]);
  assert.deepEqual(etapas, ['A ver as imagens da conversa: 1 de 2…', 'A ver as imagens da conversa: 2 de 2…']);
  // O 2.º envio não volta a pedir.
  await descreverAsDeFora(paraOModelo('S', CONVERSA, { ...CABEM, descricoes }).deFora, descricoes,
    { descrever, etapa });
  assert.equal(pedidas.length, 2);
  assert.equal(etapas.length, 2);
  assert.equal(paraOModelo('S', CONVERSA, { ...CABEM, descricoes }).mensagens[0].content, 'S');
});

test('uma descrição que falha não trava a resposta; o saldo que acaba para as descrições; o «Parar» para tudo',
  async () => {
    const descricoes = new Map();
    const deFora = paraOModelo('S', CONVERSA, CABEM).deFora;
    await descreverAsDeFora(deFora, descricoes, { descrever: async (url) => {
      if (url === FOTOS[1]) throw new Error('a caixa-forte falhou');
      return 'Telhado.';
    } });
    assert.deepEqual([...descricoes.values()], ['Telhado.']);
    const { mensagens } = paraOModelo('S', CONVERSA, { ...CABEM, descricoes });
    assert.ok(textoDe(mensagens[1]).endsWith(notaDasImagensDeFora(1)), 'A que falhou fica com a nota de hoje.');

    const semSaldo = new Map();
    const pedidas = [];
    await descreverAsDeFora(deFora, semSaldo, { descrever: async (url) => {
      pedidas.push(url);
      throw Object.assign(new Error('sem saldo'), { status: 402 });
    } });
    assert.equal(pedidas.length, 1, 'Sem saldo, não pede as outras.');

    const paragem = new AbortController();
    await assert.rejects(descreverAsDeFora(deFora, new Map(), { sinal: paragem.signal, descrever: async () => {
      paragem.abort();
      throw new Error('parado');
    } }), /parado/);
  });

test('a chave guarda a descrição sem guardar a imagem; o pedido e a etapa são os do chat, em pt e em en', () => {
  assert.equal(chaveDaImagem(FOTOS[0]), chaveDaImagem(`${FOTOS[0]}`));
  assert.notEqual(chaveDaImagem(FOTOS[0]), chaveDaImagem(FOTOS[1]));
  assert.ok(chaveDaImagem(imagem(5_000_000)).length < 40);
  assert.match(PROMPT_DESCREVER, /^Descreve esta imagem para quem não a pode ver/);
  assert.deepEqual(TEXTOS.a_ver_imagens_da_conversa, ['A ver as imagens da conversa: {feitas} de {total}…',
    "Looking at the conversation's images: {feitas} of {total}…"]);
  // A ligação no ecrã: descreve as de fora antes de pedir a resposta e volta a montar o pedido com as descrições.
  const ecra = readFileSync(new URL('../privada.js', import.meta.url), 'utf8');
  const inicio = ecra.indexOf('async function enviar(');
  const enviar = ecra.slice(inicio, ecra.indexOf('\n}\n', inicio));
  assert.match(enviar, /descricoes: conversa\.descricoes/);
  assert.match(enviar, /await descreverImagens\(conversa, pedido\.deFora, caixa, sinal\);\n\s+pedido = comoVai\(\);/);
});

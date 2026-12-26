// A língua de quem escreve, dita ao modelo pelo nome (lingua.js, 24/12/2026).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { comALinhaDaLingua, linguaDaConversa, linguaOuOutra, linhaDaLingua } from '../lingua.js';

const PASTA = fileURLToPath(new URL('../', import.meta.url));
// Os mesmos exemplos conferem-se com o código do chat num teste do servidor (fs_chat_autonomo, test_privada.py).
const EXEMPLOS = JSON.parse(fs.readFileSync(new URL('./dados/lingua.json', import.meta.url), 'utf8'));
const FRASES = JSON.parse(fs.readFileSync(`${PASTA}pesquisa.json`, 'utf8')).lingua.frases;

const PORTUGUES = 'uma proposta como a da Silva & Filhos, para a Costa Lda.: 3 200 € + IVA, entrega em 15 dias';
const INGLES = 'a proposal like the Silva & Filhos one, for Costa Lda.: €3,200 + VAT, delivery in 15 days';

test('o ecrã reconhece a língua de um texto como o chat', () => {
  assert.ok(EXEMPLOS.textos.length > 50);
  for (const [texto, lingua] of EXEMPLOS.textos) assert.equal(linguaOuOutra(texto), lingua, texto);
  for (const vazio of ['', null, undefined]) assert.equal(linguaOuOutra(vazio), null);
});

test('a língua da conversa só se diz quando é certa, como no chat', () => {
  assert.ok(EXEMPLOS.conversas.length > 50);
  for (const [textos, ecra, lingua] of EXEMPLOS.conversas) {
    assert.equal(linguaDaConversa(textos, ecra), lingua, `ecrã ${ecra}: ${JSON.stringify(textos)}`);
  }
});

test('sem nada que mostre a língua, o ecrã em inglês não diz nenhuma', () => {
  // O chat diz a da app, porque vê as outras conversas da pessoa. Aqui, muita gente que escreve em português tem o
  // telemóvel em inglês, e «Prepare um contrato simples» não tem nenhuma palavra das listas.
  for (const texto of ['ok', '2026/042', '', 'Prepare um contrato simples', 'Die Hard tickets']) {
    assert.equal(linguaDaConversa([texto], 'en'), null, texto);
    assert.equal(linguaDaConversa([texto], 'pt'), 'pt', texto);
  }
});

test('a frase vai logo antes da mensagem atual, e nunca no sistema', () => {
  const pedido = [{ role: 'system', content: 's' }, { role: 'user', content: 'a' }, { role: 'assistant', content: 'b' },
    { role: 'user', content: INGLES }];
  const mensagens = [{ papel: 'eu', texto: 'a' }, { papel: 'recato', texto: 'b' }, { papel: 'eu', texto: INGLES }];
  const linha = linhaDaLingua(mensagens, 'en');
  assert.equal(linha, FRASES.en);
  assert.deepEqual(comALinhaDaLingua(pedido, linha),
    [...pedido.slice(0, 3), { role: 'system', content: FRASES.en }, pedido[3]]);
  assert.equal(pedido.length, 4, 'O pedido de quem chama não muda.');
  assert.equal(comALinhaDaLingua(pedido, ''), pedido);
  assert.equal(linhaDaLingua([{ papel: 'eu', texto: PORTUGUES }], 'pt'), FRASES.pt);
  assert.equal(linhaDaLingua([{ papel: 'eu', imagens: ['data:,'] }], 'pt'), FRASES.pt, 'Só uma fotografia: a do ecrã.');
  assert.equal(linhaDaLingua([{ papel: 'eu', texto: PORTUGUES }], 'en'), '');
});

test('o ecrã manda a frase em cada pergunta, e conta-a no que cabe no pedido', () => {
  const ecra = fs.readFileSync(`${PASTA}privada.js`, 'utf8');
  assert.ok(ecra.includes('const linha = linhaDaLingua(conversa.mensagens, LINGUA);'));
  assert.ok(ecra.includes("content: sistema + linha }]"));
  assert.ok(ecra.includes('return { mensagens: comALinhaDaLingua(mensagens, linha), bytesImagens, acoes };'));
});

// D7 «Sem limites» (05/12/2026), lote 14: o texto dos anexos vai no histórico da conversa privada como no chat
// (_fs_historico): inteiro em todas as mensagens enquanto couber no pedido (era só nas 3 mais recentes, e até
// 250 000 carateres); a que já não cabe vai com a nota do chat, e o texto dela procura-se com procurar_nos_anexos.
// Testes de privada/anexos.js, sem o Python do ecrã. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  comOsAnexos, HISTORICO, MAX_TOKENS_DAS_FICHAS, notaSemOTexto, orcamentoDoHistorico, textoParaProcurar,
  tokensDoHistorico,
} from '../anexos.js';

const comAnexos = (texto, contexto, anexos) => ({ papel: 'eu', texto, anexos, contextoDosAnexos: contexto });
const custo = (texto, papel = 'user') => tokensDoHistorico([{ role: papel, content: texto }]);
const pedidoDe = (historico) => historico.map((m) => ({ role: m.papel === 'eu' ? 'user' : 'assistant',
  content: m.texto }));
const orcamentoReal = orcamentoDoHistorico([[{ role: 'system', content: 'Instruções.' }], []]);

test('o texto dos anexos vai inteiro em todas as mensagens que cabem, também acima de 250 000 carateres', () => {
  const grande = `\n\nANEXOS DO UTILIZADOR:\n${'Linha do caderno de encargos.\n'.repeat(10_000)}`;
  assert.ok(grande.length > 250_000);
  const mensagens = [
    comAnexos('Lê o caderno.', grande, [{ id: 1, nome: 'caderno.pdf' }]),
    { papel: 'recato', texto: 'Li.' },
    ...[2, 3, 4, 5].map((n) => comAnexos(`Pergunta ${n}`, `\n\nANEXOS ${n}`, [{ id: n, nome: `${n}.pdf` }])),
  ];
  const historico = comOsAnexos(mensagens, { orcamento: orcamentoReal });
  assert.equal(historico[0].texto, `Lê o caderno.${grande}`, 'Era a nota «conteúdo omitido por brevidade».');
  assert.deepEqual(historico.slice(2).map((m) => m.texto), [2, 3, 4, 5].map((n) => `Pergunta ${n}\n\nANEXOS ${n}`),
    'As 4 mensagens com anexos levam o texto (eram só as 3 mais recentes).');
  assert.ok(historico.every((m) => !m.semOTextoDosAnexos));
  assert.equal(textoParaProcurar(mensagens, pedidoDe(historico)), '', 'Vai tudo no pedido: nada para procurar.');
});

test('a mensagem cujo texto já não cabe vai com a nota do chat (nomes e ids pela ordem de envio) e o texto fica para '
  + 'o procurar_nos_anexos; uma mais antiga que ainda cabe vai inteira', () => {
  const contexto = (letra) => `\n\nANEXOS ${letra.repeat(10_000)}`;
  const m0 = comAnexos('Pergunta 0', '\n\nANEXOS pequenos', [{ id: 1, nome: 'pequeno.txt' }]);
  const m1 = comAnexos('Pergunta 1', contexto('a'), [{ id: 7, nome: 'b.pdf' }, { id: 6, nome: 'a.pdf' }]);
  const resposta = { papel: 'recato', texto: 'Resposta.' };
  const m2 = comAnexos('Pergunta 2', contexto('b'), [{ id: 8, nome: 'c.pdf' }]);
  const m3 = comAnexos('Pergunta 3', contexto('c'), [{ id: 9, nome: 'd.pdf' }]);
  const nota = '\n\n[Esta mensagem tinha anexos (a.pdf → id 6, b.pdf → id 7); o texto deles não cabe neste pedido: '
    + 'procura nele com procurar_nos_anexos.]';
  assert.equal(notaSemOTexto(m1.anexos), nota);
  const orcamento = custo(m3.texto + m3.contextoDosAnexos) + custo(m2.texto + m2.contextoDosAnexos)
    + custo(resposta.texto, 'assistant') + custo(m1.texto + nota) + custo(m0.texto + m0.contextoDosAnexos) + 5;
  const mensagens = [m0, m1, resposta, m2, m3];
  const historico = comOsAnexos(mensagens, { orcamento });
  assert.deepEqual(historico.map((m) => m.texto), [`Pergunta 0${m0.contextoDosAnexos}`, `Pergunta 1${nota}`,
    'Resposta.', `Pergunta 2${m2.contextoDosAnexos}`, `Pergunta 3${m3.contextoDosAnexos}`]);
  assert.deepEqual(historico.map((m) => !!m.semOTextoDosAnexos), [false, true, false, false, false]);
  assert.equal(mensagens[1].texto, 'Pergunta 1', 'As mensagens da conversa não mudam.');
  assert.equal(textoParaProcurar(mensagens, pedidoDe(historico)), m1.contextoDosAnexos);
  // Uma resposta que continua de um pedido guardado (com imagens: o conteúdo em blocos) vê o mesmo.
  const guardado = pedidoDe(historico).map((m) => ({ ...m, content: [{ type: 'text', text: m.content }] }));
  assert.equal(textoParaProcurar(mensagens, guardado), m1.contextoDosAnexos);
});

test('a mensagem atual que já não cabe com o texto vai com a nota e fica marcada (sem fichas, o ecrã dá o erro)', () => {
  const atual = comAnexos('Resume.', `\n\nANEXOS ${'x'.repeat(1000)}`, [{ id: 3, nome: 'longo.docx' }]);
  const [historico] = comOsAnexos([atual], { orcamento: custo(atual.texto + notaSemOTexto(atual.anexos)) });
  assert.equal(historico.texto, `Resume.${notaSemOTexto(atual.anexos)}`);
  assert.equal(historico.semOTextoDosAnexos, true);
  // A ficha vai sempre, caiba ou não: é o que resume o anexo.
  const [comFicha] = comOsAnexos([{ ...atual, fichasDosAnexos: 'FICHA — longo.docx' }], { orcamento: 0 });
  assert.equal(comFicha.texto, 'Resume.\n\nFICHA — longo.docx');
  assert.ok(!comFicha.semOTextoDosAnexos);
});

test('o orçamento é o do chat: o contexto dos modelos da caixa-forte menos a saída, a folga e o resto do pedido', () => {
  assert.deepEqual(HISTORICO, { CONTEXTO: 1_048_576, FOLGA_DA_ENTRADA: 8192, CARATERES_POR_TOKEN_NO_PIOR: 1.72,
    TOKENS_POR_IMAGEM: 2048, IMAGENS_BYTES_POR_PEDIDO: 20 * 1024 * 1024 });
  assert.equal(MAX_TOKENS_DAS_FICHAS, 128_000);
  const resto = [[{ role: 'system', content: 'S'.repeat(1720) }], [{ type: 'function' }]];
  assert.equal(orcamentoDoHistorico(resto),
    1_048_576 - 128_000 - 8192 - Math.ceil(JSON.stringify(resto).length / 1.72));
  // Cada imagem conta por inteiro, como no chat.
  assert.equal(tokensDoHistorico([], 2) - tokensDoHistorico([]), 4096);
  // As imagens de uma mensagem contam no que ela gasta: com elas, o texto dos anexos já não cabe.
  const comImagens = { ...comAnexos('Vê.', '\n\nANEXOS curtos', [{ id: 1, nome: 'a.txt' }]), imagens: ['i1', 'i2'] };
  const semAsImagens = custo(comImagens.texto + comImagens.contextoDosAnexos);
  assert.ok(!comOsAnexos([{ ...comImagens, imagens: [] }], { orcamento: semAsImagens })[0].semOTextoDosAnexos);
  assert.ok(comOsAnexos([comImagens], { orcamento: semAsImagens })[0].semOTextoDosAnexos);
});

// D7 «Sem limites» (05/12/2026), lote 14: as imagens da conversa privada vão ao modelo como no chat desde 04/12/2026
// (_imagens_do_pedido): todas as da conversa que cabem no tamanho do chat (20 MB em base64), as da mensagem atual
// primeiro e depois as mais recentes; eram as das 3 últimas mensagens da pessoa, no máximo 8 e 3 MB. As que não cabem
// ficam de fora com uma nota, e o modelo sabe quantas não vê. Testes de privada/imagens.js. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HISTORICO } from '../anexos.js';
import { avisoDasImagensDeFora, notaDasImagensDeFora, paraOModelo } from '../imagens.js';

const DO_CHAT = { bytesPorPedido: HISTORICO.IMAGENS_BYTES_POR_PEDIDO };
/** Uma imagem a fingir com *n* bytes em base64. */
const imagem = (n, marca = 'A') => `data:image/jpeg;base64,${marca.repeat(n - 23)}`;
const eu = (texto, imagens) => ({ papel: 'eu', texto, ...(imagens ? { imagens } : {}) });
const recato = (texto) => ({ papel: 'recato', texto });
const imagensDe = (mensagem) => (Array.isArray(mensagem.content)
  ? mensagem.content.filter((b) => b.type === 'image_url').map((b) => b.image_url.url) : []);
const textoDe = (mensagem) => (Array.isArray(mensagem.content)
  ? mensagem.content.filter((b) => b.type === 'text').map((b) => b.text).join('') : mensagem.content);

test('o tamanho é o do chat: 20 MB de imagens em base64 por pedido', () => {
  assert.equal(HISTORICO.IMAGENS_BYTES_POR_PEDIDO, 20 * 1024 * 1024);
});

test('vão as imagens da conversa toda: mais de 8, de mensagens de há mais de 3 perguntas e mais de 3 MB', () => {
  const primeiras = Array.from({ length: 6 }, (_, i) => imagem(100, String.fromCharCode(66 + i)));
  const segundas = Array.from({ length: 5 }, (_, i) => imagem(100, String.fromCharCode(80 + i)));
  const grandes = ['X', 'Y', 'Z'].map((marca) => imagem(1.4 * 1024 * 1024, marca));
  const conversa = [eu('Fotos da obra.', primeiras), recato('Vi.'), eu('Mais estas.', segundas), recato('Vi.'),
    eu('E as faturas.', grandes), recato('Vi.'), eu('Obrigado.'), recato('De nada.'), eu('E agora?')];
  const { mensagens, bytesImagens } = paraOModelo('S', conversa, DO_CHAT);
  assert.deepEqual(imagensDe(mensagens[1]), primeiras, 'Eram no máximo 8, só das 3 últimas mensagens da pessoa.');
  assert.deepEqual(imagensDe(mensagens[3]), segundas);
  assert.deepEqual(imagensDe(mensagens[5]), grandes, 'Eram no máximo 3 MB.');
  assert.equal(bytesImagens, 11 * 100 + 3 * Math.floor(1.4 * 1024 * 1024));
  assert.equal(mensagens[0].content, 'S', 'Sem imagens de fora, sem aviso.');
  assert.ok(mensagens.every((m) => !textoDe(m).includes('não vão neste pedido')));
});

test('as da mensagem atual vão primeiro, pela ordem; das anteriores, as mais recentes; o modelo sabe quantas não vê',
  () => {
    const [a, b, c] = [imagem(300, 'A'), imagem(300, 'B'), imagem(100, 'C')];
    const [d, e] = [imagem(40, 'D'), imagem(40, 'E')];
    const conversa = [eu('Antigas.', [d, e]), recato('Vi.'), eu('Novas.', [a, b, c])];
    const { mensagens, bytesImagens } = paraOModelo('S', conversa, { bytesPorPedido: 650 });
    assert.deepEqual(imagensDe(mensagens[3]), [a, b], 'Da atual, até à primeira que não cabe.');
    assert.deepEqual(imagensDe(mensagens[1]), [e], 'Das anteriores, com o que sobra, a última que se enviou.');
    assert.equal(bytesImagens, 640);
    assert.equal(textoDe(mensagens[3]), `Novas.${notaDasImagensDeFora(1)}`);
    assert.equal(textoDe(mensagens[1]), `Antigas.${notaDasImagensDeFora(1)}`);
    assert.equal(mensagens[0].content, `S${avisoDasImagensDeFora(2)}`);
    assert.match(mensagens[0].content, /IMAGENS DA CONVERSA QUE NÃO VÊS NESTE PEDIDO \(não couberam todas\): 2;/);
    // Uma mensagem só com imagens, todas de fora, leva só a nota.
    const soImagens = paraOModelo('S', [eu('', [imagem(500)]), recato('Vi.'), eu('E esta?', [imagem(500, 'B')])],
      { bytesPorPedido: 600 });
    assert.equal(soImagens.mensagens[1].content, notaDasImagensDeFora(1));
  });

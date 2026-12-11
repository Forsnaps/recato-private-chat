// Testes da frase «A preparar …» dos ficheiros da conversa privada (privada/ficheiros.js).
// Corre com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aPreparar } from '../ficheiros.js';

test('a frase do ficheiro que se prepara, na língua da conversa', () => {
  assert.equal(aPreparar('orçamento.xlsx', 'pt'), 'A preparar orçamento.xlsx…');
  assert.equal(aPreparar('budget.xlsx', 'en'), 'Preparing budget.xlsx…');
  // Sem língua conhecida, o português (como noutros avisos da app).
  assert.equal(aPreparar('obra.docx', 'fr'), 'A preparar obra.docx…');
});

test('um nome com os padrões do replace ($&, $`, $\') sai tal e qual, sem trocar a frase', () => {
  // 08/12/2026: o nome entrava como texto de substituição e estes nomes saíam trocados — com «$&», a frase ficava
  // «A preparar %(nome)s…» (o marcador à vista), e com «$`» e «$'» levava para lá pedaços da própria frase.
  for (const nome of ['$&.txt', 'a$`b.txt', "custo $' de obra.xlsx", '$& $&.pdf']) {
    assert.equal(aPreparar(nome, 'pt'), `A preparar ${nome}…`);
    assert.equal(aPreparar(nome, 'en'), `Preparing ${nome}…`);
  }
});

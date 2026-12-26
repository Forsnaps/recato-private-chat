// Testes da frase «A preparar …» e da regra dos ficheiros da conversa privada (privada/ficheiros.js).
// Corre com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aPreparar, REGRAS_DOS_FICHEIROS } from '../ficheiros.js';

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

test('a regra dos ficheiros é a do chat, sem o que só há na janela dele (24/12/2026)', () => {
  // Aqui não há pré-visualização nem «Editar»: tocar num ficheiro descarrega-o. O assistente mandava as pessoas ao botão
  // «Descarregar Word (.docx)», que este ecrã não tem.
  assert.doesNotMatch(REGRAS_DOS_FICHEIROS, /visualiza|Descarregar Word|Download Word|«Editar»|«Edit»/i);
  assert.match(REGRAS_DOS_FICHEIROS, /\n- Ao tocar num ficheiro que entregaste, o utilizador descarrega-o logo, no\n {2}formato em que o fizeste\.\n- /);
  // O resto da regra ficou, do princípio ao fim.
  for (const ponto of ['aparecem POR BAIXO do', 'NUNCA faças contas', 'faz-se em partes', '"track_changes": true']) {
    assert.ok(REGRAS_DOS_FICHEIROS.includes(ponto), ponto);
  }
  assert.ok(REGRAS_DOS_FICHEIROS.endsWith('\n'));
});

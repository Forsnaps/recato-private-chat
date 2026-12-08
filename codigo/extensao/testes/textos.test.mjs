// Testes dos textos da extensão (extensao/textos.js). Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { textos } from '../textos.js';

test('o popup manda abrir pelo menu «Privacidade» da caixa de escrita, que desde 21/11/2026 substitui o botão «Privada»', () => {
  assert.match(textos('pt-PT').popup_explica, /menu «Privacidade», na caixa de escrita, e depois «Abrir ecrã privado»/);
  assert.match(textos('en-GB').popup_explica, /the «Privacy» menu in the message box, then «Open private screen»/);
  for (const lingua of ['pt-PT', 'en-GB']) {
    for (const [chave, valor] of Object.entries(textos(lingua))) {
      if (typeof valor === 'string') assert.doesNotMatch(valor, /«Privada»|«Private»/, `${lingua}: ${chave}`);
    }
  }
});

test('«Como confirmar» abre a página na língua do browser', () => {
  for (const lingua of ['pt-PT', 'pt-BR', 'pt']) {
    assert.equal(textos(lingua).ligacao_confirmar, 'https://privada.recato.ai/confirmar.html', lingua);
  }
  for (const lingua of ['en-US', 'en-GB', 'fr-FR', '']) {
    assert.equal(textos(lingua).ligacao_confirmar, 'https://privada.recato.ai/confirm.html', lingua);
  }
});

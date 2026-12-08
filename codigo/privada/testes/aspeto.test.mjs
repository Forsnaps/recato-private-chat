// Testes do aspeto da janela do Recato num site (privada/aspeto.js, 29/11/2026): a cor da empresa, a cor do que fica
// por cima dela, os sites autorizados e o texto de quando o saldo a para. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chaveDoSemSaldo, COR_POR_OMISSAO, corPorCima, corValida, siteAutorizado } from '../aspeto.js';
import { TEXTOS, TEXTOS_DA_JANELA } from '../textos.js';

test('sem saldo, a janela diz porquê: o limite do mês de quem paga a chave, ou a conta sem saldo (03/12/2026)', () => {
  // O motivo vem do aspeto (fs_chat_autonomo, controllers/janela.py): 'limite' ou 'saldo'. Sem ele (o aspeto não
  // respondeu, ou fora da janela), a conta sem saldo.
  assert.equal(chaveDoSemSaldo('limite'), 'limite_do_mes');
  assert.equal(chaveDoSemSaldo('limite', { aMeio: true }), 'limite_do_mes_a_meio');
  for (const motivo of ['saldo', undefined, null, 'outro', 12]) {
    assert.equal(chaveDoSemSaldo(motivo), 'sem_saldo', String(motivo));
    assert.equal(chaveDoSemSaldo(motivo, { aMeio: true }), 'sem_saldo_a_meio', String(motivo));
  }
  const naJanela = (chave) => (TEXTOS_DA_JANELA[chave] || TEXTOS[chave])[0];
  assert.match(naJanela(chaveDoSemSaldo('saldo')), /a conta não tem saldo\.$/);
  assert.match(naJanela(chaveDoSemSaldo('limite', { aMeio: true })), /chegou ao limite de gasto deste mês\.$/);
});

test('a cor da empresa: #RRGGBB, senão a do Recato', () => {
  assert.equal(corValida('#7A3B17'), '#7A3B17');
  assert.equal(corValida('#0a7e5c'), '#0a7e5c');
  for (const ma of ['7A3B17', '#7A3B1', '#7A3B17FF', 'red', 'url(x)', '', null, undefined, 12]) {
    assert.equal(corValida(ma), COR_POR_OMISSAO, String(ma));
  }
});

test('o texto por cima da cor da empresa: o que contrasta mais (amarelo → escuro; azul-marinho → claro)', () => {
  assert.equal(corPorCima('#F2C94C'), '#0c0c0c', 'amarelo');
  assert.equal(corPorCima('#ffffff'), '#0c0c0c', 'branco');
  assert.equal(corPorCima('#12355B'), '#ffffff', 'azul-marinho');
  assert.equal(corPorCima('#7A3B17'), '#ffffff', 'castanho da Oficina Exemplo');
  assert.equal(corPorCima('#161616'), '#ffffff', 'a cor do Recato');
  assert.equal(corPorCima('verde'), '#ffffff', 'uma cor estragada conta como a do Recato');
});

test('a janela só abre nos sites da chave, e nunca fora de um site', () => {
  const sites = ['https://acme.pt', 'https://www.acme.pt'];
  assert.ok(siteAutorizado(sites, 'https://acme.pt'));
  assert.ok(siteAutorizado(sites, 'https://www.acme.pt'));
  for (const fora of ['https://loja.acme.pt', 'http://acme.pt', 'https://acme.pt.mau.pt', 'null', '', null]) {
    assert.equal(siteAutorizado(sites, fora), false, String(fora));
  }
  assert.equal(siteAutorizado(null, 'https://acme.pt'), false);
  assert.equal(siteAutorizado([], 'https://acme.pt'), false);
});

test('um endereço com asterisco autoriza os subdomínios todos, e só esses (apps com um endereço por cliente)', () => {
  // 29/11/2026: a Forsnaps tem cada cliente em <cliente>.forsnaps.com; a chave diz https://*.forsnaps.com.
  const sites = ['https://*.forsnaps.com', 'https://*.app.acme.pt:8443'];
  for (const dentro of ['https://cliente.forsnaps.com', 'https://a.b.forsnaps.com', 'https://x.app.acme.pt:8443']) {
    assert.ok(siteAutorizado(sites, dentro), dentro);
  }
  for (const fora of ['https://forsnaps.com', 'https://maforsnaps.com', 'http://cliente.forsnaps.com',
    'https://cliente.forsnaps.com:8443', 'https://cliente.forsnaps.com.mau.pt', 'https://x.app.acme.pt',
    'https://cliente.forsnaps.com/caminho', 'null', '']) {
    assert.equal(siteAutorizado(sites, fora), false, fora);
  }
  assert.equal(siteAutorizado(['https://*.pt', 'https://*'], 'https://acme.pt'), false, 'o asterisco precisa de um domínio');
});

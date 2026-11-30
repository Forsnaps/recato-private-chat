// Testes do aspeto da janela do Recato num site (privada/aspeto.js, 29/11/2026): a cor da empresa, a cor do que fica
// por cima dela e os sites autorizados. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COR_POR_OMISSAO, corPorCima, corValida, siteAutorizado } from '../aspeto.js';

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

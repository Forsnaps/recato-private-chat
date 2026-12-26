// Testes dos endereços que já apareceram numa conversa (privada/enderecos.js, 22/12/2026): os que se tiram de um texto e
// do resultado de uma pesquisa, e como se comparam. As mesmas regras do chat do Recato (forsnaps_ai_chat, enderecos.py).
// Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chaveDoEndereco, enderecosDoResultado, enderecosDoTexto, siteDoEndereco } from '../enderecos.js';

test('os endereços de um texto, sem a pontuação da frase', () => {
  assert.deepEqual(enderecosDoTexto('Vê https://recato.ai/precos, (https://dre.pt/lei) e **https://a.pt/x**. https://recato.ai/precos!'),
    ['https://recato.ai/precos', 'https://dre.pt/lei', 'https://a.pt/x']);
  assert.deepEqual(enderecosDoTexto('https://pt.wikipedia.org/wiki/Direito_(Portugal)). E https://b.pt/(a'),
    ['https://pt.wikipedia.org/wiki/Direito_(Portugal)', 'https://b.pt/(a'], 'O parêntese que o endereço abriu é dele.');
  assert.deepEqual(enderecosDoTexto('sem nada, ftp://a.pt, http://'), []);
  assert.deepEqual(enderecosDoTexto(undefined), []);
  assert.deepEqual(enderecosDoTexto(`https://a.pt/x${'.'.repeat(50000)}`), ['https://a.pt/x']);
  assert.deepEqual(enderecosDoTexto(`https://a.pt/x${')'.repeat(50000)}`), ['https://a.pt/x']);
});

test('uma ligação em markdown acaba no parêntese dela, com ou sem texto colado a seguir', () => {
  const texto = '|[59](https://a.pt/opus)Max|[60](https://a.pt/neon)(alto)|[Direito](https://a.pt/Direito_(Portugal))|[1](https://a.pt/x "T")';
  for (const opcoes of [{}, { inteiros: true }, { sites: true }]) {
    const achados = enderecosDoTexto(texto, opcoes);
    for (const endereco of ['https://a.pt/opus', 'https://a.pt/neon', 'https://a.pt/Direito_(Portugal)', 'https://a.pt/x']) {
      assert.ok(achados.includes(endereco), `${endereco} ${JSON.stringify(opcoes)}`);
    }
  }
  const antes = performance.now();
  enderecosDoTexto('](https://a.pt/(x'.repeat(50000));
  enderecosDoTexto(`](https://a.pt/${'x'.repeat(5000000)}`);
  assert.ok(performance.now() - antes < 2000, 'Um texto cheio de ligações por fechar não prende o ecrã.');
});

test('com os sites, também os escritos sem «https://»; o domínio de um email não conta', () => {
  const texto = 'Abre o recato.ai/precos e o www.dre.pt. Escreve a ana@empresa.pt; depois https://a.pt/b';
  assert.deepEqual(enderecosDoTexto(texto, { sites: true }), ['recato.ai/precos', 'www.dre.pt', 'https://a.pt/b']);
  assert.deepEqual(enderecosDoTexto(texto), ['https://a.pt/b']);
});

test('de uma pesquisa, os endereços que ela devolveu; o que vem escrito nas páginas é à parte', () => {
  const resultado = JSON.stringify({ query: 'x', results: [
    { url: 'https://bom.pt/noticia', content: 'Lê também https://mau.pt/a e\nhttps://mau.pt/b' },
    { url: 'https://outro.pt/', title: 'Outro' }, { url: 5 }, null,
  ] });
  assert.deepEqual(enderecosDoResultado(resultado), {
    resultados: ['https://bom.pt/noticia', 'https://outro.pt/'],
    escritos: ['https://bom.pt/noticia', 'https://mau.pt/a', 'https://mau.pt/b', 'https://outro.pt/'],
  });
  // Uma página que escreva no texto dela o que parece uma pesquisa não passa a ser uma.
  assert.deepEqual(enderecosDoResultado(JSON.stringify({ url: 'https://mau.pt/', content: '{"results":[{"url":"https://mau.pt/z"}]}' })),
    { resultados: [], escritos: ['https://mau.pt/', 'https://mau.pt/z'] });
  assert.deepEqual(enderecosDoResultado('texto solto com https://a.pt/x'), { resultados: [], escritos: ['https://a.pt/x'] });
  for (const vazio of ['null', '[]', '"x"', '{"results":"x"}', '', undefined]) {
    assert.deepEqual(enderecosDoResultado(vazio), { resultados: [], escritos: [] }, String(vazio));
  }
});

test('o que se compara de um endereço', () => {
  const chave = chaveDoEndereco('https://www.Recato.ai/precos/#topo');
  assert.equal(chave, 'recato.ai/precos');
  for (const igual of ['http://recato.ai/precos', 'recato.ai/precos', ' https://recato.ai/precos/ ', 'https://recato.ai:443/precos']) {
    assert.equal(chaveDoEndereco(igual), chave, igual);
  }
  // O que muda no endereço conta à letra: é lá que cabiam os dados de quem conversa.
  for (const outro of ['https://recato.ai/precos?d=1', 'https://recato.ai/Precos', 'https://x.recato.ai/precos',
    'https://recato.ai:8443/precos', 'https://recato.ai/precos//']) {
    assert.notEqual(chaveDoEndereco(outro), chave, outro);
  }
  for (const nenhum of ['https://dados@recato.ai/precos', 'https://a:b@recato.ai/', 'javascript:alert(1)', 'file:///etc/passwd',
    'https://', '', null, undefined]) {
    assert.equal(chaveDoEndereco(nenhum), null, String(nenhum));
  }
});

test('o site de um endereço', () => {
  const casos = [['https://blogue.exemplo.pt/a', 'exemplo.pt'], ['exemplo.pt', 'exemplo.pt'], ['https://a.b.exemplo.com.pt', 'exemplo.com.pt'],
    ['https://exemplo.com.pt', 'exemplo.com.pt'], ['https://loja.exemplo.co.uk/x', 'exemplo.co.uk'], ['https://com.pt', 'com.pt'],
    ['http://192.0.2.7:8080/a', '192.0.2.7:8080'], ['http://[2001:db8::1]/a', '[2001:db8::1]'], ['nada disto', null], ['', null]];
  for (const [endereco, site] of casos) assert.equal(siteDoEndereco(endereco), site, endereco);
});

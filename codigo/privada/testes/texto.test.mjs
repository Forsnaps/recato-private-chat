// Testes do texto das respostas na conversa privada (privada/texto.js).
// Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatar } from '../texto.js';

const TABELA = [
  'Na prática:',
  '',
  '| Tipo de betão | Resistência **típica** |',
  '|---|:--:|',
  '| Betão corrente | 25–30 MPa |',
  '| Betão estrutural | 30–37 MPa |',
  '',
  'Mesmo assim, confirma no caderno de encargos.',
].join('\n');

test('as tabelas do modelo passam a tabela, com cabeçalho e linhas', () => {
  assert.equal(formatar(TABELA),
    'Na prática:\n'
    + '<div class="tabela"><table><thead><tr><th>Tipo de betão</th><th>Resistência <strong>típica</strong></th></tr></thead>'
    + '<tbody><tr><td>Betão corrente</td><td>25–30 MPa</td></tr>'
    + '<tr><td>Betão estrutural</td><td>30–37 MPa</td></tr></tbody></table></div>'
    + '\nMesmo assim, confirma no caderno de encargos.');
});

test('nas células o HTML do modelo também fica escapado', () => {
  const html = formatar('| a | b |\n|---|---|\n| <script>alert(1)</script> | <img src=x onerror=alert(1)> |');
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('<td>&lt;script&gt;alert(1)&lt;/script&gt;</td>'));
});

test('sem a linha de separação não é tabela: fica o texto', () => {
  assert.equal(formatar('| isto | não é tabela |\nsó texto'), '| isto | não é tabela |\nsó texto');
  assert.equal(formatar('a | b'), 'a | b');
});

test('os títulos e o negrito ficam como estavam', () => {
  assert.equal(formatar('## Resumo\nO **prazo** é amanhã.\n<b>não</b>'),
    '<strong>Resumo</strong>\nO <strong>prazo</strong> é amanhã.\n&lt;b&gt;não&lt;/b&gt;');
});

test('o itálico do modelo fica itálico, sem os asteriscos (28/11/2026, visto no Recato Code)', () => {
  assert.equal(formatar('por isso *qualquer* -i ou -u arrasta os testes'),
    'por isso <em>qualquer</em> -i ou -u arrasta os testes');
  assert.equal(formatar('_isto_, e (*aquilo*).\n«*citação*»'),
    '<em>isto</em>, e (<em>aquilo</em>).\n«<em>citação</em>»');
  assert.equal(formatar('**Nota:** *isto* e ***aquilo***'),
    '<strong>Nota:</strong> <em>isto</em> e <strong><em>aquilo</em></strong>');
  assert.equal(formatar('**a *b* c** e **_d_**'), '<strong>a <em>b</em> c</strong> e <strong><em>d</em></strong>');
  assert.equal(formatar('## Um *exemplo*'), '<strong>Um <em>exemplo</em></strong>');
  assert.equal(formatar('| a |\n|---|\n| *b* |'),
    '<div class="tabela"><table><thead><tr><th>a</th></tr></thead><tbody><tr><td><em>b</em></td></tr></tbody></table></div>');
  assert.ok(formatar('[*Diário*](https://a.pt/_x_/y)').includes('href="https://a.pt/_x_/y"'), 'O endereço fica inteiro.');
  assert.ok(formatar('[*Diário*](https://a.pt/_x_/y)').includes('><em>Diário</em></a>'));
});

test('contas, padrões e nomes com * ou _ não passam a itálico', () => {
  for (const texto of ['Área = 5 * 4 * 2 m²', 'apaga os *.pyc e os *.log', 'o ficheiro __init__.py e nome_do_ficheiro',
    '* um ponto da lista', '***', 'a*b*c', '* *', '_ _']) {
    assert.equal(formatar(texto), texto);
  }
  assert.equal(formatar('x _a e _b_'), 'x _a e <em>b</em>', 'Fecha com a marca mais perto, como no Markdown.');
});

test('dentro do itálico o HTML do modelo também fica escapado', () => {
  assert.equal(formatar('*<img src=x onerror=alert(1)>*'), '<em>&lt;img src=x onerror=alert(1)&gt;</em>');
  assert.equal(formatar('_<script>alert(1)</script>_'), '<em>&lt;script&gt;alert(1)&lt;/script&gt;</em>');
});

test('as ligações http(s) das «Fontes:» passam a ligação, que abre fora do ecrã', () => {
  assert.equal(formatar('Fontes: [Diário da República](https://diariodarepublica.pt/dr/x?a=1&b=2), out. 2026'),
    'Fontes: <a href="https://diariodarepublica.pt/dr/x?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">'
    + 'Diário da República</a>, out. 2026');
  assert.ok(formatar('| fonte |\n|---|\n| [gov.pt](https://www.gov.pt) |').includes('<td><a href="https://www.gov.pt"'));
});

test('ligações que não são http(s), ou que tentam sair do atributo, ficam texto', () => {
  assert.equal(formatar('[clica](javascript:alert(1))'), '[clica](javascript:alert(1))');
  assert.equal(formatar('[x](https://a.pt/"onmouseover="alert(1))'), '[x](https://a.pt/"onmouseover="alert(1))');
  assert.ok(!formatar('[<img src=x>](https://a.pt)').includes('<img'));
});

test('o texto da ligação começa no primeiro «[» depois do último «]»', () => {
  const ligacao = (nome) => `<a href="https://a.pt" target="_blank" rel="noopener noreferrer">${nome}</a>`;
  assert.equal(formatar('[1] ver [a [b](https://a.pt) e [c]'), `[1] ver ${ligacao('a [b')} e [c]`);
  assert.equal(formatar('[](https://a.pt) a](https://a.pt)'), '[](https://a.pt) a](https://a.pt)');
});

test('as mudanças de linha do Windows e do Unicode contam como as outras', () => {
  assert.equal(formatar('# Título\r\n|a|\r\n|--|\r\n|b|'), '<strong>Título</strong><div class="tabela"><table><thead>'
    + '<tr><th>a</th></tr></thead><tbody><tr><td>b</td></tr></tbody></table></div>');
  assert.equal(formatar('# a\u2028b'), '<strong>a</strong>\nb');
});

test('um texto comprido escolhido de propósito não prende o ecrã (23/12/2026)', () => {
  for (const texto of ['['.repeat(100000), '[a]('.repeat(25000), '[a](https://a'.repeat(8000),
    `# ${' '.repeat(100000)}a\u2028b`, `|a|\n|--${' '.repeat(100000)}x`, '|'.repeat(100000), '**a '.repeat(25000)]) {
    const antes = performance.now();
    formatar(texto);
    assert.ok(performance.now() - antes < 2000, `${texto.slice(0, 12)}…: ${Math.round(performance.now() - antes)} ms`);
  }
});

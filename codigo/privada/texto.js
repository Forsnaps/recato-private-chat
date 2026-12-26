// O texto das respostas do Recato no ecrã da conversa privada (saiu do
// privada.js a 23/10/2026, para se testar). O modelo escreve em Markdown:
// mostra-se o negrito, o itálico (28/11/2026), os títulos, as tabelas e as
// ligações http(s) das «Fontes:» das pesquisas (25/10/2026), e o resto fica
// texto. Escapa-se tudo antes, por isso nenhum HTML do modelo entra. Nenhuma
// regra volta a ler o mesmo a partir de cada letra: uma linha comprida
// escolhida de propósito parava o ecrã (23/12/2026).

export function escapar(texto) {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const negrito = (texto) => texto.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

// O itálico: *assim*, _assim_ e, com negrito, ***assim*** (28/11/2026: no
// Recato Code via-se «*qualquer*», com os asteriscos). Como no Markdown, a
// marca só abre com um espaço, o princípio da linha ou uma pontuação de
// abertura antes, só fecha com um espaço, o fim da linha ou uma pontuação
// de fecho depois, e nunca com um espaço colado por dentro: «5 * 4 * 2»,
// «*.py e *.js», «nome_do_ficheiro» e «__init__» ficam como estão. O «>»
// antes e o «<» depois são os das nossas etiquetas (os do modelo chegam
// escapados), para valer num título ou dentro de um negrito. Sem
// «lookbehind», que o Safari só conhece desde o 16.4: isto também corre
// na app do iPhone.
const enfase = (marcas, sinal) => new RegExp(String.raw`(^|[\s>(\[{«"'“‘])${marcas}`
  + String.raw`([^\s${sinal}](?:[^${sinal}]*[^\s${sinal}])?)${marcas}(?=$|[\s<)\]}»"'”’.,;:!?…])`, 'g');
const NEGRITO_E_ITALICO = enfase(String.raw`\*\*\*`, '*');
const ITALICO = enfase(String.raw`\*`, '*');
const ITALICO_TRACO = enfase('_', '_');

// O *assim* antes do negrito, para o «**» nunca abrir nem fechar um itálico;
// o _assim_ depois, para valer também dentro de um negrito.
const enfases = (texto) => negrito(texto
  .replace(NEGRITO_E_ITALICO, '$1<strong><em>$2</em></strong>')
  .replace(ITALICO, '$1<em>$2</em>')).replace(ITALICO_TRACO, '$1<em>$2</em>');

// [nome](https://…): o endereço já vem escapado e nunca leva aspas nem
// espaços, por isso não sai do atributo; abre fora do ecrã. A regra consome
// também o que não é ligação (até ao «]», ao fim da linha ou do texto).
const LIGACAO = /([^\]\n]*)(?:\](?:\((https?:\/\/[^\s()"<>]+)\))?|\n|$)/g;
const emLinha = (texto) => enfases(texto).replace(LIGACAO, (tudo, antes, endereco) => {
  const abre = antes.indexOf('[');
  const nome = antes.slice(abre + 1);
  if (!endereco || abre < 0 || !nome) return tudo;
  return `${antes.slice(0, abre)}<a href="${endereco}" target="_blank" rel="noopener noreferrer">${nome}</a>`;
});

// Uma linha de tabela («| a | b |») e a linha que separa o cabeçalho
// («|---|:--:|»), como as escreve o modelo.
const LINHA_DA_TABELA = /^\s*\|.*\|\s*$/;
const SEPARADOR = /^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$/;

function celulas(linha) {
  return linha.trim().slice(1, -1).split('|').map((celula) => emLinha(celula.trim()));
}

function tabela(cabecalho, corpo) {
  const linha = (etiqueta, valores) => `<tr>${valores.map((v) => `<${etiqueta}>${v}</${etiqueta}>`).join('')}</tr>`;
  return `<div class="tabela"><table><thead>${linha('th', cabecalho)}</thead>`
    + `<tbody>${corpo.map((valores) => linha('td', valores)).join('')}</tbody></table></div>`;
}

// As outras mudanças de linha contam como a normal.
const MUDANCA_DE_LINHA = /\r\n?|[\n\u2028\u2029]/;

export function formatar(texto) {
  const linhas = escapar(texto).split(MUDANCA_DE_LINHA);
  let html = '';
  let anteriorETexto = false;
  for (let i = 0; i < linhas.length; i++) {
    if (LINHA_DA_TABELA.test(linhas[i]) && SEPARADOR.test(linhas[i + 1] || '')) {
      const cabecalho = celulas(linhas[i]);
      const corpo = [];
      for (i += 2; i < linhas.length && LINHA_DA_TABELA.test(linhas[i]); i++) {
        corpo.push(celulas(linhas[i]));
      }
      i--;
      // A tabela é um bloco: não leva a quebra de linha do texto à volta.
      html += tabela(cabecalho, corpo);
      anteriorETexto = false;
      continue;
    }
    html += (anteriorETexto ? '\n' : '') + emLinha(linhas[i].replace(/^#{1,6}\s+(.+)$/, '<strong>$1</strong>'));
    anteriorETexto = true;
  }
  return html;
}

// Os endereços que já apareceram numa conversa, para uma página só se abrir sem perguntar quando não foi o modelo a
// escrever o endereço (22/12/2026, segurança): num endereço feito por ele cabe o que está na conversa, e uma página ou
// um documento com instruções escondidas pode pedir-lho. É a regra do chat do Recato (forsnaps_ai_chat, enderecos.py e
// _endereco_autorizado). Serve a conversa privada (pesquisa.js) e o Recato Code (vscode-recato/src/midia.js).
// Só texto, sem ecrã: testa-se em privada/testes/enderecos.test.mjs.

const ENDERECO = /https?:\/\/[^\s<>"'`\\]+/gi;
/** Um endereço, ou o nome de um site escrito sem «https://» («recato.ai/precos»). O domínio de um email não conta. */
const ENDERECO_OU_SITE = new RegExp(`${ENDERECO.source}|(?<![\\w@.-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,24}`
  + '(?:/[^\\s<>"\'`\\\\]*)?', 'gi');
/** Uma ligação em markdown («[preços](https://…)»), com os parênteses que são do endereço («…/Direito_(Portugal)»). O fecho,
 *  ou o espaço antes do título dela, é à parte: sem ele também se apanha, e deita-se fora (milhares de «](http» por fechar
 *  prendiam o ecrã). */
const LIGACAO_DO_MARKDOWN = /\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)([)\s]?)/g;
const PONTUACAO_FINAL = '.,;:!?)]}»"\'>*_';
const QUEM_ABRE = { ')': '(', ']': '[', '}': '{' };
/** O segundo nível que não chega para dizer de quem é um site: «exemplo.com.pt» é um, «com.pt» não. */
const SEGUNDO_NIVEL = new Set(['ac', 'co', 'com', 'edu', 'gob', 'gouv', 'gov', 'ne', 'net', 'nom', 'or', 'org']);

/** O endereço sem a pontuação que o fecha numa frase; o parêntese que ele próprio abriu é dele («…/Direito_(Portugal)»). */
function semPontuacao(achado) {
  let limpo = achado.length;
  while (limpo > 0 && PONTUACAO_FINAL.includes(achado[limpo - 1])) limpo -= 1;
  // Uma frase não acaba com tanta pontuação: não se anda à procura de quem abriu cada parêntese.
  if (achado.length - limpo > 20) return achado.slice(0, limpo);
  let endereco = achado;
  while (endereco.length > limpo) {
    const fecha = endereco.at(-1);
    if (QUEM_ABRE[fecha] && endereco.split(QUEM_ABRE[fecha]).length >= endereco.split(fecha).length) break;
    endereco = endereco.slice(0, -1);
  }
  return endereco;
}

/** Os endereços escritos em *texto*, um de cada, sem a pontuação da frase; com *sites*, também os nomes de sites sem
 *  «https://»; com *inteiros*, com a pontuação: tanto pode ser da frase como do endereço («…/Apple_Inc.»), e o Recato
 *  lê-os das duas maneiras (enderecos.py). O de uma ligação em markdown acaba no parêntese dela, mesmo com texto colado a
 *  seguir, como nas tabelas («[59](https://…)Max»): assim vinha uma em cada oito das que os excertos das pesquisas trazem
 *  (25/12/2026). */
export function enderecosDoTexto(texto, { sites = false, inteiros = false } = {}) {
  const escrito = String(texto || '');
  const achados = (escrito.match(sites ? ENDERECO_OU_SITE : ENDERECO) || []).map((achado) => (inteiros ? achado : semPontuacao(achado)));
  for (const [, ligacao, fecho] of escrito.matchAll(LIGACAO_DO_MARKDOWN)) if (fecho) achados.push(ligacao);
  return [...new Set(achados.filter((endereco) => endereco.length > (sites ? 3 : 8)))];
}

/** O que *texto*, o resultado (em JSON) de uma pesquisa ou de uma página lida, deu a conhecer: {resultados, escritos} —
 *  os endereços que a pesquisa devolveu e todos os que vêm no texto dele (*opcoes*: as do enderecosDoTexto). Os primeiros são os do índice da pesquisa; os
 *  outros escreveu-os quem fez as páginas. */
export function enderecosDoResultado(texto, opcoes) {
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    return { resultados: [], escritos: enderecosDoTexto(texto, opcoes) };
  }
  const escritos = new Set();
  const ver = (valor) => {
    if (typeof valor === 'string') for (const endereco of enderecosDoTexto(valor, opcoes)) escritos.add(endereco);
    else if (valor && typeof valor === 'object') Object.values(valor).forEach(ver);
  };
  ver(dados);
  const resultados = (Array.isArray(dados?.results) ? dados.results : []).map((resultado) => resultado?.url);
  return { resultados: [...new Set(resultados.filter((url) => typeof url === 'string' && url))], escritos: [...escritos] };
}

const partes = (endereco) => {
  const limpo = String(endereco || '').trim();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(limpo) ? limpo : `http://${limpo}`);
    // Num endereço com utilizador («https://alguém@site/»), o que lá vai chega ao site: não é o mesmo.
    return /^https?:$/.test(url.protocol) && url.hostname && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
};

/** O que se compara de um endereço, à letra: o site sem «www.», o caminho sem a «/» do fim e a pergunta. Fica de fora o
 *  «#…», que não vai ao site. null se não é um endereço que se abra. */
export function chaveDoEndereco(endereco) {
  const url = partes(endereco);
  return url && url.host.replace(/^www\./, '') + url.pathname.replace(/\/$/, '') + url.search;
}

/** O site de um endereço: «blogue.exemplo.pt» e «exemplo.pt» são o mesmo. */
export function siteDoEndereco(endereco) {
  const url = partes(endereco);
  if (!url || url.hostname.startsWith('[') || /^[\d.]+$/.test(url.hostname)) return url && url.host;
  const nomes = url.hostname.replace(/\.$/, '').split('.');
  const quantos = nomes.length > 2 && nomes.at(-1).length === 2 && SEGUNDO_NIVEL.has(nomes.at(-2)) ? 3 : 2;
  return nomes.slice(-quantos).join('.');
}

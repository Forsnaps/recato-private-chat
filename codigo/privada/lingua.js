// A língua de quem escreve, dita ao modelo pelo nome (24/12/2026), como no chat do Recato (forsnaps_ai_chat,
// controllers/ai_chat.py: _lingua_ou_outra, _lingua_do_pedido, _lingua_de_quem_escreve e LINHA_DA_LINGUA). As regras da
// pesquisa e dos ficheiros vão em português nos dois ecrãs, e só com a regra geral (REGRA_DE_LINGUA) o GLM-5.3 ainda
// respondia em português a 1 em cada 10 pedidos feitos em inglês.
//
// As palavras, os sinais, os começos de pedido e as frases são os do chat, copiados para pesquisa.json
// (scripts/pesquisa_do_chat.py). As contas estão aqui escritas outra vez, em JavaScript, porque o Python do ecrã
// (Pyodide) é pesado de mais para arrancar em cada mensagem. Para não se afastarem, testes/dados/lingua.json tem textos
// e conversas com a língua certa: o teste do servidor (fs_chat_autonomo, test_privada.py) confere-os com o código do
// chat, e o lingua.test.mjs com este.
import DADOS from './pesquisa.json' with { type: 'json' };

const { frases, palavras, sinais, comecos, limites } = DADOS.lingua;
const PORTUGUESAS = new Set(palavras.pt);
const INGLESAS = new Set(palavras.en);
const DE_OUTRAS_LINGUAS = new Set(palavras.outras);
const ACENTOS_PORTUGUESES = new RegExp(sinais.acentos_portugueses, 'u');
const LETRAS_DE_OUTRAS_LINGUAS = new RegExp(sinais.letras_de_outras_linguas, 'u');
const ENDERECOS = new RegExp(sinais.enderecos, 'gu');
const ORDINAIS = new Set(sinais.ordinais);

const quantas = (lista, condicao) => lista.filter(condicao).length;

/** Se *texto* está escrito noutro alfabeto que não o latino (_de_outro_alfabeto). */
function deOutroAlfabeto(texto) {
  const letras = (texto.match(/\p{L}/gu) || []).filter((letra) => !ORDINAIS.has(letra));
  const noutro = quantas(letras, (letra) => !/\p{Script=Latin}/u.test(letra));
  return noutro >= 2 && noutro >= limites.parte_de_outro_alfabeto * letras.length;
}

const amostraDe = (texto) => [...String(texto || '')].slice(0, limites.letras).join('').replace(ENDERECOS, ' ');
const palavrasDe = (amostra) => amostra.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];

/** Quantas palavras comuns de cada língua há em *doTexto*; um acento conta como português (_palavras_de_cada). */
const deCada = (doTexto) => ({
  portuguesas: quantas(doTexto, (p) => PORTUGUESAS.has(p) || ACENTOS_PORTUGUESES.test(p)),
  inglesas: quantas(doTexto, (p) => INGLESAS.has(p)),
});

/** 'pt' ou 'en', a que tiver mais palavras em *texto*, nem que seja só uma, ou null (_lingua_com_mais_palavras). */
function comMaisPalavras(texto) {
  const { portuguesas, inglesas } = deCada(palavrasDe(amostraDe(texto)));
  return portuguesas > inglesas ? 'pt' : inglesas > portuguesas ? 'en' : null;
}

/** 'pt' ou 'en', ou null quando as palavras não chegam para decidir (_lingua_do_texto). */
function portuguesOuIngles(doTexto) {
  const { portuguesas, inglesas } = deCada(doTexto);
  if (portuguesas >= 2 && portuguesas > 2 * inglesas) return 'pt';
  if (inglesas >= 2 && inglesas > 2 * portuguesas) return 'en';
  return null;
}

/** A língua de *texto*: 'pt', 'en', 'outra' ou null, quando não dá para saber (_lingua_ou_outra). */
export function linguaOuOutra(texto) {
  const amostra = amostraDe(texto);
  if (deOutroAlfabeto(amostra)) return 'outra';
  const doTexto = palavrasDe(amostra);
  const deFora = (p) => LETRAS_DE_OUTRAS_LINGUAS.test(p);
  const outras = quantas(doTexto, (p) => DE_OUTRAS_LINGUAS.has(p));
  const portuguesas = quantas(doTexto, (p) => PORTUGUESAS.has(p)
    || (ACENTOS_PORTUGUESES.test(p) && !deFora(p) && !DE_OUTRAS_LINGUAS.has(p)));
  const inglesas = quantas(doTexto, (p) => INGLESAS.has(p));
  if (outras >= 2 && outras >= inglesas && 2 * outras >= portuguesas) return 'outra';
  const estrangeiras = quantas(doTexto, (p) => deFora(p) && !DE_OUTRAS_LINGUAS.has(p));
  if (estrangeiras && !inglesas && outras + estrangeiras >= portuguesas) return 'outra';
  return portuguesOuIngles(doTexto);
}

/** 'pt' ou 'en' quando *texto* começa como um pedido ao assistente nessa língua, ou null (_comeca_a_pedir). */
function comecaAPedir(texto) {
  const inicio = texto.slice(0, 200).toLowerCase().replaceAll('’', "'").trim().split(/\s+/).join(' ')
    .replace(/^please /, '');
  const pede = (comeco) => inicio.startsWith(comeco) && !/^[\p{L}\p{N}]/u.test(inicio.slice(comeco.length));
  return Object.keys(comecos).find((lingua) => comecos[lingua].some(pede)) || null;
}

/**
 * A língua em que a pessoa escreveu *texto*, sem contar com o que colou nele:
 * {lingua, pede, segura} (_lingua_do_pedido). *pede*: vê-se pelo começo de um
 * pedido; *segura*: há palavras que cheguem, e não estão só num texto que
 * parece colado («resume: The board met…»). Num texto em duas línguas, vale a
 * do pedido: o bocado que começa a pedir ou, sem isso, o que não está na
 * língua do texto todo — antes dos dois pontos ou da primeira mudança de
 * linha, ou a última linha.
 */
function linguaDoPedido(texto) {
  const inteiro = String(texto || '').trim();
  const primeiro = inteiro.split(/[:\n]/, 1)[0];
  const ultimo = inteiro.slice(inteiro.lastIndexOf('\n') + 1);
  const [doTexto, doPrimeiro, doUltimo] = [inteiro, primeiro, ultimo].map(linguaOuOutra);
  let pede = comecaAPedir(primeiro);
  if (pede && (!doPrimeiro || doPrimeiro === pede)) return { lingua: pede, pede: true, segura: !!doPrimeiro };
  // A última linha de um email inglês colado também pode pedir («Can you confirm by Friday?»).
  pede = comecaAPedir(ultimo);
  if (pede && pede !== doTexto && (!doUltimo || doUltimo === pede)) {
    return { lingua: pede, pede: true, segura: !!doUltimo };
  }
  const doBocado = ['outra', 'pt', 'en'].find((l) => l !== doTexto && (l === doPrimeiro || l === doUltimo));
  if (doBocado) return { lingua: doBocado, pede: false, segura: true };
  if (doTexto) return { lingua: doTexto, pede: false, segura: comMaisPalavras(primeiro) === doTexto };
  return { lingua: comMaisPalavras(inteiro), pede: false, segura: false };
}

/**
 * A língua em que se fala com quem escreveu *textos* (as mensagens da pessoa
 * nesta conversa, por ordem; a última é a atual): 'pt', 'en' ou null — não se
 * diz e fica a regra geral. Só se diz quando é certa: dita a errada, a
 * resposta sai quase sempre na errada. As regras são as do chat, explicadas em
 * _lingua_de_quem_escreve, com uma diferença: sem nada que mostre a língua
 * («ok», «Prepare um contrato simples»), o ecrã em inglês não diz nenhuma. O
 * chat diz a da app, porque vê também as outras conversas da pessoa; aqui não
 * as há, e muita gente que escreve em português tem o telemóvel em inglês.
 */
export function linguaDaConversa(textos, doEcra) {
  let [certa, duvida, dita] = [null, null, null];
  for (const texto of textos.slice(-limites.mensagens - 1)) {
    const { lingua, pede, segura } = linguaDoPedido(texto);
    if (!lingua) {
      dita = duvida ? null : certa || (doEcra === 'en' ? null : doEcra);
    } else if (lingua !== 'outra' && (lingua === certa || (segura && (lingua === doEcra || lingua === duvida))
      || (!certa && (pede || lingua === doEcra)))) {
      [certa, duvida, dita] = [lingua, null, lingua];
    } else {
      [duvida, dita] = [lingua, null];
    }
  }
  return dita;
}

/** A frase que diz ao modelo a língua da conversa (*mensagens*, as do ecrã), ou '' quando não é certa. */
export function linhaDaLingua(mensagens, doEcra) {
  const textos = mensagens.filter((m) => m.papel === 'eu').map((m) => m.texto || '');
  const lingua = linguaDaConversa(textos, doEcra);
  return lingua ? frases[lingua] : '';
}

/** *pedido* (as mensagens para o modelo) com a frase da língua logo antes da mensagem atual, como no chat. Nunca no
 *  sistema: muda de mensagem para mensagem, e o fornecedor cobra menos o princípio que se repete. */
export const comALinhaDaLingua = (pedido, linha) => (linha
  ? [...pedido.slice(0, -1), { role: 'system', content: linha }, pedido.at(-1)] : pedido);

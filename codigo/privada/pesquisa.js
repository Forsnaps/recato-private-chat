// O pedido ao modelo e a pesquisa na web da conversa privada (25/10/2026),
// sem ecrã (o ecrã é o privada.js), para os testes (privada/testes/pesquisa.test.mjs).
//
// Os modelos são só os da Privatemode, e o carteiro do servidor recusa
// qualquer outro: o GLM-5.3 para o texto e, quando o pedido leva imagens, o
// GLM-5.3-Flash, que as lê (26/10/2026; ver imagens.js). Se o Flash falhar, a
// resposta falha: não há recurso. O nível de pensamento é o do chat do
// Recato: o GLM-5.3 em «high» e, com a conversa no «Baixo» ou no «Máximo» (a
// pílula do nível da caixa de escrita), em «low»/«max» (25–26/10/2026; o
// Baixo desde 08/12/2026); o Flash com imagens
// sempre em «max» (ensaio de 22/10/2026: em «high» lia pior do que o K3).
//
// A pesquisa (decisão do Pedro, 25/10/2026: «com confirmação»): é o modelo, na
// caixa-forte, que pede uma pesquisa ou uma página; o ecrã mostra à pessoa a
// frase (ou o endereço) e só com o «sim» dela a manda ao servidor do Recato,
// que a faz com o código da pesquisa do chat e devolve os resultados ou o
// texto da página (fs_chat_autonomo, rota /fs_chat/privada/pesquisa). O «sim»
// a uma pesquisa vale também para abrir as páginas dela (22/12/2026, ver
// confirmacaoDaConversa). A conversa nunca sai
// cifrada para lá. As ferramentas e as regras são as do chat, copiadas do
// servidor para pesquisa.json (scripts/pesquisa_do_chat.py; um teste do
// servidor confere que são iguais).
//
// Os ficheiros e os documentos anexados (27/10/2026): create_file,
// append_to_file, read_document e edit_document, como no
// chat, e procurar_nos_anexos quando a conversa tem anexos com ficha
// (anexos.js).
import {
  anunciaMudanca, avisoDasAcoes, ordemDasAcoes, PEDE_MUDANCA, RONDAS_DA_REPARACAO_DAS_ACOES,
} from './acoes.js';
import { COM_OS_DOCUMENTOS, FERRAMENTA_PROCURAR, ficheiroEditado, MAX_TOKENS_DAS_FICHAS } from './anexos.js';
import { chaveDoEndereco, enderecosDoResultado, enderecosDoTexto, siteDoEndereco } from './enderecos.js';
import {
  aConfirmarOFicheiro, avisoDaEntrega, ENTREGAM, FAZEM_FICHEIROS, FERRAMENTAS_DE_FICHEIROS, ficheiroPedido,
  ordemDaEntrega, PODE_ANUNCIAR_FICHEIRO, RONDAS_DA_REPARACAO,
} from './ficheiros.js';
import DADOS from './pesquisa.json' with { type: 'json' };

export const MODELO = 'glm-5.3';
export const MODELO_DAS_IMAGENS = 'glm-5.3-flash';
export const NIVEL_BAIXO = 'low';
export const NIVEL_ALTO = 'high';
export const NIVEL_MAXIMO = 'max';
/** Os três níveis, do que pensa menos ao que pensa mais (08/12/2026). */
export const NIVEIS = [NIVEL_BAIXO, NIVEL_ALTO, NIVEL_MAXIMO];
/** O nível com que começa uma conversa (12/12/2026, decisão do Pedro: «deixa o modo de pensamento default no nível
 *  baixo para todos os modelos»): o Baixo, como no chat do Recato e no Recato Code. */
export const NIVEL_POR_OMISSAO = NIVEL_BAIXO;
export const FERRAMENTAS = DADOS.ferramentas;
export const REGRAS_DA_PESQUISA = DADOS.regras;
export const REGRAS_DA_DATA = DADOS.regras_da_data;
/** Em que língua se responde, a regra do chat, em {pt, en}: na de quem escreve. A do ecrã só decide quando não dá para
 *  saber (24/12/2026: a que o ecrã tinha era mais curta, e a quem pedia um Word em inglês respondia-se em português). */
export const REGRA_DE_LINGUA = DADOS.regra_de_lingua;
/** O teto de saída da resposta, o do chat (_MAX_TOKENS_CHAT, que o
 *  ficheiros.json já traz para as fichas): sem ele, uma resposta que não
 *  acaba ia até ao limite do modelo. */
export const MAX_TOKENS = MAX_TOKENS_DAS_FICHAS;
/** Sem prazo nos modelos (03/12/2026, regra do Pedro: «Em todo este projeto não quero limites, quero apenas a
 *  proteção do silêncio»): a biblioteca da OpenAI, por baixo da da cifra, desistia de um pedido ao fim de 10 min
 *  contados do envio até chegar a resposta (um total). Fica o maior tempo que o relógio aceita (≈24,8 dias; mais do
 *  que isto, ele dispara logo); a proteção é a da rede (sem nada do servidor, ela desiste). O ecrã e o editor
 *  (caixa_forte.js) usam este. */
export const SEM_PRAZO_MS = 2_147_483_647;
/** O que o modelo lê quando a pessoa não deixa sair uma pesquisa. */
export const PESQUISA_RECUSADA = 'O utilizador não autorizou esta pesquisa, por isso não foi feita. '
  + 'Não a voltes a pedir: responde com o que sabes e diz que não pesquisaste.';
export const PESQUISA_FALHADA = 'A pesquisa falhou. Responde com o que sabes e diz que não a conseguiste fazer.';

const NOMES = new Set(FERRAMENTAS.map((f) => f.function.name));

// ── os nomes das ferramentas no pedido (30/10/2026, como no chat:
// _NOMES_PARA_O_MODELO). Numa conversa com imagem o GLM-5.3-Flash degenerou —
// «!!!!…» no raciocínio, 25 min sem resposta — e o gatilho era a ferramenta
// chamar-se web_search, o nome da pesquisa que os GLM trazem de fábrica; com
// outro nome respondeu em 5 s. O nome muda só no pedido (nas ferramentas, nos
// textos e nas chamadas anteriores) e volta na resposta (lerFluxo): o resto
// do ecrã conhece-a por web_search.

/** {o nosso nome: o nome no pedido}, copiado do chat para pesquisa.json. */
export const NOMES_PARA_O_MODELO = DADOS.nomes_para_o_modelo;

const trocaDeNomes = (mapa) => {
  const nomes = Object.keys(mapa).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`\\b(?:${nomes.join('|')})\\b`, 'g');
  return (texto) => (nomes.length ? texto.replace(re, (nome) => mapa[nome]) : texto);
};
const nomesParaOModelo = trocaDeNomes(NOMES_PARA_O_MODELO);
/** Um texto do modelo com os nossos nomes (o contrário de comNomesDoModelo). */
export const comNomesNossos = trocaDeNomes(Object.fromEntries(
  Object.entries(NOMES_PARA_O_MODELO).map(([nosso, noPedido]) => [noPedido, nosso])));

/** *pedido* com os nomes de NOMES_PARA_O_MODELO, numa cópia; passa pelo
 *  JSON (uma imagem em base64 nunca tem «_», por isso nunca muda). */
export function comNomesDoModelo(pedido) {
  const texto = JSON.stringify(pedido);
  const trocado = nomesParaOModelo(texto);
  return trocado === texto ? pedido : JSON.parse(trocado);
}

// ── as respostas em ciclo (30/10/2026, as regras do chat:
// respostas_em_ciclo.py, com as constantes copiadas para pesquisa.json). O
// modelo que repete o mesmo bloco pelo menos MIN_COPIAS vezes no fim do texto
// (com letras no bloco: as tabelas em branco e as linhas separadoras repetem-se
// sem elas), ou que escreve uma fila de sinais sem espaços, letras nem
// algarismos (degenerado: o «!!!!…» do Flash), no texto ou no raciocínio,
// para logo: a resposta falha em vez de seguir até ao teto, e não se volta a
// pedir sozinha (tentarOutraVez).

/** As regras dos ciclos do chat. */
export const CICLOS = DADOS.ciclos;
const JANELA = CICLOS.MAX_BLOCO * CICLOS.MIN_COPIAS;
const SEPARADORES = new Set(CICLOS.SEPARADORES);

/** A resposta parou por estar em ciclo (*bloco*: o tamanho do bloco repetido; 1 num texto degenerado). */
export class RespostaEmCiclo extends Error {
  constructor(bloco) {
    super(`resposta em ciclo: o mesmo bloco de ${bloco} carateres repetido`);
    this.name = 'RespostaEmCiclo';
    this.codigo = 'ciclo';
    this.bloco = bloco;
  }
}

// As letras, os algarismos e os espaços do Python (isalnum, isspace): os do
// JavaScript não são iguais — o \s conta o U+FEFF e não conta U+001C a U+001F
// nem U+0085. As contas são em unidades do JavaScript e não em carateres,
// como no Python: só muda nos que precisam de duas (alguns emojis).
const LETRA_OU_ALGARISMO_OU_ESPACO =
  /[\p{L}\p{N}\t\n\v\f\r\x1c-\x1f \x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/u;

/** Se o fim de *texto* é uma fila de um ou dois sinais sem espaços, letras nem algarismos
 *  (MIN_DEGENERADO seguidos; os das linhas separadoras, SEPARADOR_DEGENERADO). */
export function degenerado(texto) {
  const fim = texto.slice(-CICLOS.MIN_DEGENERADO);
  const sinais = new Set(fim);
  if (fim.length < CICLOS.MIN_DEGENERADO || sinais.size > 2
    || [...sinais].some((c) => LETRA_OU_ALGARISMO_OU_ESPACO.test(c))) return false;
  if ([...sinais].every((c) => SEPARADORES.has(c))) {
    const longo = texto.slice(-CICLOS.SEPARADOR_DEGENERADO);
    const todos = new Set(longo);
    return longo.length >= CICLOS.SEPARADOR_DEGENERADO && todos.size === sinais.size
      && [...todos].every((c) => sinais.has(c));
  }
  return true;
}

/** O tamanho do bloco que o fim de *texto* repete em ciclo, ou 0 (o ciclo_no_fim do chat). */
export function cicloNoFim(texto) {
  if (degenerado(texto)) return 1;
  const janela = texto.slice(-JANELA);
  const n = janela.length;
  if (n < CICLOS.MIN_CARATERES) return 0;
  const sonda = janela.slice(-CICLOS.SONDA);
  const fim = n - sonda.length;
  let limite = n - 1;
  for (let tentativa = 0; tentativa < 10; tentativa += 1) {
    // O rfind(sonda, 0, limite) do Python: a sonda acaba antes de *limite*.
    const desde = limite - sonda.length;
    const pos = desde < 0 ? -1 : janela.lastIndexOf(sonda, desde);
    if (pos < 0) return 0;
    const bloco = fim - pos;
    if (bloco > CICLOS.MAX_BLOCO) return 0;
    const ultimo = janela.slice(-bloco);
    let copias = 1;
    while ((copias + 1) * bloco <= n && janela.slice(n - (copias + 1) * bloco, n - copias * bloco) === ultimo) {
      copias += 1;
    }
    if (copias > 1) {
      const emCiclo = copias >= CICLOS.MIN_COPIAS && copias * bloco >= CICLOS.MIN_CARATERES && /\p{L}/u.test(ultimo);
      return emCiclo ? bloco : 0;
    }
    limite = pos + sonda.length - 1;
  }
  return 0;
}

/** O fim do texto que *partes* formam (o que cicloNoFim lê), sem as juntar todas. */
export function fimDasPartes(partes) {
  const fim = [];
  let n = 0;
  for (let i = partes.length - 1; i >= 0 && n < JANELA; i -= 1) {
    fim.push(partes[i]);
    n += partes[i].length;
  }
  return fim.reverse().join('').slice(-JANELA);
}

// ── o «Parar» e as falhas que passam (28/10/2026, pedido do Pedro: «a única
// coisa que deve parar [...] é o user carregar no botão de stop, mais nada»).
// Fechar o ecrã não para (na app: TrabalhoPrivadoServico); a rede ou o
// servidor que falham a meio também não: a ronda volta a pedir-se, com esperas
// cada vez maiores. Sem saldo, sem sessão ou com o pedido recusado, a resposta
// acaba logo — isso não passa por esperar.

/** A resposta parada no «Parar»: acaba com o que já tinha escrito (*texto*). */
export class RespostaParada extends Error {
  constructor(texto = '') {
    super('parada');
    this.name = 'RespostaParada';
    this.codigo = 'parada';
    this.texto = texto;
  }
}

// ── o saldo (14/11/2026, fs_chat_autonomo, models/pre_pago.py). Numa conta pré-paga, cada pedido reserva a sua
// parte do saldo; com o resto todo reservado por outras respostas em curso, o carteiro diz 429 «saldo_em_uso» e
// o pedido volta a sair sozinho daí a pouco (tentarOutraVez). A meio, sem saldo que chegue, o servidor corta a
// resposta: o fluxo acaba sem o fim e o ecrã pergunta porquê (a rota do pedido) — a resposta acaba com o que já
// tinha e a nota, em vez de se voltar a pedir como se fosse a rede.

/** A resposta cortada a meio pelo saldo: *motivo* 'sem_saldo' (acabou) ou 'saldo_em_uso' (o que resta está
 *  reservado por outras respostas em curso: pede-se «continua» quando acabarem); acaba com o que já tinha escrito
 *  (*texto*). Não se volta a pedir sozinha. */
export class RespostaSemSaldo extends Error {
  constructor(motivo, texto = '') {
    super(`cortada pelo saldo: ${motivo}`);
    this.name = 'RespostaSemSaldo';
    this.codigo = 'sem_saldo_a_meio';
    this.motivo = motivo === 'saldo_em_uso' ? 'saldo_em_uso' : 'sem_saldo';
    this.texto = texto;
  }
}

/** Se *erro* é o 429 do saldo todo reservado por outras respostas em curso (o corpo do carteiro e da rota do Recato
 *  Code, {erro: 'saldo_em_uso'}; o cliente da OpenAI põe-no em `error`), e não um 429 do fornecedor. */
export function eSaldoEmUso(erro) {
  return Number(erro?.status) === 429
    && (erro?.error?.erro === 'saldo_em_uso' || erro?.codigo === 'saldo_em_uso' || erro?.erro === 'saldo_em_uso');
}

/**
 * A falha *erro* da leitura de um fluxo do carteiro (*fluxo*): se foi o saldo a cortá-lo, RespostaSemSaldo com o
 * *texto()* que já se tinha escrito; senão o próprio erro. Pergunta-se ao servidor (*corte(fluxo)*, a rota do pedido:
 * 'sem_saldo', 'saldo_em_uso' ou null) só quando o fluxo acabou sem estado HTTP — o «Parar», um ciclo ou uma recusa
 * do servidor não. Sem conseguir perguntar, fica o erro (volta a pedir-se, como antes).
 */
export async function falhaDoFluxo(erro, fluxo, { corte = null, texto = () => '', sinal = null } = {}) {
  if (!corte || sinal?.aborted || erro instanceof RespostaParada || erro instanceof RespostaSemSaldo
    || erro?.codigo === 'ciclo' || Number(erro?.status) > 0) return erro;
  let motivo = null;
  try {
    motivo = await corte(fluxo);
  } catch {
    motivo = null;
  }
  return motivo ? new RespostaSemSaldo(motivo, texto()) : erro;
}

/** As esperas (s) antes de cada nova tentativa; da última em diante, sempre a última. */
export const ESPERAS_S = [2, 5, 10, 30, 60];
/** Uma falha sem estado HTTP, com rede: pode ser do ecrã e não passar, por isso só estas vezes. */
export const TENTATIVAS_SEM_ESTADO = 3;
/** Ao fim de tanto tempo à espera (s) a resposta falha: meia hora sem rede ou com o servidor em baixo — o silêncio do
 *  outro lado. A vez do saldo (eSaldoEmUso) não conta (03/12/2026, regra do Pedro: «Em todo este projeto não quero
 *  limites, quero apenas a proteção do silêncio»): aí o servidor responde, e diz para esperar que outra resposta em
 *  curso acabe; espera-se o que for preciso, e o «Parar» acaba a espera quando a pessoa quiser. */
export const PRAZO_DAS_TENTATIVAS_S = 30 * 60;

/** Se vale a pena pedir outra vez depois de *erro* (a *tentativa*-ésima falha, de 0): o servidor ou o fornecedor
 *  em baixo (408, 425, 429, 5xx) e a falta de rede passam; o resto (sem saldo, sessão, pedido recusado) não. */
export function tentarOutraVez(erro, tentativa, semRede = false) {
  // Uma resposta em ciclo repetia-se: falha, e a pessoa decide se volta a pedir. Uma cortada pelo saldo acaba com o
  // que tinha (RespostaSemSaldo): pedida outra vez, pagava-se de novo o que já se tinha lido.
  if (erro?.codigo === 'ciclo' || erro?.codigo === 'sem_saldo_a_meio') return false;
  const estado = Number(erro?.status);
  if (Number.isInteger(estado) && estado > 0) return estado === 408 || estado === 425 || estado === 429 || estado >= 500;
  return semRede || tentativa < TENTATIVAS_SEM_ESTADO;
}

/** Se a falha *erro*, de que comTentativas desistiu, foi o servidor ou o fornecedor em baixo (ou a falta de rede,
 *  *semRede*), que as tentativas esperavam que passasse, e não o pedido: a leitura das páginas digitalizadas não
 *  parte esse lote em metades, que voltavam a tentar cada uma (lerAsPaginas, em anexos.js). */
export const desistiuEmBaixo = (erro, semRede = false) => tentarOutraVez(erro, TENTATIVAS_SEM_ESTADO, semRede);

/** Espera *ms*; com o «Parar» a meio, acaba logo em RespostaParada. */
export function esperarComSinal(ms, sinal = null) {
  return new Promise((resolve, reject) => {
    if (sinal?.aborted) {
      reject(new RespostaParada());
      return;
    }
    const aoParar = () => {
      clearTimeout(relogio);
      reject(new RespostaParada());
    };
    const relogio = setTimeout(() => {
      sinal?.removeEventListener('abort', aoParar);
      resolve();
    }, ms);
    sinal?.addEventListener('abort', aoParar, { once: true });
  });
}

/**
 * *fazer()* até dar, enquanto as falhas passarem (tentarOutraVez) e dentro do
 * PRAZO_DAS_TENTATIVAS_S (as esperas pela vez do saldo não contam). Com o *sinal*
 * parado, acaba em RespostaParada com *texto()* (o que já se tinha escrito).
 *
 * - *esperar(ms, sinal)*: a espera entre tentativas (nos testes, sem relógio);
 * - *semRede(erro)*: se o aparelho está sem rede (no browser, `navigator.onLine`). Recebe a falha (06/12/2026): o
 *   editor vê-o pelo código dela e pelo computador que acordou (vscode-recato, sono.js);
 * - *aoFalhar(tentativa, erro)*: antes de cada espera, para o ecrã dizer que volta a tentar — e porquê: com o saldo
 *   reservado por outras respostas (eSaldoEmUso) não é a rede.
 */
export async function comTentativas(fazer, { sinal = null, esperar = esperarComSinal,
  semRede = () => globalThis.navigator?.onLine === false, aoFalhar = null, texto = () => '' } = {}) {
  let esperado = 0;
  for (let tentativa = 0; ; tentativa += 1) {
    if (sinal?.aborted) throw new RespostaParada(texto());
    let feito;
    try {
      feito = await fazer();
    } catch (e) {
      if (sinal?.aborted || e instanceof RespostaParada) throw new RespostaParada(texto());
      const espera = ESPERAS_S[Math.min(tentativa, ESPERAS_S.length - 1)];
      const conta = !eSaldoEmUso(e);
      if (!tentarOutraVez(e, tentativa, semRede(e)) || (conta && esperado + espera > PRAZO_DAS_TENTATIVAS_S)) throw e;
      if (conta) esperado += espera;
      aoFalhar?.(tentativa + 1, e);
      try {
        await esperar(espera * 1000, sinal);
      } catch {
        throw new RespostaParada(texto());
      }
      continue;
    }
    // Parado a meio, o SDK acaba o fluxo sem erro (o AbortError fica lá
    // dentro): o que chegou até aí não é a resposta inteira.
    if (sinal?.aborted) throw new RespostaParada(texto());
    return feito;
  }
}

// ── o passo vazio (24/12/2026; no Recato Code, desde 04/12/2026) ─────
// O modelo acaba às vezes sem texto nem ferramentas: 1 em 330 respostas medidas, e a pessoa ficava com um balão vazio.
// Não é o fim da resposta nem uma falha: o mesmo passo pede-se outra vez, sem aviso, com uma nota curta no fim do
// pedido (só nesse). Sem máximo de vezes (regra do Pedro): o saldo e o «Parar» é que param.

/** Se um passo do modelo (*lido*: {texto, chamadas}) veio vazio: sem texto nem ferramentas. */
export const passoVazio = (lido) => !lido?.chamadas?.length && !String(lido?.texto || '').trim();

/** As *mensagens* com a *nota* no fim da última (numa cópia dela), entre parênteses retos: o pedido que se repete
 *  depois de um passo vazio. As da conversa ficam sem ela. */
export const comNotaNoFim = (mensagens, nota) => {
  const ultima = mensagens.at(-1);
  if (typeof ultima?.content !== 'string') return [...mensagens, { role: 'user', content: `[${nota}]` }];
  return [...mensagens.slice(0, -1), { ...ultima, content: `${ultima.content}\n\n[${nota}]` }];
};

/** A nota ao modelo, na língua do ecrã (a do Recato Code: passo_vazio, em vscode-recato/src/textos.js). */
const NOTA_DO_PASSO_VAZIO = {
  pt: 'A tua última resposta veio vazia: responde com texto ou chama uma ferramenta.',
  en: 'Your last reply came back empty: reply with text or call a tool.',
};

/** O nível de pensamento de uma conversa; sem ele, o de omissão. */
export const nivelDa = (conversa) => (NIVEIS.includes(conversa?.nivel)
  ? conversa.nivel : conversa?.nivelMaximo ? NIVEL_MAXIMO : NIVEL_POR_OMISSAO);

/** Se as mensagens para o modelo levam imagens (blocos image_url). */
export const levaImagens = (mensagens) => mensagens.some((m) => Array.isArray(m.content)
  && m.content.some((bloco) => bloco?.type === 'image_url'));

/** O bloco da data de hoje, como o do chat (_date_context), pelo relógio do aparelho. */
export function blocoDaData(agora = new Date(), fuso = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const dia = agora.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hora = agora.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', hour12: false });
  const onde = !fuso || fuso === 'Europe/Lisbon' ? 'hora de Lisboa' : `fuso ${fuso}`;
  return `\n\nDATA E HORA ATUAIS: ${dia}, ${hora} (${onde}).\n${REGRAS_DA_DATA}`;
}

/** O pedido de uma ronda: com imagens ao Flash em «max», senão ao GLM-5.3 no
 *  nível da conversa; na última ronda vai sem ferramentas, para responder.
 *  *comFicheiros*: as ferramentas dos ficheiros do chat (27/10/2026);
 *  *comFichas*: procurar_nos_anexos; *soFicheiros*: só as dos ficheiros (a
 *  ronda de reparação da entrega, ficheiros.js). *acoes*: as ferramentas das ações da app onde a janela está
 *  (acoes.js, 30/11/2026). Com o teto de saída do chat e os nomes das ferramentas do pedido (comNomesDoModelo). */
export function pedidoAoModelo(mensagens, { nivel = NIVEL_POR_OMISSAO, ultima = false, comFicheiros = false,
  comFichas = false, soFicheiros = false, soAcoes = false, acoes = [] } = {}) {
  const imagens = levaImagens(mensagens);
  const pedido = {
    model: imagens ? MODELO_DAS_IMAGENS : MODELO,
    // As imagens vão sempre no máximo (o Flash é que as lê); o resto segue o nível da conversa.
    reasoning_effort: imagens ? NIVEL_MAXIMO : nivel,
    max_tokens: MAX_TOKENS,
    stream: true,
    stream_options: { include_usage: true },
    messages: mensagens,
  };
  if (!ultima) {
    // Nas rondas de reparação, só as ferramentas do que se está a reparar: os ficheiros ou as ações da app.
    pedido.tools = soFicheiros ? [...FERRAMENTAS_DE_FICHEIROS] : soAcoes ? [...acoes] : [...FERRAMENTAS,
      ...(comFicheiros ? FERRAMENTAS_DE_FICHEIROS : []), ...(comFichas ? [FERRAMENTA_PROCURAR] : []), ...acoes];
  }
  return comNomesDoModelo(pedido);
}

/** Junta os pedaços de uma resposta em streaming: o texto (a cada pedaço,
 *  *aoEscrever* recebe o texto até aí), os pedidos de ferramentas, o consumo
 *  e porque acabou (*fim*: «length» se o teto de saída a cortou). O texto e o
 *  raciocínio veem-se de INTERVALO em INTERVALO carateres: em ciclo, o fluxo
 *  para e a resposta falha em RespostaEmCiclo. Os nomes das ferramentas
 *  voltam a ser os nossos (comNomesNossos). Numa resposta em claro que o
 *  servidor parou por falta de saldo (o Recato Code com um modelo de fora da
 *  caixa-forte, 14/11/2026), *corte* traz o motivo do último evento
 *  (`recato_corte`: 'sem_saldo' ou 'saldo_em_uso'); senão null. */
export async function lerFluxo(fluxo, aoEscrever) {
  let texto = '';
  let usage = null;
  let fim = null;
  let corte = null;
  const chamadas = [];
  const pensado = [];
  let pensados = 0;
  let verPensadoAos = CICLOS.MIN_CARATERES;
  let verTextoAos = CICLOS.MIN_CARATERES;
  const emCiclo = (bloco) => {
    fluxo.controller?.abort();
    return new RespostaEmCiclo(bloco);
  };
  for await (const pedaco of fluxo) {
    const delta = pedaco.choices?.[0]?.delta || {};
    // A Privatemode manda o raciocínio em `reasoning`; outros, em `reasoning_content`.
    const pensou = delta.reasoning || delta.reasoning_content || '';
    if (pensou) {
      pensado.push(pensou);
      pensados += pensou.length;
      if (pensados >= verPensadoAos) {
        verPensadoAos = pensados + CICLOS.INTERVALO;
        const bloco = cicloNoFim(fimDasPartes(pensado));
        if (bloco) throw emCiclo(bloco);
      }
    }
    if (delta.content) {
      texto += delta.content;
      aoEscrever?.(texto);
      if (texto.length >= verTextoAos) {
        verTextoAos = texto.length + CICLOS.INTERVALO;
        const bloco = cicloNoFim(texto);
        if (bloco) throw emCiclo(bloco);
      }
    }
    for (const parte of delta.tool_calls || []) {
      const i = Number.isInteger(parte.index) ? parte.index : chamadas.length;
      chamadas[i] ||= { id: '', type: 'function', function: { name: '', arguments: '' } };
      const chamada = chamadas[i];
      if (parte.id) chamada.id = parte.id;
      if (parte.function?.name) chamada.function.name += parte.function.name;
      if (parte.function?.arguments) chamada.function.arguments += parte.function.arguments;
    }
    if (pedaco.usage) usage = pedaco.usage;
    fim = pedaco.choices?.[0]?.finish_reason || fim;
    if (pedaco.recato_corte) corte = pedaco.recato_corte;
  }
  return {
    texto: comNomesNossos(texto),
    chamadas: chamadas.filter(Boolean).map((c) => ({ ...c, function: { ...c.function, name: comNomesNossos(c.function.name) } })),
    usage,
    fim,
    corte,
  };
}

/** Um *texto* do modelo sem os sinais que não se veem: o que sai é o que a pessoa lê (como o _INVISIVEIS_RE do
 *  servidor). O «\u2800», do braille, desenha-se como um espaço. */
export const semInvisiveis = (texto) => texto
  .replace(/[\uFEFF\uFFF9-\uFFFB\u{1D159}]|(?!\s)[\p{Cc}\p{Default_Ignorable_Code_Point}]/gu, '').replace(/\u2800/g, ' ');

/** O mesmo, numa linha ('' se não é um texto). */
export const emLinha = (texto) => (typeof texto === 'string' ? semInvisiveis(texto).replace(/\s+/g, ' ').trim() : '');

/** O *endereco* como um browser o escreve, ou null se não é http(s): um sinal que não se vê aparece («%E2%80%8B»). */
export function comoSeEscreve(endereco) {
  const texto = typeof endereco === 'string' ? endereco.trim() : '';
  if (!/^https?:\/\/\S+$/i.test(texto)) return null;
  try {
    return new URL(texto).href;
  } catch {
    return null;
  }
}

/** O que o ecrã mostra à pessoa antes de deixar sair um pedido do modelo:
 *  {tipo: 'pesquisa', frase, site} ou {tipo: 'pagina', endereco} (com
 *  *procurar*, se o modelo quer só as linhas da página com umas palavras);
 *  null se o pedido não é uma pesquisa válida (nesse caso não sai nada). */
export function pedidoDaPesquisa(nome, argumentos) {
  if (!NOMES.has(nome) || !argumentos || typeof argumentos !== 'object') return null;
  if (nome === 'fetch_page') {
    const endereco = comoSeEscreve(argumentos.url);
    if (!endereco) return null;
    const procurar = emLinha(argumentos.procurar);
    return { tipo: 'pagina', endereco, ...(procurar ? { procurar } : {}) };
  }
  const frase = emLinha(argumentos.query);
  if (!frase) return null;
  return { tipo: 'pesquisa', frase, site: emLinha(argumentos.site) || null };
}

const TIPOS = { integer: 'number', number: 'number', boolean: 'boolean' };

/** O *valor* que o modelo escreveu, no *tipo* que a ferramenta diz: um número ou um «true» entre aspas ("6000") são
 *  os mesmos sem elas. */
function noTipoDela(valor, tipo) {
  if (typeof valor !== 'string') return valor;
  if (tipo === 'integer' && /^\s*\d+\s*$/.test(valor)) return Number(valor);
  if (tipo === 'boolean' && /^\s*(true|false)\s*$/i.test(valor)) return valor.trim().toLowerCase() === 'true';
  return valor;
}

/** O que sai para o servidor de um *pedido* aceite (22/12/2026): os textos dele, letra por letra como a pessoa os viu
 *  (pedidoDaPesquisa) ou como já os tinha aceitado (confirmacaoDaConversa), e, dos *argumentos* que o modelo
 *  escreveu, os números e os «true» que a ferramenta *nome* tem. Um argumento inventado, ou um texto onde se
 *  esperava um número, podia levar um pedaço da conversa sem a pessoa dar por isso. */
function argumentosQueSaem(nome, argumentos, pedido) {
  const { properties } = FERRAMENTAS.find((f) => f.function.name === nome).function.parameters;
  const textos = pedido.tipo === 'pagina' ? { url: pedido.endereco, procurar: pedido.procurar }
    : { query: pedido.frase, site: pedido.site };
  return Object.fromEntries([
    ...Object.entries(textos).filter(([, texto]) => texto),
    ...Object.entries(argumentos)
      .filter(([chave]) => Object.hasOwn(properties, chave))
      .map(([chave, valor]) => [chave, noTipoDela(valor, properties[chave].type)])
      .filter(([chave, valor]) => typeof valor === TIPOS[properties[chave].type]),
  ]);
}

/** O *endereco* sem o que não faz dele outra página, como no chat (enderecos.py): o http ou https, o «www.», a porta
 *  habitual, as maiúsculas do site e a «/» do fim. O resto conta letra a letra, e aqui também o «#…»: tudo o que
 *  pudesse levar um pedaço da conversa pergunta. */
const semOQueNaoMuda = (endereco) => (comoSeEscreve(endereco) || endereco)
  .replace(/^https?:\/\/([^/?#]+)/i, (_tudo, site) => site.toLowerCase().replace(/^www\./, '').replace(/:(80|443)$/, ''))
  .replace(/\/$/, '');

/** Uma página nas aceites da conversa: o endereço e, se as há, as palavras a procurar nela (também saem da
 *  caixa-forte: as que a pessoa ainda não viu perguntam). */
const chaveDaPagina = ({ endereco, procurar }) => `${semOQueNaoMuda(endereco)}${procurar ? ` ${procurar}` : ''}`;

const paginaAceite = (conversa, pagina) => (conversa.paginasAceites || []).find((p) => p.chave === chaveDaPagina(pagina));

const aceitarPaginas = (conversa, paginas) => {
  for (const pagina of paginas) {
    if (paginaAceite(conversa, pagina)) continue;
    conversa.paginasAceites = [...(conversa.paginasAceites || []), { chave: chaveDaPagina(pagina), endereco: pagina.endereco }];
  }
};

/**
 * As páginas que uma pesquisa encontrou ficam aceites na *conversa*: o «sim» da pessoa à pesquisa vale também para as
 * ler (22/12/2026). Até aí era o servidor que abria sozinho as cinco primeiras; agora o modelo escolhe as de que
 * precisa e pede-as uma a uma (fetch_page), e cada uma perguntava outra vez. É a regra do chat: um endereço que a
 * conversa já conhece abre-se sem perguntar.
 *
 * De uma página lida, é o endereço em que ela acabou (o site pode levar a outro): é com esse que o modelo pede o
 * resto dela. Chama-se antes de o pedido sair e devolve quem recebe o resultado (o texto que o servidor devolveu): o
 * que saiu sem perguntar não fica aceite, nem com o «×» da etiqueta «Web sem perguntar» carregado a meio. Quem volta
 * a querer ser perguntado não disse «sim» a essas páginas.
 */
export function aceitarOsResultados(conversa) {
  if (conversa.pesquisaSemPerguntar) return () => {};
  return (resultado) => {
    let enderecos;
    try {
      const dados = JSON.parse(resultado);
      enderecos = (dados.results || [dados]).map((r) => r.url).filter((url) => typeof url === 'string');
    } catch {
      return; // Falhou: não há páginas.
    }
    aceitarPaginas(conversa, enderecos.map((endereco) => ({ endereco })));
  };
}

/** Quantas ligações de um site que a pessoa não escreveu se seguem em cada conversa sem perguntar: as do chat
 *  (ESCOLHAS_POR_SITE). Cada uma diz ao site qual foi, e uma página com uma ligação por letra punha o modelo a
 *  soletrar-lhe a conversa. */
export const LIGACOES_POR_SITE = 10;

/** Guarda na *conversa* os endereços que o *resultado* de uma pesquisa ou de uma página lhe deu a conhecer. */
export function conhecerEnderecos(conversa, resultado) {
  const { resultados, escritos } = enderecosDoResultado(resultado);
  const juntar = (antes, novos) => [...new Set([...(antes || []), ...novos.map(chaveDoEndereco).filter(Boolean)])];
  conversa.enderecosDasPesquisas = juntar(conversa.enderecosDasPesquisas, resultados);
  conversa.enderecosDasPaginas = juntar(conversa.enderecosDasPaginas, escritos);
}

/** Se a página *endereco* se pode abrir sem perguntar numa conversa em que a pessoa disse para não voltar a perguntar:
 *  ela escreveu o endereço (ou já o aceitou), uma pesquisa devolveu-o, ou é uma ligação de uma página lida ou de um
 *  documento junto — até LIGACOES_POR_SITE em cada site que ela não escreveu nem aceitou. Os outros escreveu-os o
 *  modelo. */
function podeAbrirSemPerguntar(conversa, endereco) {
  const chave = chaveDoEndereco(endereco);
  // «#/precos» é outra página nos sites feitos em JavaScript, e a chave não o diz.
  if (!chave || /^#[/!]/.test(new URL(endereco).hash)) return false;
  const minhas = (conversa.mensagens || []).filter((m) => m.papel === 'eu');
  const daPessoa = [...(conversa.paginasAceites || []).map((aceite) => aceite.endereco),
    ...minhas.flatMap((m) => enderecosDoTexto(m.texto, { sites: true }))].map(chaveDoEndereco).filter(Boolean);
  if (daPessoa.includes(chave) || (conversa.enderecosDasPesquisas || []).includes(chave)) return true;
  if (!(conversa.enderecosDasPaginas || []).includes(chave)
    && !minhas.some((m) => enderecosDoTexto(m.contextoDosAnexos).some((escrito) => chaveDoEndereco(escrito) === chave))) {
    return false;
  }
  const seguidas = conversa.ligacoesSeguidas || [];
  const doSite = (outra) => siteDoEndereco(outra) === siteDoEndereco(chave);
  if (seguidas.includes(chave) || daPessoa.some(doSite)) return true;
  if (seguidas.filter(doSite).length >= LIGACOES_POR_SITE) return false;
  conversa.ligacoesSeguidas = [...seguidas, chave];
  return true;
}

/**
 * A confirmação das pesquisas de uma conversa (26/10/2026, decisão do Pedro).
 * Por omissão pergunta sempre: *perguntar(pedido)* mostra o aviso e devolve
 * {sim, sempre}. Com «Não voltar a perguntar nesta conversa» marcado e «Sim»,
 * a conversa fica com `pesquisaSemPerguntar` e as pesquisas seguintes dela já
 * não perguntam — *semPerguntar(pedido)* deixa à vista o que se pesquisou.
 * Numa conversa nova volta a perguntar; *aoMudar()* guarda a escolha.
 *
 * Um endereço que só o modelo escreveu pergunta na mesma, com
 * `escolhidoPeloModelo` no pedido (22/12/2026, segurança; podeAbrirSemPerguntar):
 * o site recebe-o, e nele cabia o que está na conversa. As frases vão só ao
 * motor de pesquisa.
 *
 * Uma página já aceite nesta conversa (o mesmo endereço) não volta a
 * perguntar (05/12/2026, decisão do Pedro na página «Sem limites», D6 = A):
 * o modelo lê uma página longa aos bocados, pedindo-a outra vez com `desde`,
 * e antes a pessoa tinha de dizer «sim» a cada bocado. Fica a linha do que
 * se abriu, como nas pesquisas sem perguntar; não sai nada de novo: o
 * endereço que sai é o que a conversa já conhecia, e não o que o modelo
 * escreveu agora (as diferenças entre os dois também diziam alguma coisa). As
 * páginas dos resultados de uma pesquisa com o «sim» também já estão aceites
 * (aceitarOsResultados). Palavras a procurar numa página aceite, que a pessoa
 * ainda não viu, perguntam como um endereço novo.
 */
export function confirmacaoDaConversa(conversa, { perguntar, semPerguntar, aoMudar }) {
  return async (pedido) => {
    const semPergunta = Boolean(conversa.pesquisaSemPerguntar);
    const aceite = pedido.tipo === 'pagina' && paginaAceite(conversa, pedido);
    if (aceite) {
      pedido.endereco = aceite.endereco;
    } else if (semPergunta && pedido.tipo === 'pagina' && podeAbrirSemPerguntar(conversa, pedido.endereco)) {
      // O «#…» que o modelo lhe pôs não sai: a página lê-o no browser.
      pedido.endereco = pedido.endereco.split('#')[0];
    } else if (semPergunta && pedido.tipo === 'pagina') {
      pedido.escolhidoPeloModelo = true;
    }
    if (aceite || (semPergunta && !pedido.escolhidoPeloModelo)) {
      semPerguntar?.(pedido);
      return true;
    }
    const { sim, sempre } = await perguntar(pedido);
    if (sim && sempre) conversa.pesquisaSemPerguntar = true;
    if (sim && pedido.tipo === 'pagina') aceitarPaginas(conversa, [{ endereco: pedido.endereco }, pedido]);
    if (sim && (sempre || pedido.tipo === 'pagina')) aoMudar?.();
    return sim;
  };
}

const erro = (texto) => JSON.stringify({ error: texto });

async function resultadoDe(chamada, { confirmar, pesquisar }) {
  let argumentos;
  try {
    argumentos = JSON.parse(chamada.function.arguments || '{}');
  } catch {
    return erro('argumentos inválidos: não são JSON');
  }
  const pedido = pedidoDaPesquisa(chamada.function.name, argumentos);
  if (!pedido) return erro('pedido inválido: só há web_search(query) e fetch_page(url)');
  if (!(await confirmar(pedido))) return erro(PESQUISA_RECUSADA);
  try {
    return await pesquisar(chamada.function.name, argumentosQueSaem(chamada.function.name, argumentos, pedido));
  } catch (e) {
    // Sem saldo, a resposta acaba aqui (o ecrã diz porquê).
    if (String(e?.status) === '402') throw e;
    return erro(PESQUISA_FALHADA);
  }
}

/**
 * A resposta a uma conversa, com as rondas de pesquisa que o modelo pedir e
 * a pessoa confirmar. Devolve o texto final.
 *
 * - *mensagens*: as mensagens para o modelo (sistema incluído);
 * - *pedir(pedido)*: o fluxo da resposta (o SDK da Privatemode);
 * - *confirmar(pedido)*: true se a pessoa deixa sair a pesquisa (pedidoDaPesquisa);
 * - *pesquisar(nome, argumentos)*: o texto do resultado (o servidor do Recato);
 * - *aoEscrever(texto)*, *aoGastar(usage, pedido)*: o ecrã e o saldo (o consumo de cada
 *   ronda, com o número do pedido do carteiro, se o fluxo o trouxer);
 * - *ficheiros*: o Python do ecrã (python.js, com novoId), para create_file e
 *   append_to_file, e para confirmar a entrega (entrega, aquecer); *aoFicheiro(ficheiro, dados)* recebe cada
 *   ficheiro feito;
 * - *anexos*: {executar(nome, argumentos) → {saida, ficheiro}, comFichas, autor}:
 *   read_document, edit_document e, com fichas, procurar_nos_anexos;
 * - *pedidoDaPessoa*: o que a pessoa escreveu (os formatos que pediu); *jaEntregues*: os ficheiros que a resposta
 *   já tinha feito antes de o ecrã fechar (quem volta continua-a);
 * - *sinal*: o «Parar» da pessoa (AbortSignal), que também vai a *pedir(pedido, sinal)*: a resposta acaba em
 *   RespostaParada, com o texto que já tinha; *esperar*, *semRede* e *aoSemRede(tentativa, erro)*: as novas
 *   tentativas de uma ronda que falhou pela rede ou pelo servidor (comTentativas);
 * - *corte(fluxo)*: porque parou um fluxo que acabou sem o fim ('sem_saldo', 'saldo_em_uso' ou null — o servidor
 *   di-lo pela rota do pedido): cortado pelo saldo, a resposta acaba em RespostaSemSaldo, com o texto que já
 *   tinha, e não se volta a pedir (falhaDoFluxo);
 * - *acoes*: as ações da app onde a janela está (acoes.js, 30/11/2026), {ferramentas, executar(nome, argumentos) →
 *   o texto do resultado, mudam: os nomes das que mudam dados}: quem as executa (a janela) pede o «sim» da pessoa
 *   às que mudam dados.
 *
 * Uma resposta que anuncia um ficheiro que não fez (ou sem o formato pedido) tem uma ronda de reparação, como no
 * chat (ficheiros.js); se nem assim, acaba com o texto que o anunciava e o aviso. O mesmo com uma mudança na app
 * que a pessoa pediu e que a resposta diz feita sem nenhuma ação a ter feito (acoes.js, 01/12/2026). Um passo vazio
 * pede-se outra vez (passoVazio).
 */
export async function responder({ mensagens, nivel, pedir, confirmar, pesquisar, aoEscrever, aoGastar, ficheiros,
  aoFicheiro, anexos, lingua, aoEtapa, sinal = null, esperar, semRede, aoSemRede, pedidoDaPessoa = '',
  jaEntregues = [], corte = null, acoes = null, novasMensagens = null }) {
  const nomesDasAcoes = new Set((acoes?.ferramentas || []).map((f) => f.function.name));
  // As ações que mudam dados, se alguma correu nesta resposta (feita, recusada ou falhada: tentou-se), e a ronda de
  // reparação de uma mudança anunciada sem ação (acoes.js, anunciaMudanca).
  const mudam = acoes?.mudam instanceof Set ? acoes.mudam : new Set();
  let tentouMudar = false;
  let reparacaoDasAcoes = null;
  const conversa = [...mensagens];
  // Os ficheiros desta resposta: o append_to_file só vale para eles.
  const feitos = [];
  // Os que ela entregou (create_file e cópias do edit_document) e se chamou alguma ferramenta que entrega.
  const entregues = new Map(jaEntregues.map((f) => [f.id, f]));
  let tentou = false;
  const aoFeito = (ficheiro, dados) => {
    entregues.set(ficheiro.id, ficheiro);
    aoFicheiro?.(ficheiro, dados);
  };
  const formatosEntregues = () => [...new Set([...entregues.values()].map((f) => f.formato).filter(Boolean))];
  // A ronda de reparação da entrega, se a houver: o texto que anunciava o ficheiro e a ronda em que acaba.
  let reparacao = null;
  // O texto que a pessoa já vê: com o «Parar», é com ele que a resposta acaba.
  let escrito = '';
  let aquecido = false;
  // Se o passo anterior veio vazio: o mesmo pede-se outra vez, com a nota no fim (só nesse pedido).
  let vazio = false;
  const aEscrever = (parcial) => {
    // Só espaços ainda não são uma resposta: fica o que o ecrã estava a mostrar.
    if (!parcial.trim()) return;
    escrito = parcial;
    aoEscrever?.(parcial);
    // Um anúncio de ficheiro confirma-se no Python do ecrã: arranca já, enquanto a resposta chega.
    if (!aquecido && ficheiros?.aquecer && PODE_ANUNCIAR_FICHEIRO.test(parcial)) {
      aquecido = true;
      ficheiros.aquecer();
    }
  };
  /** Os formatos pedidos que faltam e se *texto* anuncia um ficheiro ({anuncia, em_falta}); null se o Python falhou. */
  const entrega = (texto) => ficheiros.entrega(texto, pedidoDaPessoa, formatosEntregues()).catch(() => null);
  const tentativas = { sinal, esperar, semRede, aoFalhar: aoSemRede, texto: () => escrito };
  for (let ronda = 0; ; ronda += 1) {
    if (sinal?.aborted) throw new RespostaParada(escrito);
    // A mensagem que a pessoa escreveu a meio do trabalho (08/12/2026): esta ronda já a leva, e o modelo continua com
    // ela em vez de repetir o que já fez.
    if (novasMensagens) {
      for (const nova of novasMensagens()) conversa.push(nova);
    }
    // Sem máximo de rondas (D7, 05/12/2026; o chat também já não o tem: eram 6): o modelo usa as ferramentas que
    // precisar, e só as rondas de reparação acabam numa sem ferramentas.
    const ultima = reparacao ? ronda >= reparacao.ate
      : Boolean(reparacaoDasAcoes) && ronda >= reparacaoDasAcoes.ate;
    const passo = vazio ? comNotaNoFim(conversa, NOTA_DO_PASSO_VAZIO[lingua === 'en' ? 'en' : 'pt']) : conversa;
    const pedido = pedidoAoModelo(passo, { nivel, ultima, comFicheiros: !!ficheiros,
      comFichas: !!anexos?.comFichas, soFicheiros: !!reparacao, soAcoes: !!reparacaoDasAcoes,
      acoes: acoes?.ferramentas || [] });
    const { fluxo, texto, chamadas, usage } = await comTentativas(async () => {
      const resposta = await pedir(pedido, sinal);
      let lido;
      try {
        lido = await lerFluxo(resposta, aEscrever);
      } catch (e) {
        throw await falhaDoFluxo(e, resposta, { corte, texto: () => escrito, sinal });
      }
      if (lido.corte) throw new RespostaSemSaldo(lido.corte, escrito);
      return { fluxo: resposta, ...lido };
    }, tentativas);
    // O número do pedido do carteiro vai com o consumo: com uma resposta a
    // andar noutra conversa, os pedidos deixam de ser um de cada vez. Uma
    // ronda guardada lida outra vez (quem volta ao ecrã) já pode ter o
    // consumo dito: não se diz duas vezes (espera.js).
    if (usage && !fluxo?.gastoContado) aoGastar?.(usage, fluxo?.pedidoDoCarteiro ?? null);
    vazio = passoVazio({ texto, chamadas });
    if (vazio) {
      ronda -= 1;
      continue;
    }
    if (!chamadas.length || ultima) {
      if (reparacaoDasAcoes) {
        if (tentouMudar || !anunciaMudanca(texto)) return texto;
        // Nem a reparação a fez: a resposta fica com o aviso, para a pessoa não contar com o que não se fez.
        const comAviso = `${texto.trimEnd()}\n\n${avisoDasAcoes(lingua)}`;
        aEscrever(comAviso);
        return comAviso;
      }
      if (reparacao) {
        const depois = entregues.size ? await entrega(texto) : null;
        if (entregues.size && !depois?.em_falta?.length) return texto;
        // Nem a reparação o fez: fica o texto que o anunciava, com o aviso (como no chat).
        const comAviso = (reparacao.texto.trim() ? `${reparacao.texto.trimEnd()}\n\n` : '')
          + avisoDaEntrega(entregues.size > 0, lingua);
        aEscrever(comAviso);
        return comAviso;
      }
      // Uma mudança pedida e dada como feita sem nenhuma ação que muda dados: UMA ronda de reparação, só com as ações
      // da app (a que mudar pede o «sim», como sempre).
      if (mudam.size && !tentouMudar && PEDE_MUDANCA.test(pedidoDaPessoa) && anunciaMudanca(texto)) {
        if (sinal?.aborted) throw new RespostaParada(escrito);
        reparacaoDasAcoes = { ate: ronda + RONDAS_DA_REPARACAO_DAS_ACOES };
        if (texto.trim()) conversa.push({ role: 'assistant', content: texto });
        conversa.push({ role: 'system', content: ordemDasAcoes(lingua) });
        continue;
      }
      // Anunciado (ou tentado) e não entregue: UMA ronda de reparação, só com as ferramentas dos ficheiros.
      const falta = ficheiros?.entrega && (tentou || PODE_ANUNCIAR_FICHEIRO.test(texto)) ? await entrega(texto) : null;
      if (!falta || (!falta.anuncia && !tentou) || (entregues.size && !falta.em_falta.length)) return texto;
      if (sinal?.aborted) throw new RespostaParada(escrito);
      reparacao = { texto, ate: ronda + RONDAS_DA_REPARACAO };
      aoEtapa?.(aConfirmarOFicheiro(lingua));
      if (texto.trim()) conversa.push({ role: 'assistant', content: texto });
      conversa.push({ role: 'system', content: ordemDaEntrega(falta.em_falta, [...entregues.values()]) });
      continue;
    }
    // Cada pedido tem de levar o seu id de volta (o modelo pode não o dar).
    chamadas.forEach((chamada, i) => { chamada.id ||= `chamada_${ronda}_${i}`; });
    conversa.push({ role: 'assistant', content: texto || null, tool_calls: chamadas });
    for (const chamada of chamadas) {
      let conteudo;
      if (ENTREGAM.has(chamada.function.name)) tentou = true;
      if (ficheiros && FAZEM_FICHEIROS.has(chamada.function.name)) {
        let argumentos;
        try {
          argumentos = JSON.parse(chamada.function.arguments || '{}');
        } catch {
          argumentos = null;
        }
        conteudo = argumentos ? await ficheiroPedido(chamada.function.name, argumentos,
          { ficheiros, feitos, entregues: entregues.values(), lingua, etapa: aoEtapa, aoFicheiro: aoFeito })
          : erro('argumentos inválidos: não são JSON');
      } else if (anexos && (COM_OS_DOCUMENTOS.has(chamada.function.name)
        || chamada.function.name === FERRAMENTA_PROCURAR.function.name)) {
        let argumentos;
        try {
          argumentos = JSON.parse(chamada.function.arguments || '{}');
        } catch {
          argumentos = null;
        }
        if (!argumentos) {
          conteudo = erro('argumentos inválidos: não são JSON');
        } else {
          const r = await anexos.executar(chamada.function.name, argumentos);
          conteudo = r.saida;
          // A cópia editada é um ficheiro desta resposta, como os do create_file.
          if (r.ficheiro) aoFeito(ficheiroEditado(r.ficheiro, argumentos, anexos.autor), r.ficheiro.dados);
        }
      } else if (nomesDasAcoes.has(chamada.function.name)) {
        // Uma ação da app: argumentos que não são um objeto JSON não chegam à pessoa nem à app.
        if (mudam.has(chamada.function.name)) tentouMudar = true;
        let argumentos;
        try {
          argumentos = JSON.parse(chamada.function.arguments || '{}');
        } catch {
          argumentos = null;
        }
        conteudo = argumentos && typeof argumentos === 'object' && !Array.isArray(argumentos)
          ? await acoes.executar(chamada.function.name, argumentos) : erro('argumentos inválidos: não são um objeto JSON');
      } else {
        conteudo = await resultadoDe(chamada, { confirmar, pesquisar });
      }
      // O «Parar» a meio de uma ferramenta (o Python não se interrompe): acaba aqui, sem a ronda seguinte.
      if (sinal?.aborted) throw new RespostaParada(escrito);
      conversa.push({ role: 'tool', tool_call_id: chamada.id, content: conteudo });
    }
  }
}

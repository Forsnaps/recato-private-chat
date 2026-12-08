// O ecrã da conversa privada fora da app (22/10/2026): na extensão do browser
// e na página privada.recato.ai. Faz o que a parte nativa da app faz
// (nativo.js): dá a sessão e fecha a chave das respostas à espera deste
// browser (espera.js) com uma chave que o próprio browser cria e não deixa
// copiar (WebCrypto, não exportável, guardada no IndexedDB desta origem).
// Até 19/11/2026 fechava também a cópia da chave do histórico, que saiu.
import { acoesValidas, MENSAGENS_DAS_ACOES } from './acoes.js';
import { aleatorio, b64, de64 } from './bytes.js';

const SESSAO_DO_SEPARADOR = 'privada.sessao';
const LINGUA_DO_SEPARADOR = 'privada.lingua';
const CARREGADOR_DO_SEPARADOR = 'privada.carregador';
const BASE = 'recato-privada';
const LOJA = 'chaves';
const CHAVE = 'dispositivo';

const erro = (codigo) => Object.assign(new Error(codigo), { codigo });

/** O endereço da conta, se for de um Recato verdadeiro: https, recato.ai ou
 *  uma conta *.recato.ai (nunca a própria página privada); senão null. */
export function carteiroValido(endereco) {
  let url;
  try {
    url = new URL(endereco);
  } catch {
    return null;
  }
  const doRecato = url.hostname === 'recato.ai' || url.hostname.endsWith('.recato.ai');
  if (url.protocol !== 'https:' || !doRecato || url.hostname === 'privada.recato.ai' || url.port
      || url.username || url.password) {
    return null;
  }
  return url.origin;
}

/** Para onde leva o «Voltar ao Recato» (pedido do Pedro, 27/10/2026): as
 *  conversas normais da conta de onde a pessoa veio (a raiz da conta abre o
 *  chat). Sem ela — a página aberta sem passar pelo Recato —, o recato.ai,
 *  que leva quem já entrou neste browser para a sua conta. */
export function enderecoDoRecato(carteiro) {
  return `${carteiroValido(carteiro) || 'https://recato.ai'}/`;
}

function aSessao(dados) {
  const carteiro = carteiroValido(dados?.carteiro);
  if (!dados?.sessao || !carteiro) throw erro('sem_sessao');
  return { sessao: dados.sessao, carteiro, prazo: Math.max(0, Math.round(dados.expira - Date.now() / 1000)) };
}

/** Na página web: o Recato manda a sessão na parte da ligação depois do «#»
 *  (que nunca chega a servidor nenhum). Tira-se logo da ligação e fica neste
 *  separador, para recarregar a página. */
export function sessaoDaLigacao(janela = globalThis) {
  const parametros = new URLSearchParams(janela.location.hash.slice(1));
  if (parametros.has('sessao')) {
    janela.history.replaceState(null, '', janela.location.pathname + janela.location.search);
    const dados = {
      sessao: parametros.get('sessao'),
      carteiro: parametros.get('carteiro'),
      expira: Date.now() / 1000 + (Number(parametros.get('prazo')) || 0),
    };
    const sessao = aSessao(dados);
    janela.sessionStorage.setItem(SESSAO_DO_SEPARADOR, JSON.stringify(dados));
    return sessao;
  }
  return aSessao(JSON.parse(janela.sessionStorage.getItem(SESSAO_DO_SEPARADOR) || 'null'));
}

/** A língua da conta no Recato de onde a pessoa veio (por exemplo «pt-PT»),
 *  que vem depois do «#» — na página web com a sessão, na extensão com o
 *  número dela, na app sozinha — e fica neste separador, para recarregar a
 *  página; null se não veio nenhuma. Lê-se antes de a sessão tirar a ligação
 *  (sessaoDaLigacao). */
export function linguaDaLigacao(janela = globalThis) {
  const lingua = new URLSearchParams(janela.location.hash.slice(1)).get('lingua');
  try {
    if (lingua) janela.sessionStorage.setItem(LINGUA_DO_SEPARADOR, lingua);
    return lingua || janela.sessionStorage.getItem(LINGUA_DO_SEPARADOR);
  } catch {
    return lingua;
  }
}

// ── a janela do Recato dentro do site de um programador (29/11/2026) ──
// O carregador que o programador põe no site (carregador.js) abre este ecrã num <iframe>, com o passe depois do «#»
// (sessaoDaLigacao). O passe vale uma hora: antes de acabar, a janela pede outro ao site, que o pede ao servidor do
// programador, que o pede ao Recato com a chave (fs_chat_autonomo, controllers/janela.py) — é o programador quem
// decide quem conversa, e o carteiro não renova passes.

/** As mensagens entre a janela e o site. */
export const MENSAGENS_DA_JANELA = { passe: 'recato-janela:passe', fechar: 'recato-janela:fechar' };
/** Quanto se espera pelo passe novo que se pede ao site (ms). */
export const PRAZO_DO_PASSE_DO_SITE_MS = 20_000;

/** O site onde a janela está: a origem da página que a tem dentro, como o próprio browser a diz
 *  (location.ancestorOrigins, no Chrome e no Safari) ou, no Firefox, pela página que a abriu (document.referrer: o
 *  carregador pede-a com referrerpolicy="origin"). A página aberta sozinha, fora de um site: null. */
export function siteDaJanela(janela = globalThis) {
  if (janela.top === janela.self) return null;
  const antepassados = janela.location.ancestorOrigins;
  if (antepassados?.length) return antepassados[0];
  try {
    const origem = new URL(janela.document.referrer).origin;
    return origem === 'null' ? null : origem;
  } catch {
    return null;
  }
}

/**
 * Um pedido ao *site* onde a janela está (o carregador, carregador.js): manda {...dados, tipo, numero} e devolve a
 * resposta dele. Só vale a resposta do próprio site (a janela de cima, com a origem dele) a este pedido (*numero*). Com
 * *prazoMs* e sem ela ao fim dele, erro *erroDoPrazo* (sem *prazoMs*, espera o que for preciso); com o *sinal* parado
 * (o «Parar» da resposta), erro 'parado'.
 */
export function pedirAoSite(site, tipo, dados, janela = globalThis, { prazoMs, erroDoPrazo = 'sem_resposta',
  sinal = null } = {}) {
  return new Promise((resolve, reject) => {
    if (!site) {
      reject(erro('sem_site'));
      return;
    }
    if (sinal?.aborted) {
      reject(erro('parado'));
      return;
    }
    const numero = b64(aleatorio(12));
    let relogio = null;
    const acabar = () => {
      janela.removeEventListener('message', aoChegar);
      janela.clearTimeout(relogio);
      sinal?.removeEventListener('abort', aoParar);
    };
    function aoChegar(evento) {
      const resposta = evento.data;
      if (evento.source !== janela.parent || evento.origin !== site || resposta?.tipo !== tipo
        || resposta.numero !== numero) return;
      acabar();
      resolve(resposta);
    }
    function aoParar() {
      acabar();
      reject(erro('parado'));
    }
    janela.addEventListener('message', aoChegar);
    if (prazoMs !== undefined) {
      relogio = janela.setTimeout(() => {
        acabar();
        reject(erro(erroDoPrazo));
      }, prazoMs);
    }
    sinal?.addEventListener('abort', aoParar, { once: true });
    janela.parent.postMessage({ ...dados, tipo, numero }, site);
  });
}

/** Um passe novo, pedido ao *site* onde a janela está: {sessao, carteiro, prazo}, como sessaoDaLigacao, e fica neste
 *  separador. */
export async function passeDoSite(site, janela = globalThis, { prazoMs = PRAZO_DO_PASSE_DO_SITE_MS } = {}) {
  const dados = await pedirAoSite(site, MENSAGENS_DA_JANELA.passe, {}, janela, { prazoMs, erroDoPrazo: 'sem_passe' });
  const guardado = { sessao: dados.sessao, carteiro: dados.carteiro,
    expira: Date.now() / 1000 + (Number(dados.prazo) || 0) };
  const sessao = aSessao(guardado);
  janela.sessionStorage.setItem(SESSAO_DO_SEPARADOR, JSON.stringify(guardado));
  return sessao;
}

// ── as ações da app (acoes.js, 30/11/2026) ──
// A janela pede ao carregador a lista das ações que a app oferece e, quando o modelo pede uma (e a pessoa diz que sim,
// se ela muda dados), pede-lhe que a faça na página da app.

/** A versão do carregador que abriu esta janela (acoes.js, VERSAO_DO_CARREGADOR), que vem depois do «#» e fica neste
 *  separador, para recarregar a página; 1 se não veio nenhuma (um carregador de antes de 05/12/2026). Uma ligação com
 *  o passe e sem versão é de um carregador antigo, mesmo que o separador tenha guardado outra. Lê-se antes de a sessão
 *  tirar a ligação (sessaoDaLigacao). */
export function carregadorDaLigacao(janela = globalThis) {
  const parametros = new URLSearchParams((janela.location?.hash || '').slice(1));
  const naLigacao = Number(parametros.get('carregador')) || 1;
  try {
    if (parametros.has('sessao')) {
      janela.sessionStorage.setItem(CARREGADOR_DO_SEPARADOR, String(naLigacao));
      return naLigacao;
    }
    return Number(janela.sessionStorage.getItem(CARREGADOR_DO_SEPARADOR)) || naLigacao;
  } catch {
    return naLigacao;
  }
}

/** Quanto se espera pela lista das ações de um carregador sem versão (ms): pode ser de antes das ações, que não
 *  responde, e a janela fica sem elas. Um com versão responde sempre, e por ele espera-se sem prazo (D7,
 *  05/12/2026). */
export const PRAZO_DA_LISTA_DAS_ACOES_MS = 3_000;

/** As ações que a app onde a janela está oferece (acoesValidas); null se o carregador não respondeu. Com *comVersao*
 *  (um carregador que responde sempre à lista: carregadorDaLigacao), espera-se o que for preciso — a página da app
 *  pode estar ocupada — até ao *sinal* (o «Parar»); sem ela, *prazoMs*. */
export async function acoesDoSite(site, janela = globalThis, { comVersao = false, sinal = null,
  prazoMs = PRAZO_DA_LISTA_DAS_ACOES_MS } = {}) {
  try {
    const resposta = await pedirAoSite(site, MENSAGENS_DAS_ACOES.lista, {}, janela,
      comVersao ? { sinal } : { prazoMs, sinal });
    return acoesValidas(resposta.acoes);
  } catch {
    return null;
  }
}

/** Pede ao carregador que faça a ação *nome* com os *argumentos* (*confirmada*: a pessoa disse que sim): a resposta
 *  dele ({ok, resultado, tamanho} ou {ok: false, erro}, fazerAcao em acoes.js), ou {ok: false, erro: 'sem_resposta'}
 *  se não houver a quem pedir. Espera o tempo que a app levar, sem prazo (30/11/2026: há ações que levam mais de um
 *  minuto); com o *sinal* parado (o «Parar»), erro 'parado'. */
export async function fazerNoSite(site, nome, argumentos, { confirmada = false, sinal = null } = {}, janela = globalThis) {
  try {
    return await pedirAoSite(site, MENSAGENS_DAS_ACOES.acao, { nome, argumentos, confirmada: confirmada === true },
      janela, { sinal });
  } catch (e) {
    if (e?.codigo === 'parado') throw e;
    return { ok: false, erro: 'sem_resposta' };
  }
}

/** Diz ao *site* onde a janela está que aconteceu *tipo*: 'fechar' (o «×» do topo fecha o painel). */
export function avisarOSite(site, tipo, janela = globalThis) {
  if (site && MENSAGENS_DA_JANELA[tipo] && janela.parent !== janela) {
    janela.parent.postMessage({ tipo: MENSAGENS_DA_JANELA[tipo] }, site);
  }
}

/** Na extensão: o fundo da extensão guardou a sessão (vinda do Recato) com um
 *  número, que vem na ligação do separador (seguido da língua, se veio:
 *  «#<número>&lingua=pt-PT»). */
export async function sessaoDaExtensao(api, janela = globalThis) {
  const numero = janela.location.hash.slice(1).split('&')[0];
  const guardada = numero ? (await api.storage.session.get(numero))[numero] : null;
  return aSessao(guardada);
}

/** As chaves guardadas no IndexedDB desta origem, e as respostas à espera
 *  (espera.js), já cifradas. Também dentro da app. */
export function armazemIndexedDB(indexedDB = globalThis.indexedDB) {
  const abrirBase = () => new Promise((resolve, reject) => {
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
  const naLoja = async (modo, fazer) => {
    const base = await abrirBase();
    try {
      return await new Promise((resolve, reject) => {
        const pedido = fazer(base.transaction(LOJA, modo).objectStore(LOJA));
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      });
    } finally {
      base.close();
    }
  };
  return {
    ler: (nome) => naLoja('readonly', (loja) => loja.get(nome)),
    gravar: (nome, valor) => naLoja('readwrite', (loja) => loja.put(valor, nome)),
    apagar: (nome) => naLoja('readwrite', (loja) => loja.delete(nome)),
    nomes: async () => (await naLoja('readonly', (loja) => loja.getAllKeys())).map(String),
  };
}

/** A chave deste browser: AES-256 criada aqui e NÃO exportável — o browser
 *  usa-a, mas nem este código a consegue tirar de lá. Fecha e abre a chave
 *  das respostas à espera (o mesmo formato da app: IV e bytes fechados, em
 *  base64). */
export function criarChaveDoNavegador(armazem = armazemIndexedDB()) {
  async function chave(criar) {
    let guardada = await armazem.ler(CHAVE);
    if (!guardada && criar) {
      guardada = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await armazem.gravar(CHAVE, guardada);
    }
    return guardada;
  }
  return {
    async fechar(bytes) {
      const iv = aleatorio(12);
      const fechado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chave(true), bytes));
      const tudo = new Uint8Array(iv.length + fechado.length);
      tudo.set(iv);
      tudo.set(fechado, iv.length);
      return b64(tudo);
    },
    async abrir(texto) {
      const guardada = await chave(false);
      if (!guardada) throw erro('sem_chave');
      const tudo = de64(texto);
      return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: tudo.slice(0, 12) }, guardada,
        tudo.slice(12)));
    },
  };
}

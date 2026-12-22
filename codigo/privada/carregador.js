// O carregador da janela do Recato (29/11/2026, a janela do Recato dentro da app de um programador). É a linha que o
// programador cola na app — janela.js, compilado à parte do ecrã:
//
//   <script src="https://janela.recato.ai/janela.js" data-passe="/recato/passe" data-botao="#assistente" async></script>
//
// Ao abrir, pede o passe ao servidor da app (data-passe: um endereço da própria app, que conhece a pessoa pelo cookie
// dela e pede o passe ao Recato com a chave secreta — fs_chat_autonomo, controllers/janela.py) e abre o ecrã da
// conversa privada num <iframe> de janela.recato.ai, com o passe depois do «#». A chave nunca chega ao browser.
// Quando o passe está a acabar, a janela pede outro (navegador.js, passeDoSite) e o carregador volta a pedi-lo à app.
//
// Onde abre (30/11/2026, decisão do Pedro: «o lugar default do botão seja o que está atualmente na forsnaps»; desenho
// «Como na Forsnaps» do K3.1):
// - com data-botao (o botão da barra da app, que o programador põe e desenha), carregar nesse botão abre um painel à
//   direita, por baixo da barra dele, como o Recato na Forsnaps; no telemóvel, o ecrã todo por baixo da barra;
// - sem ele, um botão redondo no canto (data-cor, a cor dele; data-posicao="esquerda", do lado esquerdo).
//
// Tudo numa Shadow DOM fechada: o CSS da app não lhe chega e o daqui não sai. data-lingua: «pt» ou «en» (sem ele, a
// da página).
//
// Os nomes em inglês, para os programadores de fora (29/11/2026, pedido do Pedro), valem o mesmo: data-pass,
// data-button, data-language, data-color e data-position="left". A app recebe a língua nos dois nomes ({lingua,
// language}) e pode devolver o passe com os nomes portugueses ({sessao, carteiro, prazo, lingua}) ou com os ingleses
// ({session, server, expires_in, language}), como o Recato os dá em /fs_chat/janela/passe e em /fs_chat/widget/pass.
//
// As ações da app (30/11/2026, acoes.js): o que a página da app puser em window.RecatoAcoes (ou window.RecatoActions)
// lê-se quando a janela pede a lista — antes ou depois de o carregador chegar, e a app pode trocá-las quando quiser —
// e cada ação faz-se aqui, na página da app, com a sessão de quem lá está.
import { acoesDaPagina, fazerAcao, MENSAGENS_DAS_ACOES, VERSAO_DO_CARREGADOR } from './acoes.js';
import { corPorCima, corValida } from './aspeto.js';

/** O texto do painel (TEXTOS_DO_CARREGADOR) quando o passe falha (*erro*, de pedirPasse): no 402 a conta não tem
 *  saldo, e diz-se (03/12/2026); no 403 «setor» o Recato completo não existe naquela conta (07/12/2026); qualquer
 *  outra falha é a geral. */
export const textoDaFalhaDoPasse = (erro) => {
  if (erro?.status === 402) return 'sem_saldo';
  if (erro?.status === 403 && (erro?.motivo === 'setor' || erro?.motivo === 'sector')) return 'sem_setor';
  return 'erro';
};

/** As mensagens que a janela manda ao site (navegador.js, MENSAGENS_DA_JANELA). */
export const MENSAGEM_DO_PASSE = 'recato-janela:passe';
export const MENSAGEM_DE_FECHAR = 'recato-janela:fechar';

export const TEXTOS_DO_CARREGADOR = {
  abrir: ['Abrir o assistente', 'Open the assistant'],
  fechar: ['Fechar o assistente', 'Close the assistant'],
  titulo: ['Assistente', 'Assistant'],
  a_abrir: ['A abrir o assistente…', 'Opening the assistant…'],
  erro: ['Não foi possível abrir o assistente.', 'Could not open the assistant.'],
  // O passe recusado com 402 (03/12/2026, o Pedro: a janela diz porque não está disponível): no Recato completo, a
  // conta da app não tem saldo para a conta de um cliente novo. O mesmo texto da janela (textos.js); «a» e «conta»
  // sempre juntos ( ).
  sem_saldo: ['O assistente não está disponível: a conta não tem saldo.',
              'The assistant isn\'t available: the account has no balance left.'],
  // O passe recusado com 403 «setor» (07/12/2026, «sim» do Pedro: a janela diz porquê): o Recato completo só
  // existe nas contas dos particulares (desde 22/12/2026, decisão do Pedro) e nas do setor Programação, e o site
  // pode estar configurado para ele numa conta de outro setor. As mesmas palavras da página /window.
  sem_setor: ['O assistente não está disponível: o Recato completo só existe nas contas dos particulares e nas do '
              + 'setor Programação.',
              'The assistant isn\'t available: the full Recato only exists in individuals\' accounts and in '
              + 'accounts in the Programming sector.'],
};

/** O desenho do botão do canto e do painel («Como na Forsnaps», do K3.1, 30/11/2026). A cor do botão vem no anfitrião
 *  (--cor e --sobre-cor); no modo «barra» (.na-barra), o fundo da barra da app em --recato-topo (topoDaBarra). */
export const CSS_DO_CARREGADOR = `
:host {
  --cor: #161616;
  --sobre-cor: #ffffff;
  --recato-topo: 0px;
}

.janela-recato,
.janela-recato * {
  box-sizing: border-box;
}

.janela-recato {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2147483647;
  width: 56px;
  height: 56px;
  color: #d0d0cc;
  font: 16px/1.45 system-ui, sans-serif;
  color-scheme: dark;
}

.janela-recato.esquerda {
  right: auto;
  left: 24px;
}

/* Na barra, o elemento de topo é apenas uma âncora sem área clicável.
   O painel é posicionado em relação ao ecrã, nunca sobre a barra medida. */
.janela-recato.na-barra,
.janela-recato.na-barra.esquerda {
  top: 0;
  right: 0;
  bottom: auto;
  left: auto;
  width: 0;
  height: 0;
}

.botao {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--cor);
  color: var(--sobre-cor);
  box-shadow: 0 5px 18px rgba(0, 0, 0, .24), 0 1px 4px rgba(0, 0, 0, .18);
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 140ms ease, box-shadow 140ms ease;
}

.botao svg {
  display: block;
}

.botao .fechar,
.botao[aria-expanded="true"] .conversa {
  display: none;
}

.botao[aria-expanded="true"] .fechar {
  display: block;
}

.botao:active {
  transform: scale(.96);
}

.botao:focus-visible {
  outline: 3px solid #ffffff;
  outline-offset: 3px;
  box-shadow: 0 0 0 6px #151515, 0 5px 18px rgba(0, 0, 0, .24);
}

.painel {
  position: absolute;
  right: 0;
  bottom: calc(100% + 12px);
  display: flex;
  width: min(400px, calc(100vw - 32px));
  height: min(640px, calc(100vh - 120px));
  height: min(640px, calc(100dvh - 120px));
  max-height: calc(100vh - 120px);
  max-height: calc(100dvh - 120px);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, .16);
  border-radius: 18px;
  background: #0c0c0c;
  box-shadow: 0 24px 64px rgba(20, 27, 60, .24),
              0 4px 16px rgba(20, 27, 60, .10);
  transform: translateY(8px) scale(.98);
  transform-origin: bottom right;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
  transition: opacity 140ms ease-in, transform 140ms ease-in,
              visibility 0s linear 140ms;
}

.esquerda .painel {
  right: auto;
  left: 0;
  transform-origin: bottom left;
}

/* O cartão da Forsnaps: à direita, por baixo da barra e sobre a app. */
.janela-recato.na-barra .painel {
  position: fixed;
  top: calc(var(--recato-topo, 0px) + 12px);
  right: 16px;
  bottom: 16px;
  left: auto;
  width: 440px;
  min-width: 360px;
  max-width: min(640px, calc(100vw - 32px));
  height: auto;
  max-height: none;
  border: 1px solid rgba(255, 255, 255, .16);
  border-radius: 18px;
  transform: translateX(12px) scale(.98);
  transform-origin: top right;
}

.botao[aria-expanded="true"] + .painel,
.janela-recato.aberta .painel {
  transform: none;
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
  transition: opacity 180ms ease-out, transform 180ms ease-out,
              visibility 0s;
}

.painel iframe {
  display: block;
  flex: 1;
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 0;
  background: #0c0c0c;
}

.painel iframe:focus-visible {
  outline: 2px solid #f3f3f0;
  outline-offset: -2px;
}

.a-abrir iframe,
.erro iframe {
  display: none;
}

.mensagem-painel {
  width: 100%;
  max-width: 300px;
  margin: auto;
  padding: 24px;
  color: #d0d0cc;
  text-align: center;
  overflow-wrap: anywhere;
}

.mensagem-painel p {
  margin: 12px 0 0;
}

.espera {
  display: block;
  width: 24px;
  height: 24px;
  margin: 0 auto;
  border: 2px solid #3a3a3a;
  border-top-color: #f3f3f0;
  border-radius: 50%;
  animation: recato-girar 700ms linear infinite;
}

.painel.erro {
  border-color: rgba(255, 155, 138, .45);
}

.painel.erro .mensagem-painel {
  color: #ff9b8a;
}

.painel.erro .mensagem-painel p {
  margin-top: 0;
}

@keyframes recato-girar {
  to { transform: rotate(360deg); }
}

@media (max-width: 640px) {
  .janela-recato:not(.na-barra) {
    right: max(16px, env(safe-area-inset-right));
    bottom: max(16px, env(safe-area-inset-bottom));
  }

  .janela-recato:not(.na-barra).esquerda {
    right: auto;
    left: max(16px, env(safe-area-inset-left));
  }

  .janela-recato:not(.na-barra) .botao[aria-expanded="true"] {
    display: none;
  }

  .janela-recato:not(.na-barra) .painel {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    max-width: none;
    max-height: none;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    transform: translateY(12px);
  }

  .janela-recato:not(.na-barra).aberta .painel {
    transform: none;
  }

  /* Ecrã inteiro apenas abaixo da barra: esta continua visível e utilizável. */
  .janela-recato.na-barra .painel {
    top: var(--recato-topo, 0px);
    right: 0;
    bottom: 0;
    left: 0;
    width: auto;
    min-width: 0;
    max-width: none;
    height: auto;
    max-height: none;
    border: 0;
    border-top: 1px solid rgba(127, 127, 127, .35);
    border-radius: 0;
    box-shadow: none;
    transform: translateY(16px);
    transform-origin: bottom center;
  }

  .janela-recato.na-barra.aberta .painel {
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .botao,
  .painel {
    transition: none;
  }

  .espera {
    animation: none;
  }
}
`;

/** O ícone do botão: o balão da conversa (fechado) e o «×» (aberto). */
const ICONE = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<g class="conversa">'
  + '<path d="M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z"/>'
  + '<path d="M8 9h8M8 13h5"/>'
  + '</g>'
  + '<g class="fechar">'
  + '<path d="M7 7l10 10M17 7 7 17"/>'
  + '</g>'
  + '</svg>';

/** O que vem no <script> do carregador, com os nomes portugueses ou os ingleses: {origem, passe, pt, cor, esquerda,
 *  botao} (*botao*: o seletor do botão da barra da app, ou ''), ou null sem o endereço do passe (ou com um endereço
 *  de outro site: o passe pede-se ao próprio site, com o cookie de quem lá está). */
export function lerConfiguracao(script, documento) {
  const dados = script?.dataset || {};
  const enderecoDoPasse = dados.passe || dados.pass;
  if (!script?.src || !enderecoDoPasse) return null;
  let origem;
  let passe;
  try {
    origem = new URL(script.src).origin;
    passe = new URL(enderecoDoPasse, documento.baseURI);
    if (passe.origin !== new URL(documento.baseURI).origin) return null;
  } catch {
    return null;
  }
  const lingua = dados.lingua || dados.language || documento.documentElement?.lang || globalThis.navigator?.language
    || 'pt';
  return { origem, passe: passe.href, pt: /^pt\b/i.test(lingua), cor: corValida(dados.cor || dados.color),
    esquerda: dados.posicao === 'esquerda' || dados.position === 'left',
    botao: String(dados.botao || dados.button || '').trim() };
}

/** O endereço da janela, com o passe depois do «#» (essa parte nunca chega a servidor nenhum) e a versão deste
 *  carregador (D7, 05/12/2026): com ela, a janela sabe que ele responde sempre à lista das ações e pergunta-lha antes de
 *  cada resposta, sem prazo (navegador.js, carregadorDaLigacao). */
export function enderecoDaJanela(origem, passe) {
  const parametros = new URLSearchParams({ sessao: passe.sessao, carteiro: passe.carteiro, prazo: String(passe.prazo) });
  if (passe.lingua) parametros.set('lingua', passe.lingua);
  parametros.set('carregador', String(VERSAO_DO_CARREGADOR));
  return `${origem}/#${parametros}`;
}

/** O endereço de entrada do Recato completo (01/12/2026, fs_chat_autonomo, janela_completa.py), se *valor* for um:
 *  https, ou http no próprio computador do programador (localhost), para ele ensaiar. */
export function entradaValida(valor) {
  if (typeof valor !== 'string') return '';
  try {
    const url = new URL(valor);
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    return url.protocol === 'https:' || (url.protocol === 'http:' && local) ? url.href : '';
  } catch {
    return '';
  }
}

/** Um passe pedido ao servidor do site (*endereco*): {sessao, carteiro, prazo, lingua}, venha ele com os nomes
 *  portugueses ou com os ingleses ({session, server, expires_in, language}); ou, no Recato completo
 *  (01/12/2026), {entrada, lingua} ({entry, language}): o endereço onde a pessoa entra na conta. Erro se a resposta
 *  não trouxer nenhum; com o *status* do HTTP se o site recusou (402: a conta não tem saldo). */
export async function pedirPasse(endereco, lingua, pedir = (...argumentos) => fetch(...argumentos)) {
  const resposta = await pedir(endereco, {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lingua, language: lingua }),
  });
  if (!resposta.ok) {
    // O corpo da recusa, quando o site o manda em JSON (403 {"erro": "setor"} no Recato completo fora das contas
    // do setor Programação, 07/12/2026): a janela diz o motivo em vez do texto geral.
    let motivo;
    try {
      const corpo = await resposta.json();
      motivo = corpo?.erro ?? corpo?.error;
    } catch {
      motivo = undefined;
    }
    throw Object.assign(new Error(`passe: HTTP ${resposta.status}`),
                        { status: resposta.status, ...(typeof motivo === 'string' ? { motivo } : {}) });
  }
  const dados = (await resposta.json()) || {};
  const entrada = entradaValida(dados.entrada ?? dados.entry);
  const linguaDaEntrada = dados.lingua ?? dados.language;
  if (entrada) return { entrada, ...(typeof linguaDaEntrada === 'string' ? { lingua: linguaDaEntrada } : {}) };
  const sessao = dados.sessao ?? dados.session;
  const carteiro = dados.carteiro ?? dados.server;
  const prazo = Number(dados.prazo ?? dados.expires_in);
  const linguaDoPasse = dados.lingua ?? dados.language;
  if (typeof sessao !== 'string' || typeof carteiro !== 'string' || !(prazo > 0)) {
    throw new Error('passe: a resposta não traz um passe');
  }
  return { sessao, carteiro, prazo, ...(typeof linguaDoPasse === 'string' ? { lingua: linguaDoPasse } : {}) };
}

/** O que o carregador faz a uma mensagem (*evento*) da janela que abriu (*iframe*, da *origem* da janela):
 *  «fechar» fecha o painel; «passe» pede um passe novo ao site (*passeNovo*) e manda-o à janela, com o número do
 *  pedido dela; «ações» manda-lhe as ações que a página da app oferece (*acoes()*, acoesDaPagina) e «ação» faz uma
 *  delas na página (fazerAcao) e manda-lhe o resultado (acoes.js, 30/11/2026). As mensagens de outras janelas, ou de
 *  outras origens, não contam: false. */
export async function aMensagemDaJanela(evento, { iframe, origem, fechar, passeNovo, acoes = () => acoesDaPagina(null) }) {
  if (!iframe || evento.source !== iframe.contentWindow || evento.origin !== origem) return false;
  const dados = evento.data || {};
  if (dados.tipo === MENSAGEM_DE_FECHAR) {
    fechar();
    return true;
  }
  // O que a página da app pôs nas ações pode rebentar ao ler-se (um objeto estranho): fica sem ações, sem rebentar aqui.
  const lerAcoes = () => {
    try {
      return acoes();
    } catch {
      return acoesDaPagina(null);
    }
  };
  if (dados.tipo === MENSAGENS_DAS_ACOES.lista) {
    iframe.contentWindow?.postMessage({ tipo: dados.tipo, numero: dados.numero, acoes: lerAcoes().lista }, origem);
    return true;
  }
  if (dados.tipo === MENSAGENS_DAS_ACOES.acao) {
    const resposta = await fazerAcao(lerAcoes(), dados);
    // A janela pode ter saído entretanto (a página trocou-a): fica sem resposta, e o modelo sabe que a app não
    // respondeu.
    iframe.contentWindow?.postMessage({ tipo: dados.tipo, numero: dados.numero, ...resposta }, origem);
    return true;
  }
  if (dados.tipo !== MENSAGEM_DO_PASSE) return false;
  try {
    const passe = await passeNovo();
    iframe.contentWindow.postMessage({ tipo: MENSAGEM_DO_PASSE, numero: dados.numero, ...passe }, origem);
  } catch {
    // Sem passe novo, a janela espera e, acabado o que tinha, diz que não abre (recarregar a página resolve).
  }
  return true;
}

/** Onde acaba a barra de cima da app, em px a contar do topo do ecrã: o fundo do <header>/<nav> que tem o *botao* da
 *  app (o do data-botao), ou o do próprio botão. É aí que começa o painel no modo «barra». */
export function topoDaBarra(botao) {
  const barra = botao.closest?.('header, nav') || botao;
  return Math.max(0, Math.ceil(barra.getBoundingClientRect().bottom));
}

/** O botão da app (o do *seletor*, data-botao) onde foi o clique (*evento*), ou null. Procura-se no caminho todo do
 *  clique: conta o clique no ícone dentro do botão e num botão dentro de um componente da app com Shadow DOM. */
export function botaoDoClique(evento, seletor) {
  const caminho = evento.composedPath?.() || [];
  return caminho.find((no) => typeof no?.matches === 'function' && no.matches(seletor)) || null;
}

/** O botão e o painel na app: {abrir, fechar}, ou null sem configuração (diz porquê na consola). Com data-botao, o
 *  botão é o da barra da app, mesmo que ela o desenhe mais tarde, e o painel abre à direita, por baixo dela
 *  («na-barra»); sem ele (ou se não for um seletor CSS), o botão é o do canto. */
export function criarCarregador({ janela = globalThis, documento = globalThis.document, script, pedir } = {}) {
  const config = lerConfiguracao(script, documento);
  if (!config) {
    janela.console?.warn?.('Recato: o carregador da janela precisa de data-passe, um endereço da própria app '
      + '(the widget loader needs data-pass, an address on the same app).');
    return null;
  }
  const t = (chave) => TEXTOS_DO_CARREGADOR[chave][config.pt ? 0 : 1];
  const lingua = config.pt ? 'pt-PT' : 'en-GB';
  const anfitriao = documento.createElement('div');
  anfitriao.setAttribute('data-recato-janela', '');
  anfitriao.style.setProperty('--cor', config.cor);
  anfitriao.style.setProperty('--sobre-cor', corPorCima(config.cor));
  const raiz = anfitriao.attachShadow({ mode: 'closed' });
  raiz.innerHTML = `<style>${CSS_DO_CARREGADOR}</style>`
    + `<div class="janela-recato${config.esquerda ? ' esquerda' : ''}">`
    + `<button type="button" class="botao" aria-expanded="false" aria-controls="painel-recato">${ICONE}</button>`
    + '<section class="painel" id="painel-recato" role="dialog"></section></div>';
  const caixa = raiz.querySelector('.janela-recato');
  const botao = raiz.querySelector('.botao');
  const painel = raiz.querySelector('.painel');
  botao.setAttribute('aria-label', t('abrir'));
  painel.setAttribute('aria-label', t('titulo'));
  let iframe = null;
  /** A origem da janela aberta: a da página da conversa privada, ou a da conta, no Recato completo. */
  let origemDaJanela = config.origem;
  let aCarregar = false;
  let aberto = false;
  /** O modo «barra»: abre-se pelo botão da app (data-botao), e não pelo do canto. */
  let naBarra = false;
  /** O último botão da app em que se carregou. */
  let botaoDaApp = null;

  /** O botão da app de onde se mede a barra e para onde volta o foco: o último em que se carregou, se ainda lá estiver
   *  (as apps de uma só página trocam a barra), ou o primeiro que houver. */
  const botaoDaBarra = () => (botaoDaApp?.isConnected ? botaoDaApp : documento.querySelector(config.botao));

  const medirBarra = () => {
    const alvo = naBarra ? botaoDaBarra() : null;
    if (alvo) anfitriao.style.setProperty('--recato-topo', `${topoDaBarra(alvo)}px`);
  };

  /** Com o painel aberto, a barra pode mexer-se (a página rola, o ecrã muda de tamanho): mede-se outra vez, uma vez
   *  por imagem. */
  let medicao = 0;
  const medirDepois = () => {
    if (!aberto || medicao) return;
    medicao = janela.requestAnimationFrame(() => {
      medicao = 0;
      medirBarra();
    });
  };

  /** O painel a abrir («a-abrir»), com o erro («erro»), ou com a janela (null). */
  function mensagem(classe, texto) {
    painel.classList.remove('a-abrir', 'erro');
    painel.querySelector('.mensagem-painel')?.remove();
    if (!classe) return;
    painel.classList.add(classe);
    const caixaDaMensagem = documento.createElement('div');
    caixaDaMensagem.className = 'mensagem-painel';
    caixaDaMensagem.setAttribute('role', classe === 'erro' ? 'alert' : 'status');
    if (classe === 'a-abrir') {
      const espera = documento.createElement('span');
      espera.className = 'espera';
      espera.setAttribute('aria-hidden', 'true');
      caixaDaMensagem.append(espera);
    }
    const frase = documento.createElement('p');
    frase.textContent = texto;
    caixaDaMensagem.append(frase);
    painel.prepend(caixaDaMensagem);
  }

  async function carregar() {
    aCarregar = true;
    mensagem('a-abrir', t('a_abrir'));
    try {
      const passe = await pedirPasse(config.passe, lingua, pedir);
      iframe = documento.createElement('iframe');
      iframe.title = t('titulo');
      // A janela confere o site onde está; no Firefox, pela origem que o pedido do iframe leva.
      iframe.referrerPolicy = 'origin';
      iframe.addEventListener('load', () => {
        mensagem(null);
        if (aberto) iframe?.focus({ preventScroll: true });
      }, { once: true });
      if (passe.entrada) {
        // O Recato completo: a conta, com o ditado e o copiar a funcionar dentro do iframe.
        origemDaJanela = new URL(passe.entrada).origin;
        iframe.allow = 'microphone; clipboard-write';
        iframe.src = passe.entrada;
      } else {
        origemDaJanela = config.origem;
        iframe.src = enderecoDaJanela(config.origem, passe);
      }
      painel.append(iframe);
    } catch (e) {
      iframe?.remove();
      iframe = null;
      // O 402 do passe (fs_chat_autonomo, controllers/janela.py) é a conta sem saldo: diz-se, como na janela.
      mensagem('erro', t(textoDaFalhaDoPasse(e)));
    } finally {
      aCarregar = false;
    }
  }

  /** O estado no botão que abre: nos da app (data-botao) ou no do canto. */
  function marcarBotao() {
    if (naBarra) {
      for (const botaoDaPagina of documento.querySelectorAll(config.botao)) {
        botaoDaPagina.setAttribute('aria-expanded', String(aberto));
      }
      return;
    }
    botao.setAttribute('aria-expanded', String(aberto));
    botao.setAttribute('aria-label', t(aberto ? 'fechar' : 'abrir'));
  }

  function abrir() {
    if (aberto) return;
    medirBarra();
    aberto = true;
    caixa.classList.add('aberta');
    marcarBotao();
    if (!iframe && !aCarregar) carregar();
    iframe?.focus({ preventScroll: true });
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    caixa.classList.remove('aberta');
    marcarBotao();
    (naBarra ? botaoDaBarra() : botao)?.focus({ preventScroll: true });
  }

  const alternar = () => (aberto ? fechar() : abrir());
  botao.addEventListener('click', alternar);
  janela.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || !aberto) return;
    evento.preventDefault();
    fechar();
  }, true);
  // As ações da app, lidas da página de cada vez que a janela as pede; o que não serve diz-se uma vez na consola.
  const avisados = new Set();
  const avisar = (texto) => {
    if (avisados.has(texto)) return;
    avisados.add(texto);
    janela.console?.warn?.(`Recato: ${texto}`);
  };
  const acoes = () => acoesDaPagina(janela.RecatoAcoes ?? janela.RecatoActions, avisar);
  // Só a janela que este carregador abriu, com a origem dela.
  janela.addEventListener('message', (evento) => aMensagemDaJanela(evento, {
    iframe, origem: origemDaJanela, fechar, passeNovo: () => pedirPasse(config.passe, lingua, pedir), acoes,
  }));
  const por = () => {
    if (config.botao) {
      try {
        documento.querySelector(config.botao);
        naBarra = true;
      } catch {
        janela.console?.warn?.(`Recato: o data-botao «${config.botao}» não é um seletor CSS; fica o botão no canto `
          + `(data-button «${config.botao}» is not a CSS selector; using the corner button).`);
      }
    }
    if (naBarra) {
      // O data-posicao é só do botão do canto: na barra, o painel abre sempre à direita, como na Forsnaps.
      caixa.classList.add('na-barra');
      caixa.classList.remove('esquerda');
      botao.remove();
      marcarBotao();
      // O clique conta em toda a página, e não só no botão que lá está agora: a app pode desenhar a barra depois do
      // carregador, ou trocá-la (as apps de uma só página). Na captura, antes dos cliques da própria app.
      documento.addEventListener('click', (evento) => {
        const alvo = botaoDoClique(evento, config.botao);
        if (!alvo) return;
        botaoDaApp = alvo;
        alternar();
      }, true);
      janela.addEventListener('resize', medirDepois);
      janela.addEventListener('scroll', medirDepois, { capture: true, passive: true });
    }
    documento.body.append(anfitriao);
  };
  if (documento.body) por();
  else documento.addEventListener('DOMContentLoaded', por, { once: true });
  return { abrir, fechar };
}

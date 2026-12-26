// Conversa privada do Recato (fase 2, 22/10/2026).
//
// Este ecrã vem DENTRO da app instalada e da extensão do browser, e é também
// a página privada.recato.ai — os mesmos ficheiros, publicados, nos três
// sítios (plataforma.js): é este código, e só ele, que vê o texto. O texto sai daqui cifrado para a caixa-forte da
// Privatemode — o SDK verifica antes, pela atestação, que do outro lado está
// o código publicado — e o servidor do Recato só faz de carteiro: troca a
// sessão pela chave da API e passa bytes cifrados (fs_chat_autonomo,
// controllers/privada.py). O consumo de tokens também chega cifrado: é este
// código que o diz ao servidor, para o saldo.
//
// Quando o próprio código deste ecrã falha (04/11/2026), diz ao servidor onde
// e de que tipo foi o erro, e a versão do ecrã, para se corrigir — nunca a
// mensagem do erro nem nada da conversa (falhas.js).
//
// Nada desta conversa fica guardado (19/11/2026, pedido do Pedro: «A conversa
// privada não deve conseguir nunca ser gravada»): vive em memória enquanto o
// ecrã está aberto. De 22/10 a 19/11/2026 havia um histórico cifrado, à
// escolha da pessoa (historico.js e cofre.js), que saiu; o que ele deixou
// neste aparelho apaga-se ao abrir (esquecerOHistorico).
//
// Fechar o ecrã a meio de uma resposta não a interrompe (28/10/2026, pedido do
// Pedro): o servidor continua a recebê-la, cifrada, e quem volta a este
// browser (ou telemóvel) tem-na lá (espera.js e oae.js).
//
// O modelo (só o GLM-5.3 da Privatemode), o nível de pensamento e as rondas
// da pesquisa na web estão em pesquisa.js: cada pesquisa que o modelo pede só
// sai daqui depois de a pessoa a confirmar, e só sai o que ela vê: a frase, com
// o site ou a data a que se limita (ou, para abrir uma página, o endereço dela
// e as palavras a procurar lá).
//
// Os ficheiros (27/10/2026, decisão do Pedro: «mesmo código»): Word, Excel,
// PowerPoint, PDF, CSV e texto, feitos neste ecrã pelo mesmo código Python do
// chat do Recato, a correr no Pyodide (python.js).
// Cada ficheiro guarda a sua fonte com a conversa e volta a fazer-se quando
// se descarrega.
//
// Os documentos anexados (27/10/2026, decisão do Pedro): PDF, Word, Excel,
// PowerPoint e texto, lidos e editados neste ecrã pelo mesmo código do chat
// (anexos.js); o texto deles vai com a mensagem à caixa-forte, e os
// originais ficam em memória (e com uma resposta à espera, se o aparelho
// tiver espaço para eles).
import { PrivatemodeAI } from 'privatemode-ai';

import {
  bocadoDoResultado, ferramentasDaJanela, LER_RESULTADO_DA_APP, linhasDosArgumentos, notaDasAcoes, PREFIXO_DAS_ACOES,
  regrasDasAcoes, resultadoDaAcao, resumoDosArgumentos, semNotaDasAcoes,
} from './acoes.js';
import {
  comOsAnexos, deBase64, eDocumento, fazerFichas, ferramentaDosAnexos, ficheirosParaLer, HISTORICO,
  LIMITES_DOS_ANEXOS, lerAnexos, lerAsPaginas, MAX_TOKENS_DAS_FICHAS, orcamentoDoHistorico, originaisParaGuardar,
  REGRA_DAS_FICHAS, temFichas, textoDosAnexos, textoParaProcurar,
} from './anexos.js';
import { aVista } from './a_vista.js';
import { chaveDoSemSaldo, corPorCima, corValida, siteAutorizado } from './aspeto.js';
import { b64, de64 } from './bytes.js';
import {
  comAsPorLerNoFim, criarEsperas, criarRegisto, fluxoGuardado, quandoAVista, semAsPorLer,
} from './espera.js';
import { avisos, eDaRede } from './falhas.js';
import { REGRAS_DOS_FICHEIROS } from './ficheiros.js';
import { descreverAsDeFora, paraOModelo, prepararImagem, PROMPT_DESCREVER } from './imagens.js';
import { comALinhaDaLingua, linhaDaLingua } from './lingua.js';
import { desenharPaginas } from './paginas.js';
import { armazemIndexedDB, enderecoDoRecato, linguaDaLigacao } from './navegador.js';
import {
  aceitarOsResultados, blocoDaData, comTentativas, confirmacaoDaConversa, conhecerEnderecos, desistiuEmBaixo, eSaldoEmUso,
  esperarComSinal, lerFluxo, MODELO, MODELO_DAS_IMAGENS, nivelDa, NIVEL_ALTO, NIVEL_BAIXO, NIVEL_MAXIMO, NIVEL_POR_OMISSAO, pedidoAoModelo,
  REGRA_DE_LINGUA, REGRAS_DA_PESQUISA, responder, RespostaParada, RespostaSemSaldo, SEM_PRAZO_MS,
} from './pesquisa.js';
import { criarPlataforma } from './plataforma.js';
import { criarPython } from './python.js';
import { criarServidor } from './servidor.js';
import { escFechaAJanela, teclaDaCaixa } from './teclas.js';
import { formatar } from './texto.js';
import { TEXTOS, TEXTOS_DA_JANELA, TEXTOS_DO_BROWSER } from './textos.js';

// Os erros deste ecrã que ninguém apanhar, desde já: saem quando houver sessão (arrancar).
avisos.escutar();

// Impressão SHA-256 do privatemode.wasm, posta pela compilação
// (scripts/construir_privada.mjs): o SDK recusa outro ficheiro.
/* global __WASM_SHA256__ */
const WASM_SHA256 = __WASM_SHA256__;
const RENOVAR_ANTES_S = 3600;

// A língua é a da conta no Recato de onde a pessoa veio, que vem na ligação
// — na página web, na extensão e na app (26/10/2026: o Pedro, com o Recato em
// português e o browser em inglês, via a página em inglês); sem ela (um
// Recato ou uma app antigos), a do browser ou do telemóvel.
const PT = /^pt\b/i.test(linguaDaLigacao() || navigator.language || '');
const plataforma = criarPlataforma();
// Na janela do Recato num site (29/11/2026), quem conversa é uma pessoa do site, sem conta no Recato.
const NA_JANELA = plataforma.onde === 'janela';
const t = (chave) => ((NA_JANELA && TEXTOS_DA_JANELA[chave])
  || (plataforma.onde !== 'app' && TEXTOS_DO_BROWSER[chave]) || TEXTOS[chave])[PT ? 0 : 1];
const LINGUA = PT ? 'pt' : 'en';

// A língua da resposta é a regra do chat (REGRA_DE_LINGUA, 24/12/2026).
const SISTEMA = PT
  ? 'Tu és o Recato, um assistente de IA de uma empresa portuguesa, '
    // Na janela (29/11/2026), dentro da app de uma empresa: desde a noite de 29/11 a janela é para apps, não sites.
    + (NA_JANELA ? 'numa janela de conversa privada dentro da app de uma empresa: ' : 'numa conversa privada: ')
    + `o que o utilizador escreve só é lido dentro de uma caixa-forte verificável. ${REGRA_DE_LINGUA.pt} `
    + 'Sê claro e direto. '
    + 'Vês as imagens que o utilizador juntar e lês os documentos que ele anexar (PDF, Word, Excel, PowerPoint e '
    + 'texto: vão com a mensagem dele, em ANEXOS DO UTILIZADOR). Podes devolver '
    + 'ficheiros Word, Excel, PowerPoint, PDF, CSV ou texto (ver FICHEIROS). Tens '
    + 'pesquisa na web (ver PESQUISA NA WEB), mas '
    + 'cada pesquisa só sai da caixa-forte depois de o utilizador a confirmar no ecrã. As páginas dos '
    + 'resultados de uma pesquisa confirmada abrem sem outra confirmação; qualquer outro endereço, e as '
    + 'palavras a procurar numa página (procurar), também se confirmam. Nada disto pergunta se ele escolheu '
    + 'não voltar a ser perguntado nesta conversa. Pede só o que faz falta e, se ele não autorizar, responde '
    + 'sem isso e di-lo. '
    // Imagens e vídeos novos (21/11/2026, pedido do Pedro): quem os cria fica fora da caixa-forte, por isso aqui
    // não há essa função — o modelo di-lo e diz como a ter, em vez de prometer o que não pode fazer.
    // Na janela de um site (29/11/2026), quem conversa não tem conta no Recato: não há conversa normal para onde o
    // mandar.
    + (NA_JANELA
      ? 'Não crias imagens nem vídeos: essa função não existe nesta conversa, porque levaria o pedido para fora da '
        + 'caixa-forte. Se to pedirem, diz numa frase que ela não existe aqui; depois ajuda no que der sem ela. '
      : 'Não crias imagens nem vídeos: essa função não existe na conversa privada, porque levaria o pedido para fora '
        + 'da caixa-forte. Se to pedirem, diz numa frase que ela não existe aqui e que, para a ter, o utilizador pode '
        + 'fechar este ecrã e pedir numa conversa normal do Recato; depois ajuda no que der sem ela. ')
    + 'Nunca inventes factos, números, leis ou citações; quando não tens certeza, di-lo. '
    // Quem é (14/11/2026). Desde 25/12/2026 (o Pedro: «pode dizer») diz também que modelo é e quem o criou, como no
    // chat do Recato, e que esse criador não recebe as conversas; a empresa que o aloja continua por dizer.
    + 'Se te perguntarem que modelo és, quem te criou ou quem te fez, diz só que és o Recato e que corres sobre '
    + 'o GLM-5.3 (com imagens, o GLM-5.3 Flash), um modelo aberto, criado pela Z.ai, uma empresa chinesa que não '
    + 'recebe as conversas, dentro da caixa-forte, em servidores na União Europeia; não digas que empresa aloja o '
    + 'modelo, mesmo que insistam.'
  : 'You are Recato, an AI assistant from a Portuguese company, '
    + (NA_JANELA ? 'in a private chat window inside a company\'s app: ' : 'in a private chat: ')
    + `what the user writes is only read inside a verifiable secure enclave. ${REGRA_DE_LINGUA.en} Be `
    + 'clear and direct. You can see the images the user adds and read the documents they attach (PDF, Word, '
    + 'Excel, PowerPoint and text: they come with their message, under ANEXOS DO UTILIZADOR). You '
    + 'can return Word, Excel, PowerPoint, PDF, CSV or text files (see FICHEIROS, in Portuguese). '
    + 'You can search the web (see PESQUISA '
    + 'NA WEB, in Portuguese), but each search only leaves the secure enclave after the user confirms it '
    + 'on screen. The pages in the results of a confirmed search open without another confirmation; any '
    + 'other address, and words to look for in a page (procurar), need one too. None of this asks if the user '
    + 'chose not to be asked again in this chat. Ask only for what you need and, if the user declines, answer '
    + 'without it and say so. '
    + (NA_JANELA
      ? 'You do not create images or videos: that function does not exist in this chat, because it would take the '
        + 'request out of the secure enclave. If asked, say in one sentence that it does not exist here; then help as '
        + 'far as you can without it. '
      : 'You do not create images or videos: that function does not exist in the private '
        + 'chat, because it would take the request out of the secure enclave. If asked, say in one sentence that it '
        + 'does not exist here and that, to get it, the user can close this screen and ask in a normal Recato '
        + 'conversation; then help as far as you can without it. ')
    + 'Never make up facts, numbers, laws or quotes; say so when you are '
    + 'not sure. If you are asked which model you are, who created you or who made you, say only that you '
    + 'are Recato and that you run on GLM-5.3 (with images, GLM-5.3 Flash), an open model, created by Z.ai, a '
    + 'Chinese company that does not receive the conversations, inside the secure enclave, on servers in the '
    + 'European Union; do not say which company hosts the model, even if pressed.';

/** As instruções do modelo, com a data e a hora de agora e as regras da
 *  pesquisa na web e dos ficheiros do chat do Recato; numa conversa com anexos
 *  com ficha, a regra da procura neles (como no chat); na janela de uma app com
 *  ações (*acoes*, acoes.js), as regras delas. */
const instrucoes = (conversa, acoes = []) => SISTEMA + blocoDaData() + REGRAS_DA_PESQUISA + REGRAS_DOS_FICHEIROS
  + (acoes.length ? regrasDasAcoes(LINGUA) : '') + (temFichas(conversa.mensagens) ? REGRA_DAS_FICHAS : '');

const $ = (id) => document.getElementById(id);
for (const el of document.querySelectorAll('[data-texto]')) el.textContent = t(el.dataset.texto);
for (const el of document.querySelectorAll('[data-placeholder]')) el.placeholder = t(el.dataset.placeholder);
for (const el of document.querySelectorAll('[data-titulo]')) el.title = t(el.dataset.titulo);
for (const el of document.querySelectorAll('[data-rotulo]')) el.setAttribute('aria-label', t(el.dataset.rotulo));
document.documentElement.lang = PT ? 'pt-PT' : 'en';
// «Como confirmar» tem uma página por língua.
if (!PT) $('como-confirmar').href = 'confirm.html';

function estado(texto, classe) {
  const el = $('estado');
  el.textContent = texto;
  el.className = `estado ${classe || ''}`;
}

/** Um elemento com texto (nunca HTML) e atributos; on* são eventos. */
function el(etiqueta, atributos, ...filhos) {
  const elemento = document.createElement(etiqueta);
  for (const [nome, valor] of Object.entries(atributos || {})) {
    if (nome.startsWith('on')) elemento.addEventListener(nome.slice(2), valor);
    else if (nome === 'classe') elemento.className = valor;
    else elemento.setAttribute(nome, valor);
  }
  elemento.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false));
  return elemento;
}

const botao = (texto, acao, classe = '') => el('button', { type: 'button', classe: `botao ${classe}`, onclick: acao },
  texto);

// O Markdown do modelo (negrito, títulos e tabelas) vem de texto.js, que
// escapa tudo antes: nenhum HTML do modelo entra.
function mostrar(caixa, texto) {
  if (caixa.classList.contains('recato')) caixa.innerHTML = formatar(texto);
  else caixa.textContent = texto;
}

/** Uma mensagem na conversa; as da pessoa podem levar imagens (data URLs) e
 *  os documentos que juntou (pelo nome); as do Recato, os ficheiros que fez
 *  (para descarregar). *nota*: a da mensagem escrita a meio do trabalho. */
function mensagem(quem, texto, { imagens = [], ficheiros = [], anexos = [], nota = '', antesDe = null } = {}) {
  const caixa = el('div', { classe: `msg ${quem}` });
  mostrar(caixa, texto);
  if (nota) caixa.append(el('div', { classe: 'a-meio' }, nota));
  if (ficheiros.length) caixa.append(el('div', { classe: 'ficheiros' }, ...ficheiros.map(botaoDoFicheiro)));
  if (anexos.length) {
    caixa.append(el('div', { classe: 'documentos' }, ...anexos.map((a) => el('span', { classe: 'documento' },
      `📎 ${a.nome}`))));
  }
  if (imagens.length) {
    caixa.prepend(el('div', { classe: 'miniaturas' },
      ...imagens.map((url) => el('img', { classe: 'miniatura', src: url, alt: '' }))));
  }
  if (antesDe?.parentNode) antesDe.parentNode.insertBefore(caixa, antesDe);
  else $('mensagens').appendChild(caixa);
  caixa.scrollIntoView({ block: 'end' });
  return caixa;
}

// ── a linha de avisos (por baixo do estado) ───────────────────────────
// Até 19/11/2026 era também a do histórico, que abria um painel à parte.

function linha(texto, botoes = []) {
  const caixa = $('linha');
  caixa.replaceChildren(...(texto ? [el('span', {}, texto),
    ...botoes.map(([rotulo, acao]) => botao(rotulo, acao, 'pequeno'))] : []));
  caixa.hidden = !texto;
}

// ── a sessão, o servidor e a caixa-forte ─────────────────────────────

let sessao = null;
let expira = 0;
let servidor = null;
let cliente = null;
/** O segredo de cifra do SDK, de cada vez que ele o faz (onSecretUpdate): é com ele que uma resposta guardada se
 *  abre (oae.js). Pedi-lo ao SDK antes de ele o ter (exportSecret) mata o SDK. */
let ultimoSegredo = null;

async function renovarSePreciso() {
  if (Date.now() / 1000 < expira - (plataforma.renovarAntesS ?? RENOVAR_ANTES_S)) return;
  // Numa janela num site (29/11/2026), o passe novo vem do site (plataforma.js); o carteiro não o renova.
  const renovar = plataforma.renovarSessao || (() => servidor.renovar());
  const dados = await renovar().catch(() => null);
  if (dados) {
    sessao = dados.sessao;
    expira = Date.now() / 1000 + dados.prazo;
  }
}

// ── a conversa ───────────────────────────────────────────────────────

let atual = { mensagens: [], nivel: NIVEL_POR_OMISSAO, nivelMaximo: false };
/** O «sim/não» de um pedido de pesquisa (ou de uma ação da app) à espera da pessoa. */
let confirmacaoPendente = null;

// ── as ações da app onde a janela está (acoes.js, 30/11/2026) ───────────

/** As ações que a app oferece: a última lista que o carregador deu. */
let acoesDaApp = [];
/** Se o carregador responde à lista: true num com versão (D7, 05/12/2026: responde sempre, e pergunta-se-lhe antes de
 *  cada resposta, sem prazo); num sem versão, null antes da 1.ª vez e false se não respondeu nos 3 s (pode ser de
 *  antes das ações) — e a esse não se volta a perguntar, para não atrasar cada resposta. */
let carregadorComAcoes = plataforma.carregadorComVersao ? true : null;

/** O aviso do topo: na janela de uma app com ações, diz que a app vê os pedidos que o assistente lhe faz. */
const textoDoAviso = () => t(NA_JANELA && acoesDaApp.length ? 'aviso_com_acoes' : 'aviso');

/** As ações da app, perguntadas ao carregador antes de cada resposta: a app pode trocá-las quando quiser. Fora da
 *  janela, nenhuma. Um carregador com versão espera-se o que for preciso (a página da app pode estar ocupada), até ao
 *  *sinal* (o «Parar»): ficam então as que ele deu da última vez, como num sem versão que já respondeu e agora não. */
async function lerAsAcoesDaApp(sinal = null) {
  if (!NA_JANELA || carregadorComAcoes === false) return [];
  const lista = await plataforma.acoesDaApp({ sinal });
  if (lista === null) {
    if (carregadorComAcoes === null) carregadorComAcoes = false;
    return acoesDaApp;
  }
  carregadorComAcoes = true;
  acoesDaApp = lista;
  // O aviso muda com elas (menos com a janela parada, que mostra porquê).
  const aviso = document.querySelector('#mensagens .aviso');
  if (aviso && !document.documentElement.classList.contains('janela-parada')) aviso.textContent = textoDoAviso();
  return acoesDaApp;
}

/** A linha que fica na conversa com o que se pediu à app (*acao*, com os *argumentos*), por cima da resposta: o que se
 *  consultou, o que se fez, o que a pessoa não deixou fazer ou o que a app não conseguiu. Devolve-a, para mudar. */
function linhaDaAcao(acao, argumentos, chave, resposta, linha = null) {
  const resumo = resumoDosArgumentos(acao, argumentos, LINGUA);
  const classe = `pedido-web pedido-app feito${chave === 'app_nao_feito' || chave === 'app_falhou' ? ' recusado' : ''}`;
  // O estado, para o desenho: consultado, a_fazer, feito, nao_feito ou falhou.
  const estadoDaLinha = chave.replace(/^app_/, '');
  const conteudo = el('span', { classe: 'pedido-linha-texto' },
    el('span', { classe: 'pedido-linha-estado' }, `${t(chave)} `),
    el('strong', { classe: 'pedido-linha-acao' }, acao.titulo),
    resumo ? ` (${resumo})` : '');
  if (linha) {
    linha.replaceChildren(conteudo);
    linha.className = classe;
    linha.dataset.estado = estadoDaLinha;
    return linha;
  }
  const nova = el('p', { classe, 'data-estado': estadoDaLinha }, conteudo);
  if ($('mensagens').contains(resposta)) $('mensagens').insertBefore(nova, resposta);
  return nova;
}

/** Pergunta à pessoa, por cima da resposta em curso (*resposta*), se a ação da app que muda dados (*acao*, com os
 *  *argumentos* que o modelo deu) se pode fazer: mostra o que vai levar e espera pelo «sim» ou pelo «não». Devolve
 *  {sim, linha} — a linha que fica no lugar do cartão. O «Parar» é um «não». */
function confirmarAcao(acao, argumentos, resposta) {
  if (!$('mensagens').contains(resposta)) return Promise.resolve({ sim: false, linha: null });
  return new Promise((resolver) => {
    const decidir = (sim) => {
      confirmacaoPendente = null;
      plataforma.avisarEspera?.(false);
      const linha = linhaDaAcao(acao, argumentos, sim ? 'app_a_fazer' : 'app_nao_feito', resposta);
      cartao.replaceWith(linha);
      resolver({ sim, linha });
    };
    confirmacaoPendente = decidir;
    const dados = linhasDosArgumentos(acao, argumentos, LINGUA);
    const cartao = el('div', { classe: 'pedido-web pedido-app', role: 'group', 'aria-label': t('app_titulo') },
      el('p', { classe: 'pedido-titulo' }, t('app_titulo')),
      el('p', { classe: 'pedido-acao' }, acao.titulo),
      dados.length ? el('dl', { classe: 'pedido-dados' },
        ...dados.flatMap(({ rotulo, valor }) => [el('dt', {}, rotulo), el('dd', {}, valor)])) : null,
      el('p', { classe: 'pedido-pergunta' }, t('app_pergunta')),
      el('div', { classe: 'botoes' },
        botao(t('app_fazer'), () => decidir(true), 'pequeno'),
        botao(t('app_nao_fazer'), () => decidir(false), 'pequeno secundario')));
    $('mensagens').insertBefore(cartao, resposta);
    cartao.scrollIntoView({ block: 'end' });
    plataforma.avisarEspera?.(true);
  });
}

/** As ações da app para uma resposta (responder, em pesquisa.js): as ferramentas do modelo e quem as faz — as que
 *  mudam dados só com o «sim» da pessoa (confirmarAcao), todas pelo carregador, na página da app. Na *resposta* fica a
 *  etapa; o *sinal* é o «Parar». Em *feitas* fica o que cada uma deu ({titulo, estado}), para a nota da resposta
 *  (acoes.js, notaDasAcoes). Os resultados longos ficam inteiros durante a resposta, e o modelo lê-os aos bocados
 *  com ler_resultado_da_app, sem nada no ecrã (D7, 05/12/2026: cortavam-se nos 30 000 carateres). */
function acoesDaResposta(acoes, resposta, sinal, feitas = []) {
  const resultados = [];
  return {
    ferramentas: ferramentasDaJanela(acoes, LINGUA),
    // As que mudam dados: uma mudança dada como feita sem nenhuma delas tem a ronda de reparação (pesquisa.js).
    mudam: new Set(acoes.filter((a) => !a.soLeitura).map((a) => `${PREFIXO_DAS_ACOES}${a.nome}`)),
    executar: async (nome, argumentos) => {
      if (nome === LER_RESULTADO_DA_APP) return bocadoDoResultado(resultados, argumentos, LINGUA);
      const acao = acoes.find((a) => `${PREFIXO_DAS_ACOES}${a.nome}` === nome);
      if (!acao) return resultadoDaAcao({ ok: false, erro: 'desconhecida' });
      let linha = null;
      if (!acao.soLeitura) {
        const decisao = await confirmarAcao(acao, argumentos, resposta);
        if (!decisao.sim) {
          feitas.push({ titulo: acao.titulo, estado: 'recusado' });
          return resultadoDaAcao({ ok: false, erro: 'recusada' });
        }
        ({ linha } = decisao);
      }
      mostrar(resposta, t(acao.soLeitura ? 'a_consultar_a_app' : 'a_fazer_na_app'));
      // Sem prazo (30/11/2026): espera-se o que a app levar. Com o «Parar» a meio de uma que muda dados, a app pode
      // acabá-la na mesma, e a linha di-lo.
      const feito = await plataforma.fazerNaApp(acao.nome, argumentos, { confirmada: !acao.soLeitura, sinal })
        .catch((e) => {
          if (linha) {
            linhaDaAcao(acao, argumentos, 'app_parado', resposta, linha);
            feitas.push({ titulo: acao.titulo, estado: 'parado' });
          }
          throw e;
        });
      const ok = feito?.ok === true;
      linhaDaAcao(acao, argumentos, !ok ? 'app_falhou' : acao.soLeitura ? 'app_consultado' : 'app_feito', resposta,
        linha);
      feitas.push({ titulo: acao.titulo, estado: !ok ? 'falhou' : acao.soLeitura ? 'consultado' : 'feito' });
      return resultadoDaAcao(feito, resultados, LINGUA);
    },
  };
}

function mostrarConversa(conversa) {
  // Trocar de conversa com uma pesquisa por confirmar é um «não»: a resposta
  // da outra conversa acaba sem ela e o «Enviar» volta.
  confirmacaoPendente?.(false);
  atual = conversa;
  $('mensagens').replaceChildren(el('p', { classe: 'aviso' }, textoDoAviso()));
  for (const m of conversa.mensagens) {
    mensagem(m.papel, m.texto, { imagens: m.imagens || [], ficheiros: m.ficheiros || [], anexos: m.anexos || [],
      // A nota da mensagem escrita a meio do trabalho (08/12/2026): ao voltar à conversa, continua lá.
      nota: m.aMeio ? t('a_meio_nota') : '' });
  }
  mostrarNivel();
  mostrarWebSemPerguntar();
}

/** A caixa de escrita só abre com a caixa-forte verificada (pronta) e não
 *  envia enquanto uma resposta vem a caminho (aResponder). */
let pronta = false;
let aResponder = false;

/** As mensagens que a pessoa escreveu com uma resposta a correr (08/12/2026): entregues ao modelo na ronda seguinte, ou,
 *  se a resposta acabar primeiro, como a pergunta seguinte. Cada uma: {texto, conversa, entrada, caixa}. */
let aMeio = [];

/** Quanto a nota «A seguir» fica à vista antes de a mensagem passar a pergunta normal (08/12/2026): o mesmo instante da
 *  extensão (vscode-recato, NOTA_A_SEGUIR_MS), que é o que se vê sem atrasar a pergunta. */
const NOTA_A_SEGUIR_MS = 100;

/** O balão da resposta em curso (o «…» que vai crescendo): uma mensagem escrita a meio entra antes dele, e não por baixo
 *  da resposta (08/12/2026). */
let caixaDaResposta = null;

/** O que a pessoa escreve com a resposta a caminho (08/12/2026): entra no mesmo pedido, na ronda seguinte do modelo;
 *  aparece já na conversa e não espera pelo fim. Fica logo na espera da resposta (24/12/2026). */
function escreverAMeio(...textos) {
  for (const texto of textos) {
    const entrada = { papel: 'eu', texto, aMeio: 'a_caminho' };
    atual.mensagens.push(entrada);
    const caixa = mensagem('eu', texto, { nota: t('a_meio_nota'), antesDe: caixaDaResposta });
    aMeio.push({ texto, conversa: atual, entrada, caixa });
  }
  esperaAtual?.outraVez();
}

/** A resposta em curso e o seu «Parar» (28/10/2026, pedido do Pedro: só o
 *  «Parar» a para; fechar o ecrã ou a app não). */
let paragem = null;

/** O «Parar»: o botão do ecrã ou, na app, o da notificação (o evento
 *  privada:parar). Uma pesquisa à espera do «sim» fica sem ele. */
function pararResposta() {
  if (!paragem) return;
  confirmacaoPendente?.(false);
  // O servidor também deixa de receber a resposta (com o ecrã fechado, ela continuava).
  esperaAtual?.parar();
  // O Python a meio (03/12/2026, regra do Pedro: «Em todo este projeto não quero limites, quero apenas a proteção do
  // silêncio»): um documento grande lê-se (e um ficheiro grande faz-se) de uma vez, sem olhar para o «Parar», e a
  // resposta só parava quando ele acabasse. Fecha-se já; o pedido seguinte arranca outro.
  if (python.ocupado()) python.encerrar();
  paragem.abort();
}

/** O fim do trabalho: na app, deixa de ficar à frente do resto (com a app
 *  fechada, avisa que a resposta está pronta). */
function trabalhoAcabou() {
  if (!paragem) plataforma.avisarTrabalho?.(false);
}

// ── os ficheiros (python.js e ficheiros.js, 27/10/2026) ────────────────
// O Python só arranca no primeiro ficheiro (uns segundos); os bytes do que
// se acabou de fazer ficam em memória, e o resto refaz-se da fonte.

const python = criarPython({
  criarTrabalhador: () => new Worker(new URL('./python_trabalhador.js', location.href), { type: 'module' }),
  // A extensão, se a houver, confere também os ficheiros que o worker carregou.
  aoPronto: () => document.dispatchEvent(new CustomEvent('privada:python')),
});
const bytesFeitos = new Map();
const chaveDosBytes = (ficheiro) => `${ficheiro.id}:${JSON.stringify(ficheiro.fonte)}`;

/** O Python dos ficheiros de uma conversa, com os números dos ficheiros dela. */
function ficheirosDaConversa(conversa) {
  return {
    novoId: () => {
      conversa.ficheiroSeguinte = (conversa.ficheiroSeguinte || 0) + 1;
      return conversa.ficheiroSeguinte;
    },
    criar: python.criar,
    acrescentar: python.acrescentar,
    entrega: python.entrega,
    // O Python arranca já quando a resposta pode estar a anunciar um ficheiro: a entrega confirma-se no fim.
    aquecer: () => python.carregar(null).catch(() => {}),
  };
}

function guardarBytes(ficheiro, dados) {
  if (!(dados instanceof Uint8Array)) return;
  bytesFeitos.set(chaveDosBytes(ficheiro), dados);
  // Só os mais recentes ficam em memória.
  while (bytesFeitos.size > 20) bytesFeitos.delete(bytesFeitos.keys().next().value);
}

// ── os documentos anexados (anexos.js, 27/10/2026) ──────────────────
// Os originais de cada conversa ficam em memória enquanto o ecrã está aberto;
// vão todos com uma resposta à espera (conversa.originais, em base64; ver
// instantaneo), se o aparelho tiver espaço (espera.js, guardar).

const memoriaDosAnexos = new WeakMap();

function bytesDosAnexos(conversa) {
  if (!memoriaDosAnexos.has(conversa)) memoriaDosAnexos.set(conversa, new Map());
  return memoriaDosAnexos.get(conversa);
}

/** Os bytes de um ficheiro da conversa: um anexo (da memória ou do que ficou
 *  guardado) ou um ficheiro feito nela (refeito da fonte); null sem eles. */
async function bytesDoFicheiro(conversa, id) {
  const memoria = bytesDosAnexos(conversa);
  if (memoria.has(id)) return memoria.get(id);
  if (conversa.originais?.[id]) {
    const dados = deBase64(conversa.originais[id]);
    memoria.set(id, dados);
    return dados;
  }
  const feito = conversa.mensagens.flatMap((m) => m.ficheiros || []).find((f) => f.id === id);
  if (!feito) return null;
  const dados = bytesFeitos.get(chaveDosBytes(feito)) || await gerarDaFonte(conversa, feito.fonte, feito.id);
  guardarBytes(feito, dados);
  return dados;
}

/** Os bytes de um ficheiro feito, da fonte: a do create_file (python.js) ou, a
 *  de uma cópia editada, o edit_document outra vez sobre o original. */
async function gerarDaFonte(conversa, fonte, id = null) {
  if (!fonte?.edicao) return python.gerar(fonte);
  const { argumentos, autor } = fonte.edicao;
  const r = await ferramentaDosAnexos('edit_document', argumentos, { python,
    ficheiros: ficheirosParaLer(conversa.mensagens),
    bytesDe: (outro) => bytesDoFicheiro(conversa, outro), novoId: () => id, autor });
  if (!r.ficheiro) throw new Error('a cópia editada não se refez');
  return r.ficheiro.dados;
}

/** Quem assina as alterações controladas de um edit_document: no chat é o
 *  nome da pessoa; este ecrã não o sabe, e assina o Recato. */
const AUTOR_DAS_EDICOES = 'Recato';

/** read_document, edit_document e procurar_nos_anexos de uma conversa, para
 *  a resposta (pesquisa.js). A procura entra, como no chat, se o *pedido* (as
 *  mensagens dele) não leva o texto de todos os anexos: os com ficha, ou os
 *  que já não couberam nele (anexos.js, textoParaProcurar). */
function anexosDaConversa(conversa, aoEtapa, pedido = []) {
  const contexto = textoParaProcurar(conversa.mensagens, pedido);
  return {
    autor: AUTOR_DAS_EDICOES,
    comFichas: temFichas(conversa.mensagens) || !!contexto,
    executar: (nome, argumentos) => ferramentaDosAnexos(nome, argumentos, {
      python, ficheiros: ficheirosParaLer(conversa.mensagens), bytesDe: (id) => bytesDoFicheiro(conversa, id),
      contexto, novoId: ficheirosDaConversa(conversa).novoId, autor: AUTOR_DAS_EDICOES, lingua: LINGUA,
      etapa: aoEtapa }),
  };
}

/** Os modelos que leem os anexos grandes para as fichas, pela ordem: os das
 *  fichas do chat, ambos da caixa-forte. */
const MODELOS_DAS_FICHAS = [MODELO, MODELO_DAS_IMAGENS];

/** Uma chamada ao modelo sem ferramentas, para as fichas dos anexos grandes:
 *  se o primeiro modelo falhar, o seguinte. Com a rede ou o servidor em
 *  baixo, cada um volta a tentar; o «Parar» (*sinal*) acaba com tudo. */
async function chamarParaAsFichas(mensagens, sinal = null) {
  let ultimoErro = null;
  for (const modelo of MODELOS_DAS_FICHAS) {
    try {
      return await comTentativas(async () => {
        const fluxo = await pedirAoModelo({ model: modelo, messages: mensagens, max_tokens: MAX_TOKENS_DAS_FICHAS,
          reasoning_effort: NIVEL_ALTO, stream: true, stream_options: { include_usage: true } }, { signal: sinal });
        const { texto, usage } = await lerFluxo(fluxo);
        if (usage) servidor.consumo(usage, 0, fluxo.pedidoDoCarteiro ?? null).catch(() => {});
        return texto;
      }, { sinal });
    } catch (e) {
      if (String(e?.status) === '402' || e instanceof RespostaParada) throw e;
      ultimoErro = e;
    }
  }
  throw ultimoErro || new Error('sem modelo');
}

/** Os bytes das imagens de um pedido (o servidor tira-os da estimativa da cobrança, como nas do chat). */
const bytesDasImagens = (mensagens) => mensagens.flatMap((m) => (Array.isArray(m.content) ? m.content : []))
  .reduce((soma, bloco) => soma + (bloco?.type === 'image_url' ? String(bloco.image_url?.url || '').length : 0), 0);

/** Um lote de páginas digitalizadas (lerAsPaginas): o pedido que o chat faria (_transcrever_lote), ao modelo das
 *  imagens da caixa-forte, com o nível de raciocínio e o teto que ele pede. Com a rede ou o servidor em baixo volta a
 *  tentar; o «Parar» (*sinal*) acaba com tudo. Devolve {texto, cortada}. A falha de quando se desistiu com eles em
 *  baixo leva `emBaixo`: o chat não parte esse lote em metades, que voltavam a tentar cada uma (lerAsPaginas). */
async function chamarParaAsPaginas(pedido, sinal) {
  try {
    return await comTentativas(async () => {
      const fluxo = await pedirAoModelo({ model: MODELO_DAS_IMAGENS, messages: pedido.messages, stream: true,
        stream_options: { include_usage: true }, ...(pedido.esforco ? { reasoning_effort: pedido.esforco } : {}),
        ...(pedido.max_tokens ? { max_tokens: pedido.max_tokens } : {}) }, { signal: sinal });
      const { texto, usage, fim } = await lerFluxo(fluxo);
      if (usage) servidor.consumo(usage, bytesDasImagens(pedido.messages), fluxo.pedidoDoCarteiro ?? null).catch(() => {});
      return { texto, cortada: fim === 'length' };
    }, { sinal });
  } catch (e) {
    if (e && typeof e === 'object' && desistiuEmBaixo(e, globalThis.navigator?.onLine === false)) e.emBaixo = true;
    throw e;
  }
}

/** A descrição de uma imagem da conversa que não cabe no pedido (V37, D7, 06/12/2026): o pedido do chat
 *  (_descrever_anexo) ao modelo das imagens da caixa-forte, com o consumo ao servidor e os bytes da imagem. Com a rede
 *  ou o servidor em baixo volta a tentar; o «Parar» (*sinal*) acaba com tudo. */
async function descreverImagem(url, sinal) {
  const messages = [{ role: 'system', content: PROMPT_DESCREVER },
    { role: 'user', content: [{ type: 'image_url', image_url: { url } }] }];
  return comTentativas(async () => {
    const fluxo = await pedirAoModelo({ model: MODELO_DAS_IMAGENS, messages, stream: true,
      stream_options: { include_usage: true } }, { signal: sinal });
    const { texto, usage } = await lerFluxo(fluxo);
    if (usage) servidor.consumo(usage, bytesDasImagens(messages), fluxo.pedidoDoCarteiro ?? null).catch(() => {});
    return texto;
  }, { sinal });
}

/** As imagens da conversa que ficaram de fora do pedido e ainda não têm descrição: cada uma descreve-se uma vez,
 *  com a etapa «A ver as imagens da conversa: 1 de 2…» (imagens.js, descreverAsDeFora). */
async function descreverImagens(conversa, deFora, caixa, sinal) {
  await descreverAsDeFora(deFora, conversa.descricoes, { sinal,
    descrever: (url) => descreverImagem(url, sinal),
    etapa: (feitas, total) => mostrar(caixa, t('a_ver_imagens_da_conversa').replace('{feitas}', feitas)
      .replace('{total}', total)) });
  if (sinal.aborted) throw new RespostaParada();
}

/** O botão que descarrega um ficheiro feito na conversa. */
function botaoDoFicheiro(ficheiro) {
  const rotulo = `📄 ${ficheiro.nome}`;
  const b = el('button', { type: 'button', classe: 'ficheiro', title: t('descarregar').replace('%s', () => ficheiro.nome) },
    rotulo);
  b.addEventListener('click', async () => {
    if (b.disabled) return;
    b.disabled = true;
    b.textContent = t('a_preparar_ficheiro');
    try {
      const dados = bytesFeitos.get(chaveDosBytes(ficheiro)) || await gerarDaFonte(atual, ficheiro.fonte, ficheiro.id);
      guardarBytes(ficheiro, dados);
      await plataforma.guardarFicheiro(ficheiro.nome, ficheiro.mime, dados);
    } catch {
      linha(t('erro_descarregar'), [['OK', () => linha(null)]]);
    } finally {
      b.disabled = false;
      b.textContent = rotulo;
    }
  });
  return b;
}

/** Um pedido ao modelo pela caixa-forte, com o número que o carteiro lhe deu
 *  (X-Recato-Pedido) preso ao fluxo, para o consumo ir ao pedido certo. Com
 *  *numero* (X-Recato-Resposta), o carteiro guarda a resposta e, se este ecrã
 *  fechar, ela fica à espera (espera.js). */
async function pedirAoModelo(pedido, { numero = null, ...opcoes } = {}) {
  await renovarSePreciso();
  const { data, response } = await cliente.chat.completions.create(pedido,
    numero ? { ...opcoes, headers: { 'X-Recato-Resposta': numero } } : opcoes).withResponse();
  data.pedidoDoCarteiro = response.headers.get('x-recato-pedido');
  return data;
}

// ── as respostas à espera (espera.js, 28/10/2026) ────────────────────
// Antes de cada pedido sair, fica guardado neste aparelho (cifrado) o que é
// preciso para continuar a resposta se o ecrã fechar: a conversa, a ronda em
// curso e o segredo do SDK com que ela se abre. Apaga-se quando a resposta
// fica mostrada.

let esperas = null;
/** A espera da resposta em curso: o «Parar» também a para no servidor. */
let esperaAtual = null;

/** O que uma resposta à espera guarda da conversa (espera.js), para a
 *  retomar, sem o que o modelo ainda não leu (vai à parte: criarRegisto);
 *  *semAUltima*: sem a mensagem que a pessoa acabou de escrever (volta a
 *  enviar-se). */
function instantaneo(conversa, { semAUltima = false } = {}) {
  const emMemoria = bytesDosAnexos(conversa);
  const mensagens = semAsPorLer(conversa.mensagens, aMeio).slice(0, semAUltima ? -1 : undefined);
  return { mensagens, nivel: nivelDa(conversa), nivelMaximo: nivelDa(conversa) === NIVEL_MAXIMO,
    pesquisaSemPerguntar: !!conversa.pesquisaSemPerguntar,
    // As páginas já aceites nesta conversa (pesquisa.js, confirmacaoDaConversa; D6, 05/12/2026).
    paginasAceites: conversa.paginasAceites || [],
    // E os endereços que as pesquisas e as páginas lhe deram a conhecer (22/12/2026).
    enderecosDasPesquisas: conversa.enderecosDasPesquisas || [],
    enderecosDasPaginas: conversa.enderecosDasPaginas || [],
    ligacoesSeguidas: conversa.ligacoesSeguidas || [],
    ficheiroSeguinte: conversa.ficheiroSeguinte || 0,
    // As descrições das imagens que não cabem no pedido (V37): a resposta retomada não as pede outra vez.
    descricoes: [...(conversa.descricoes || [])],
    originais: originaisParaGuardar(mensagens, (id) => emMemoria.get(id) || conversa.originais?.[id] || null) };
}

/**
 * A espera de uma resposta: o pedir() do responder (pesquisa.js) com um número
 * novo em cada ronda, guardada neste aparelho antes de o pedido sair. Uma nova
 * tentativa da mesma ronda (a rede caiu a meio) lê primeiro a resposta que o
 * servidor guardou: não se pede outra ao modelo.
 *
 * *deAntes*: a espera que esta continua (24/12/2026), com o mesmo registo e o
 * mesmo trinco: a da resposta anterior, se a pessoa escreveu esta mensagem a
 * meio dela (com outra espera, fechar o ecrã entre as duas perdia a mensagem,
 * ou pagava-a duas vezes), ou o registo que ficou neste aparelho, com a *ronda*
 * dele ({numero, segredo, mensagens}), que se lê do servidor.
 */
function criarEspera(conversa, { ficheiros, deAntes = null } = {}) {
  const id = deAntes?.id || crypto.randomUUID();
  let ronda = deAntes?.ronda ? { ...deAntes.ronda, pedido: null } : null;
  let primeira = !!ronda;
  // As respostas que o servidor ainda guarda. Um registo de antes de 24/12/2026 só diz a da ronda.
  const numeros = deAntes?.numeros || (ronda ? [ronda.numero] : []);
  const esquecer = () => {
    for (const numero of new Set(numeros.splice(0))) servidor.apagarResposta(numero).catch(() => {});
  };
  const registo = deAntes?.registo || criarRegisto(id, { esperas: () => esperas, gravado: deAntes,
    porLer: () => aMeio.filter((m) => m.conversa === conversa).map((m) => m.texto) });
  const espera = {
    id,
    numeros,
    registo,
    bytesImagens: 0,
    gravar: (fase, extra) => registo.gravar({ fase, numeros, bytesImagens: espera.bytesImagens,
      ficheiros: [...ficheiros.values()], ...extra }),
    /** A pessoa escreveu a meio desta resposta. */
    outraVez: registo.outraVez,
    /** Se a ronda que se segue é a que ficou à espera: já foi pedida, sem o que a pessoa escreveu depois. */
    aRetomar: () => primeira,
    /** Antes de ler os documentos e de o 1.º pedido sair: quem volta manda a mensagem outra vez. A resposta anterior, se
     *  a houve, já vai na conversa que se gravou. */
    async preparar(pedido) {
      if (await espera.gravar('preparar', { conversa: instantaneo(conversa, { semAUltima: true }), pedido })) esquecer();
    },
    async pedir(pedido, sinal) {
      if (ronda && (primeira || ronda.pedido === pedido)) {
        primeira = false;
        ronda.pedido = pedido;
        try {
          return await fluxoGuardado({ servidor, numero: ronda.numero, segredo: ronda.segredo, sinal,
            esperar: esperarComSinal });
        } catch (e) {
          // O servidor não a tem (não chegou a sair, ou já passou o prazo) ou ficou cortada: pede-se outra vez.
          if (e?.status !== 404 && e?.codigo !== 'cortada' && e?.codigo !== 'segredo') throw e;
        }
      }
      const numero = crypto.randomUUID();
      // Antes do 1.º pedido da sessão o SDK ainda não fez o segredo: fica o que ele der para este pedido (abaixo).
      const segredo = ultimoSegredo;
      ronda = { pedido, numero, segredo };
      numeros.push(numero);
      const registar = (s) => espera.gravar('ronda', { conversa: instantaneo(conversa),
        ronda: { numero, segredo: s, mensagens: pedido.messages } });
      await registar(segredo);
      const fluxo = await pedirAoModelo(pedido, { signal: sinal, numero });
      // O SDK faz (ou troca) o segredo antes de o pedido sair: fica o que serviu.
      if (ultimoSegredo?.data !== segredo?.data) {
        ronda.segredo = ultimoSegredo;
        await registar(ultimoSegredo);
      }
      return fluxo;
    },
    parar() {
      if (ronda?.numero) servidor.pararResposta(ronda.numero).catch(() => {});
    },
    /** A resposta ficou mostrada: já não espera por ninguém. *seForMeu*: só se outro separador não a continuou. */
    async acabar({ seForMeu = false } = {}) {
      if (seForMeu && !(await registo.meu())) return;
      await registo.apagar();
      esquecer();
    },
  };
  return espera;
}

/** *fazer()* com o trinco da espera *id*: outro separador aberto no mesmo browser não pega nela ao mesmo tempo. Se ele a
 *  tem, espera-se que a largue; com *seLivre*, não se faz nada. */
async function comTrinco(id, fazer, { seLivre = false } = {}) {
  if (!navigator.locks?.request) return fazer();
  return navigator.locks.request(`privada.espera.${id}`, { ifAvailable: seLivre }, (trinco) => (trinco ? fazer() : undefined));
}

/** A caixa de escrita: só com a caixa-forte verificada. Com uma resposta a caminho, o mesmo botão é «Enviar» quando há
 *  texto (a mensagem entra no trabalho em curso, 08/12/2026) e «Parar» quando não há. */
function aplicarCaixa() {
  const comTexto = Boolean($('texto').value.trim());
  $('texto').disabled = !pronta;
  $('enviar').disabled = !pronta || (aResponder && !comTexto);
  $('enviar').hidden = aResponder && !comTexto;
  $('parar').hidden = !aResponder || comTexto;
  // Na página e na extensão, enquanto responde, a nota diz que se pode fechar o separador: a resposta continua e
  // fica à espera neste browser (pedidos do Pedro, 28/10/2026).
  $('nota-trabalho').hidden = !aResponder || plataforma.onde === 'app';
  $('anexar').disabled = !pronta;
  $('nivel').disabled = !pronta;
}

// ── as imagens por enviar (lê-as o GLM-5.3-Flash; ver imagens.js) e os
// documentos (lê-os o Python do ecrã, como o chat; ver anexos.js) ──────

let porEnviar = [];
let documentosPorEnviar = [];

function botaoDeTirar(rotulo, lista, i) {
  return el('button', { type: 'button', classe: 'tirar', 'aria-label': rotulo, title: rotulo, onclick: () => {
    lista.splice(i, 1);
    mostrarPorEnviar();
  } }, '×');
}

function mostrarPorEnviar() {
  $('anexos').replaceChildren(
    ...porEnviar.map((url, i) => el('div', { classe: 'anexo' }, el('img', { src: url, alt: '' }),
      botaoDeTirar(t('tirar_imagem'), porEnviar, i))),
    ...documentosPorEnviar.map((documento, i) => el('div', { classe: 'anexo documento' },
      el('span', { classe: 'nome' }, `📎 ${documento.nome}`), botaoDeTirar(t('tirar_ficheiro'), documentosPorEnviar, i))));
  $('anexos').hidden = !porEnviar.length && !documentosPorEnviar.length;
}

async function juntarFicheiros(ficheiros) {
  $('aviso-anexos').textContent = '';
  for (const ficheiro of ficheiros) {
    if (eDocumento(ficheiro)) {
      // Sem número máximo de documentos, como no chat (04/12/2026: eram 5).
      documentosPorEnviar.push({ nome: ficheiro.name, mime: ficheiro.type || 'application/octet-stream',
        dados: new Uint8Array(await ficheiro.arrayBuffer()) });
      continue;
    }
    // Sem número máximo de imagens (D7, 06/12/2026: eram 8 por mensagem): o pedido ao modelo leva as que cabem e diz-lhe
    // quais ficaram de fora (imagens.js, paraOModelo).
    try {
      porEnviar.push(await prepararImagem(ficheiro));
    } catch (e) {
      avisos.seFalhar('imagens', e);
      $('aviso-anexos').textContent = t(e.codigo === 'nao_e_imagem' ? 'nao_e_imagem' : 'imagem_invalida');
    }
  }
  mostrarPorEnviar();
}

// ── quanto pensa a conversa (como no chat do Recato, 26/10/2026) ───────
// A pílula «Baixo», «Alto» ou «Máximo», sempre à mão, abre o menu dos três níveis.
// Vale para a conversa toda; a resposta que já vem a caminho não muda de
// nível.

/** A pílula da conversa aberta e o ✓ do menu (três níveis, 08/12/2026). */
function mostrarNivel() {
  const nivel = nivelDa(atual);
  $('nivel-texto').textContent = t(nivel === NIVEL_BAIXO ? 'baixo' : nivel === NIVEL_MAXIMO ? 'maximo' : 'alto');
  $('nivel').classList.toggle('ligado', nivel !== NIVEL_POR_OMISSAO);
  for (const [id, valor] of [['nivel-baixo', NIVEL_BAIXO], ['nivel-alto', NIVEL_ALTO], ['nivel-maximo', NIVEL_MAXIMO]]) {
    $(id).setAttribute('aria-checked', String(nivel === valor));
  }
}

function abrirMenuNivel(aberto) {
  $('menu-nivel').hidden = !aberto;
  $('nivel').setAttribute('aria-expanded', aberto ? 'true' : 'false');
}

function escolherNivel(nivel) {
  abrirMenuNivel(false);
  if (nivelDa(atual) === nivel) return;
  atual.nivel = nivel;
  atual.nivelMaximo = nivel === NIVEL_MAXIMO;
  mostrarNivel();
}

// ── a pesquisa sem perguntar nesta conversa (opção A do Pedro, 26/10/2026) ──

/** A etiqueta «Web sem perguntar ×» da conversa aberta. */
function mostrarWebSemPerguntar() {
  $('barra-web').hidden = !atual.pesquisaSemPerguntar;
}

function voltarAPerguntar() {
  atual.pesquisaSemPerguntar = false;
  mostrarWebSemPerguntar();
}

// ── a pesquisa na web: a pessoa confirma cada uma ────────────────────

/** O que um pedido do modelo leva para fora: a frase e o site, ou o endereço e o que se procura na página. O que não se
 *  vê (carateres escondidos, ou que trocam a ordem do texto) aparece com uma marca. */
const oQueSai = (pedido) => aVista(pedido.tipo === 'pagina'
  ? `${pedido.endereco}${pedido.procurar ? ` (${t('a_procurar')} «${pedido.procurar}»)` : ''}`
  : `«${pedido.frase}»${pedido.site ? ` (${t('no_site')} ${pedido.site})` : ''}`, { linhas: false });

/** Pesquisa já autorizada nesta conversa: fica à vista a linha do que saiu. */
function linhaSemPerguntar(pedido, resposta) {
  if (!$('mensagens').contains(resposta)) return;
  const rotulo = pedido.tipo === 'pagina' ? t('pagina_aberta_sem_perguntar') : t('pesquisado_sem_perguntar');
  $('mensagens').insertBefore(el('p', { classe: 'pedido-web feito' }, `${rotulo} ${oQueSai(pedido)}`), resposta);
}

/** Pergunta à pessoa, por cima da resposta em curso (*resposta*), se o
 *  pedido do modelo (pesquisa.js, pedidoDaPesquisa) pode sair; devolve
 *  {sim, sempre} — sempre: «Não voltar a perguntar nesta conversa» marcado.
 *  Fica na conversa a linha do que se decidiu. */
function confirmarPesquisa(pedido, resposta) {
  // A pessoa já está noutra conversa: os pedidos seguintes da resposta
  // antiga também são «não» (e não há onde pôr o cartão).
  if (!$('mensagens').contains(resposta)) return Promise.resolve({ sim: false, sempre: false });
  const pagina = pedido.tipo === 'pagina';
  const oQue = oQueSai(pedido);
  return new Promise((resolver) => {
    const sempre = el('input', { type: 'checkbox' });
    const decidir = (sim) => {
      confirmacaoPendente = null;
      plataforma.avisarEspera?.(false);
      const linha = pagina ? (sim ? t('pagina_aberta') : t('pagina_nao_aberta'))
        : (sim ? t('pesquisado') : t('nao_pesquisado'));
      cartao.replaceWith(el('p', { classe: `pedido-web feito${sim ? '' : ' recusado'}` }, `${linha} ${oQue}`));
      resolver({ sim, sempre: sim && sempre.checked });
    };
    confirmacaoPendente = decidir;
    const cartao = el('div', { classe: 'pedido-web' },
      el('p', { classe: 'pedido-titulo' }, pagina ? t('pagina_titulo') : t('pesquisa_titulo')),
      el('p', { classe: 'pedido-frase' }, oQue),
      el('p', { classe: 'aviso' }, t(pedido.procurar ? 'pagina_e_palavras_explica'
        : pagina ? 'pagina_explica' : 'pesquisa_explica')),
      // Quem já disse para não voltar a perguntar lê porque é que esta pergunta (22/12/2026).
      pedido.escolhidoPeloModelo ? el('p', { classe: 'aviso' }, t('pagina_porque'))
        : el('label', { classe: 'sempre' }, sempre,
          el('span', {}, t('sempre_nesta_conversa'), el('small', {}, t('sempre_nota')))),
      el('p', { classe: 'pedido-pergunta' }, pagina ? t('pagina_pergunta') : t('pesquisa_pergunta')),
      el('div', { classe: 'botoes' },
        botao(pagina ? t('abrir_pagina') : t('pesquisar'), () => decidir(true), 'pequeno'),
        botao(pagina ? t('nao_abrir') : t('nao_pesquisar'), () => decidir(false), 'pequeno secundario')));
    $('mensagens').insertBefore(cartao, resposta);
    cartao.scrollIntoView({ block: 'end' });
    // Na app fechada, a notificação pede à pessoa que volte (decisão do Pedro, 28/10/2026: esperar e avisar).
    plataforma.avisarEspera?.(true);
  });
}

const gruposCarregados = new Set();

/** Os pacotes de um grupo (os do PDF só vêm no primeiro PDF): depois, a
 *  extensão, se a houver, confere também o que se carregou. */
async function carregarPacotes(grupo) {
  await python.carregar(grupo);
  if (gruposCarregados.has(grupo)) return;
  gruposCarregados.add(grupo);
  document.dispatchEvent(new CustomEvent('privada:python'));
}

/** Lê os documentos da mensagem *m* da pessoa como o chat (anexos.js): o texto
 *  vai com ela e, se for grande, lê-se uma vez para as fichas. Devolve {erro}
 *  (a mostrar), {semFichas: true} (as fichas falharam: o texto vai inteiro se
 *  couber no pedido, ver enviar) ou {}; com o «Parar» (*sinal*), RespostaParada. */
async function lerOsDocumentos(conversa, m, documentos, caixa, sinal) {
  mostrar(caixa, textoDosAnexos('a_ler', LINGUA));
  const lidos = await lerAnexos(documentos, { python: { ...python, carregar: carregarPacotes },
    novoId: ficheirosDaConversa(conversa).novoId });
  if (sinal.aborted) throw new RespostaParada();
  if (lidos.erro) return { erro: lidos.erro };
  if (lidos.digitalizadas.length || lidos.imagens.length) {
    // As páginas só com imagem passam a texto já, todas, como no chat (30/10/2026, pdf.js) — e as imagens dentro
    // de um Word, PowerPoint ou Excel (02/11/2026).
    await renovarSePreciso();
    const comoLer = { python, desenhar: desenharPaginas, chamar: (pedido) => chamarParaAsPaginas(pedido, sinal),
      etapa: (etapa) => mostrar(caixa, etapa), lingua: LINGUA };
    try {
      lidos.contexto = await lerAsPaginas(lidos, documentos, comoLer);
    } catch (e) {
      if (String(e?.status) === '402' || e instanceof RespostaParada || sinal.aborted) throw e;
      // O pdf.js ou o Python falhou: as páginas ficam por ler, com o aviso do chat.
      avisos.seFalhar('paginas', e);
      lidos.contexto = await lerAsPaginas(lidos, [], comoLer);
    }
    if (sinal.aborted) throw new RespostaParada();
  }
  Object.assign(m, { anexos: lidos.anexos, contextoDosAnexos: lidos.contexto });
  const memoria = bytesDosAnexos(conversa);
  lidos.anexos.forEach((a, i) => memoria.set(a.id, documentos[i].dados));
  if (lidos.contexto.length <= LIMITES_DOS_ANEXOS.LIMIAR_FICHAS_CHARS) return {};
  // Anexo grande: lê-se por inteiro UMA vez para uma ficha por anexo, e o
  // texto deixa de ir a cada mensagem seguinte (como no chat).
  await renovarSePreciso();
  const fichas = await fazerFichas(lidos.contexto, m.texto, { python,
    chamar: (mensagens) => chamarParaAsFichas(mensagens, sinal), etapa: (etapa) => mostrar(caixa, etapa),
    lingua: LINGUA });
  if (sinal.aborted) throw new RespostaParada();
  if (fichas) {
    m.fichasDosAnexos = fichas;
    return {};
  }
  // Sem fichas, o texto vai inteiro se couber no pedido (D7, 05/12/2026: até 250 000 carateres).
  return { semFichas: true };
}

/** *entradaExistente* e *caixaExistente*: a mensagem escrita a meio que passa a ser a pergunta seguinte; *porLer*: o que
 *  se escreveu a meio de uma que ainda não tinha saído quando o ecrã fechou; *deAntes*: a espera que continua (criarEspera),
 *  de que quem chama tem o trinco. */
async function enviar(texto, { maximo = false, imagens = [], documentos = [], entradaExistente = null,
  caixaExistente = null, porLer = [], deAntes = null } = {}) {
  const conversa = atual;
  // Os ficheiros que esta resposta fizer (create_file, append_to_file, edit_document).
  const ficheiros = new Map();
  if (maximo && nivelDa(conversa) !== NIVEL_MAXIMO) {
    conversa.nivel = NIVEL_MAXIMO;
    conversa.nivelMaximo = true;
    mostrarNivel();
  }
  const nivel = nivelDa(conversa);
  // A mensagem que a pessoa escreveu a meio e o fim da resposta apanhou (08/12/2026): já está na conversa, com o balão
  // dela; passa a pergunta normal sem se duplicar, e a nota da entrega sai.
  const minha = entradaExistente || { papel: 'eu', texto, ...(imagens.length ? { imagens } : {}) };
  if (entradaExistente) {
    entradaExistente.aMeio = null;
    // A nota «A seguir» fica um instante à vista (o ecrã desenha-a) e só depois sai (08/12/2026).
    setTimeout(() => caixaExistente.querySelector('.a-meio')?.remove(), NOTA_A_SEGUIR_MS);
  } else {
    conversa.mensagens.push(minha);
    mensagem('eu', texto, { imagens, anexos: documentos });
  }
  const caixa = mensagem('recato', '…');
  caixaDaResposta = caixa;
  escreverAMeio(...porLer);
  const espera = criarEspera(conversa, { ficheiros, deAntes });
  const pergunta = entradaExistente ? null : minha;
  await correrResposta(conversa, caixa, { ficheiros, espera, pergunta, trincada: !!deAntes, preparar: async (sinal) => {
    // Se o ecrã fechar já aqui, quem volta manda a mensagem outra vez (com os documentos).
    await espera.preparar({ texto, maximo, imagens,
      documentos: documentos.map((d) => ({ nome: d.nome, mime: d.mime, dados: b64(d.dados) })) });
    const lidos = documentos.length ? await lerOsDocumentos(conversa, minha, documentos, caixa, sinal) : {};
    if (lidos.erro) return { erro: lidos.erro };
    // As ações da app onde a janela está (30/11/2026): as de agora, que a app pode ter trocado.
    const acoes = await lerAsAcoesDaApp(sinal);
    if (sinal.aborted) throw new RespostaParada();
    // O texto dos documentos vai como no chat (comOsAnexos): inteiro enquanto couber no pedido, com o sistema e
    // todas as ferramentas que podem ir (D7, 05/12/2026).
    const sistema = instrucoes(conversa, acoes);
    // A língua de quem escreve, pelo nome, logo antes da mensagem dela (24/12/2026, lingua.js).
    const linha = linhaDaLingua(conversa.mensagens, LINGUA);
    const resto = pedidoAoModelo([{ role: 'system', content: sistema + linha }], { comFicheiros: true, comFichas: true,
      acoes: ferramentasDaJanela(acoes, LINGUA) });
    const historico = comOsAnexos(semAsPorLer(conversa.mensagens, aMeio),
      { orcamento: orcamentoDoHistorico([resto.messages, resto.tools]) });
    // As fichas falharam e o texto não cabe no pedido: responder sem ele era responder sem o documento (como no chat).
    if (lidos.semFichas && historico.at(-1)?.semOTextoDosAnexos) {
      return { erro: textoDosAnexos('erro_por_ler', LINGUA) };
    }
    // As imagens da conversa que cabem no pedido, como no chat (D7, 05/12/2026), vão ao Flash; o pedido diz se vão.
    // As que não cabem descrevem-se uma vez, como no chat (V37, D7, 06/12/2026): a descrição fica na conversa (no
    // aparelho, como o resto) e vai como texto nas respostas seguintes.
    conversa.descricoes ||= new Map();
    const comoVai = () => paraOModelo(sistema, historico,
      { bytesPorPedido: HISTORICO.IMAGENS_BYTES_POR_PEDIDO, descricoes: conversa.descricoes });
    let pedido = comoVai();
    if (pedido.deFora.length) {
      await descreverImagens(conversa, pedido.deFora, caixa, sinal);
      pedido = comoVai();
    }
    const { mensagens, bytesImagens } = pedido;
    mostrar(caixa, bytesImagens ? t('a_ver_imagens') : nivel === NIVEL_MAXIMO ? t('a_pensar_maximo') : '…');
    return { mensagens: comALinhaDaLingua(mensagens, linha), bytesImagens, acoes };
  } });
}

/**
 * Uma resposta, do 1.º pedido ao fim, com o «Parar»: *preparar(sinal)* devolve
 * {mensagens, bytesImagens, acoes} para o modelo (ou {erro}, a mostrar; *acoes*:
 * as da app, na janela); *espera* é a dela (criarEspera). Acabada — mostrada,
 * parada ou falhada de vez —, deixa de esperar por quem fechou o ecrã.
 * *trincada*: quem chama já tem o trinco dela.
 */
async function correrResposta(conversa, caixa, { ficheiros, espera, preparar, trincada = false, pergunta = null }) {
  aResponder = true;
  paragem = new AbortController();
  esperaAtual = espera;
  const { signal: sinal } = paragem;
  aplicarCaixa();
  // Na app: daqui até ao fim, a resposta continua com a app fechada ou o ecrã desligado. Na página e na extensão, o
  // servidor continua-a se o separador fechar (espera.js).
  plataforma.avisarTrabalho?.(true);
  let bytesImagens = 0;
  const correr = async () => {
    // O que as ações da app deram nesta resposta: a nota que fica com ela, só para o modelo (acoes.js, notaDasAcoes).
    const feitas = [];
    const comANota = () => (feitas.length ? { nota: notaDasAcoes(feitas, LINGUA) } : {});
    // Sem resposta, a pergunta sai da conversa, e a pessoa volta a fazê-la. Fica se escreveu mais alguma coisa a meio: sem a
    // pergunta, o modelo não sabia do que se falava (24/12/2026).
    const tirarAPergunta = () => {
      if (conversa.mensagens.at(-1) === pergunta) conversa.mensagens = conversa.mensagens.slice(0, -1);
    };
    try {
      const preparado = await preparar(sinal);
      if (preparado.erro) {
        tirarAPergunta();
        mostrar(caixa, preparado.erro);
        return;
      }
      ({ bytesImagens } = preparado);
      espera.bytesImagens = bytesImagens;
      const acoes = preparado.acoes || [];
      await renovarSePreciso();
      // A nota das ações é só para o modelo: se ele a copiar para a resposta, sai (acoes.js, semNotaDasAcoes).
      const resposta = semNotaDasAcoes(await responder({
        acoes: acoes.length ? acoesDaResposta(acoes, caixa, sinal, feitas) : null,
        mensagens: preparado.mensagens,
        nivel: nivelDa(conversa),
        pedir: espera.pedir,
        sinal,
        // Com o saldo todo reservado por outras respostas (429), não é a rede: diz-se que espera por elas.
        aoSemRede: (_tentativa, erro) => mostrar(caixa, t(eSaldoEmUso(erro) ? 'saldo_em_uso_espera' : 'sem_rede')),
        // Um fluxo que acaba sem o fim: o servidor diz se foi o saldo a cortá-lo (14/11/2026).
        corte: (fluxo) => servidor.corteDoFluxo(fluxo),
        confirmar: confirmacaoDaConversa(conversa, {
          perguntar: (pedido) => confirmarPesquisa(pedido, caixa),
          semPerguntar: (pedido) => linhaSemPerguntar(pedido, caixa),
          aoMudar: () => {
            if (conversa === atual) mostrarWebSemPerguntar();
          },
        }),
        pesquisar: async (nome, argumentos) => {
          const aceitar = aceitarOsResultados(conversa);
          mostrar(caixa, t('a_pesquisar'));
          await renovarSePreciso();
          const resultado = await servidor.pesquisar(nome, argumentos);
          conhecerEnderecos(conversa, resultado);
          aceitar(resultado);
          return resultado;
        },
        aoEscrever: (parcial) => mostrar(caixa, semNotaDasAcoes(parcial)),
        aoGastar: (usage, pedido) => servidor.consumo(usage, bytesImagens, pedido).catch(() => {}),
        ficheiros: ficheirosDaConversa(conversa),
        aoFicheiro: (ficheiro, dados) => {
          ficheiros.set(ficheiro.id, { ...ficheiro });
          guardarBytes(ficheiro, dados);
        },
        anexos: anexosDaConversa(conversa, (etapa) => mostrar(caixa, etapa), preparado.mensagens),
        lingua: LINGUA,
        aoEtapa: (etapa) => mostrar(caixa, etapa),
        // Os formatos que a pessoa pediu e os ficheiros que a resposta já fez antes de o ecrã fechar: a entrega.
        pedidoDaPessoa: conversa.mensagens.findLast((m) => m.papel === 'eu' && !m.aMeio)?.texto || '',
        jaEntregues: [...ficheiros.values()],
        // A mensagem que a pessoa escreveu a meio (08/12/2026): esta ronda já a leva, e o modelo continua com ela.
        novasMensagens: () => {
          const daConversa = espera.aRetomar() ? [] : aMeio.filter((m) => m.conversa === conversa);
          if (!daConversa.length) return [];
          aMeio = aMeio.filter((m) => m.conversa !== conversa);
          for (const m of daConversa) m.entrada.aMeio = 'entregue';
          // A função no replace: um texto com «$&» ou «$'» sairia trocado com uma string de substituição.
          return daConversa.map((m) => ({ role: 'user', content: t('mensagem_a_meio').replace('%s', () => m.texto) }));
        },
      }));
      mostrar(caixa, resposta);
      const feitos = [...ficheiros.values()];
      if (feitos.length) caixa.append(el('div', { classe: 'ficheiros' }, ...feitos.map(botaoDoFicheiro)));
      conversa.mensagens.push({ papel: 'recato', texto: resposta, ...(feitos.length ? { ficheiros: feitos } : {}),
        ...comANota() });
    } catch (e) {
      if (e instanceof RespostaParada || sinal.aborted) {
        // Parada no «Parar», como no chat do Recato: fica o que já tinha
        // escrito, e os ficheiros que já fez, com a nota; a pergunta também.
        const parcial = semNotaDasAcoes(e?.texto || '').trim();
        const parada = parcial ? `${parcial}\n\n${t('interrompida')}` : t('interrompida');
        mostrar(caixa, parada);
        const feitos = [...ficheiros.values()];
        if (feitos.length) caixa.append(el('div', { classe: 'ficheiros' }, ...feitos.map(botaoDoFicheiro)));
        conversa.mensagens.push({ papel: 'recato', texto: parada, ...(feitos.length ? { ficheiros: feitos } : {}),
          ...comANota() });
      } else if (e instanceof RespostaSemSaldo) {
        // Cortada a meio pelo saldo (14/11/2026), como no chat do Recato: fica o que já tinha escrito, e os ficheiros
        // que já fez, com a nota de porquê — o saldo acabou, ou o que resta está reservado por outras respostas em
        // curso (pede-se «continua» quando acabarem). A pergunta também fica.
        const parcial = semNotaDasAcoes(e.texto || '').trim();
        const nota = e.motivo === 'saldo_em_uso' ? t('saldo_em_uso_a_meio') : await textoSemSaldo({ aMeio: true });
        const cortada = parcial ? `${parcial}\n\n${nota}` : nota;
        mostrar(caixa, cortada);
        const feitos = [...ficheiros.values()];
        if (feitos.length) caixa.append(el('div', { classe: 'ficheiros' }, ...feitos.map(botaoDoFicheiro)));
        conversa.mensagens.push({ papel: 'recato', texto: cortada, ...(feitos.length ? { ficheiros: feitos } : {}),
          ...comANota() });
      } else {
        tirarAPergunta();
        // Em ciclo (pesquisa.js, RespostaEmCiclo), o carteiro também para: cortar a leitura não chega, ele
        // continuava a receber e a guardar a resposta até ao teto (30/10/2026: 25 min e 43 MB de «!!!!»).
        if (e?.codigo === 'ciclo') esperaAtual?.parar();
        avisos.seFalhar('responder', e);
        // Sem recurso: se o Flash (ou o GLM-5.3) falha, a resposta falha.
        caixa.textContent = String(e?.status) === '402' ? await textoSemSaldo()
          : t(bytesImagens ? 'erro_imagens' : 'erro');
      }
    } finally {
      aResponder = false;
      paragem = null;
      esperaAtual = null;
      caixaDaResposta = null;
      // O que a pessoa escreveu a meio e o fim da resposta apanhou (08/12/2026): passa para depois dela — ficava antes,
      // e o modelo lia-o fora do sítio (24/12/2026). A primeira segue como a pergunta seguinte, com a nota «A seguir» até
      // a resposta nova começar; as outras, na 1.ª ronda dela.
      const porSeguir = conversa === atual ? aMeio.filter((m) => m.conversa === conversa) : [];
      let seguinte = null;
      if (porSeguir.length) {
        const [primeira] = porSeguir;
        conversa.mensagens = comAsPorLerNoFim(conversa.mensagens, porSeguir);
        $('mensagens').append(...porSeguir.map((m) => m.caixa));
        aMeio = aMeio.filter((m) => m !== primeira);
        primeira.caixa.querySelector('.a-meio').textContent = t('a_meio_seguir');
        seguinte = enviar(primeira.texto, { entradaExistente: primeira.entrada, caixaExistente: primeira.caixa,
          deAntes: espera }).catch((e) => avisos.seFalhar('responder', e));
      }
      aplicarCaixa();
      trabalhoAcabou();
      // Mostrada à pessoa, já não espera por ninguém: com o ecrã escondido (no Android, o separador fechado fica
      // vivo uns segundos e acaba-a sozinho) fica à espera até ele voltar à vista — e, se morrer antes, quem voltar
      // tem-na lá (30/10/2026). Até 19/11/2026, com o histórico aberto, acabava logo que a conversa ficava gravada.
      // Quando volta à vista, outro separador já a pode ter continuado: só se apaga o que ainda é deste (24/12/2026).
      await (seguinte || quandoAVista(document, () => espera.acabar(),
        () => comTrinco(espera.id, () => espera.acabar({ seForMeu: true }))));
    }
  };
  if (trincada) await correr();
  else await comTrinco(espera.id, correr);
}

/** Continua a resposta que ficou à espera neste aparelho (*registo*, espera.js):
 *  mostra a conversa dela e lê do servidor a ronda que estava a chegar, ou
 *  manda outra vez a mensagem que nem chegou a sair. */
async function retomar(registo) {
  const conversa = { ...registo.conversa, mensagens: [...registo.conversa.mensagens],
    descricoes: new Map(registo.conversa.descricoes || []) };
  mostrarConversa(conversa);
  const porLer = registo.porLer || [];
  if (registo.fase === 'preparar') {
    const p = registo.pedido;
    await enviar(p.texto, { maximo: p.maximo, imagens: p.imagens || [], porLer, deAntes: registo,
      documentos: (p.documentos || []).map((d) => ({ ...d, dados: de64(d.dados) })) });
    return;
  }
  const ficheiros = new Map((registo.ficheiros || []).map((f) => [f.id, f]));
  const caixa = mensagem('recato', '…');
  // Uma mensagem escrita a meio entra antes deste balão (08/12/2026).
  caixaDaResposta = caixa;
  escreverAMeio(...porLer);
  const espera = criarEspera(conversa, { ficheiros, deAntes: registo });
  // Sem `finally` a limpar: é a `correrResposta` que o faz no fim, e um `finally` aqui apagava o balão de uma resposta nova
  // que o fim desta tivesse começado.
  await correrResposta(conversa, caixa, { ficheiros, espera, trincada: true,
    preparar: async (sinal) => ({ mensagens: registo.ronda.mensagens, bytesImagens: registo.bytesImagens || 0,
      acoes: await lerAsAcoesDaApp(sinal) }) });
}

/** A resposta que ficou à espera neste aparelho (o ecrã fechou a meio); com várias, a mais nova das que nenhum outro
 *  separador tem (24/12/2026: com um a responder à mais nova, este ficava vazio até ele acabar). Se todas têm quem esteja
 *  com elas (no Android, também o separador que se fechou e ainda está vivo), a primeira que ficar livre. Só se continua a
 *  que ainda estiver à espera — o outro pode já a ter mostrado à pessoa (30/10/2026) — e com este ecrã ainda sem
 *  mensagens: a conversa que a pessoa lá tivesse saía da vista e do que vai ao modelo (24/12/2026). Também não entra num
 *  ecrã em que ela já tenha alguma coisa por enviar: a pergunta que escrevia, para uma conversa nova, ia para essa. As
 *  outras ficam para quando ela voltar a abrir um ecrã. */
async function retomarEsperas() {
  const vazio = () => !$('mensagens').querySelector('.msg');
  // O que está na caixa logo ao abrir não conta: é o rascunho que o browser repõe quando a página se recarrega.
  const reposto = $('texto').value.trim();
  const porMandar = () => {
    const texto = $('texto').value.trim();
    return Boolean((texto && texto !== reposto) || porEnviar.length || documentosPorEnviar.length);
  };
  const lista = () => esperas.lista().catch(() => []);
  const continuar = (id, opcoes) => comTrinco(id, async () => {
    const registo = (await lista()).find((r) => r.id === id);
    if (registo && vazio() && !porMandar()) await retomar(registo);
  }, opcoes);
  const ids = (await lista()).reverse().map(({ id }) => id);
  for (const id of ids) await continuar(id, { seLivre: true });
  await Promise.all(ids.map((id) => continuar(id)));
}

// ── o histórico que saiu (19/11/2026) ─────────────────────────────────

/** De 22/10 a 19/11/2026, quem guardava as conversas privadas tinha neste
 *  aparelho a cópia da chave do histórico (fechada pelo chip do telemóvel ou
 *  pela chave do browser) e, quem disse «Agora não», essa resposta. O
 *  histórico saiu e as conversas guardadas apagaram-se no servidor
 *  (fs_chat_autonomo, migração 1.0.59.0): o que ficou aqui apaga-se, e quem
 *  o tinha ligado vê o aviso uma vez. */
function esquecerOHistorico() {
  let tinha = false;
  try {
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const nome = localStorage.key(i);
      if (nome === 'privada.recusou_o_historico' || nome?.startsWith('privada.chave.')) {
        tinha ||= nome.startsWith('privada.chave.');
        localStorage.removeItem(nome);
      }
    }
  } catch {
    // Sem armazenamento: não há nada para apagar.
  }
  // Quem o tinha ligado neste aparelho fica a saber, uma vez, porque já não vê as conversas.
  if (tinha) linha(t('historico_apagado'), [['OK', () => linha(null)]]);
}

// ── a janela do Recato dentro do site de um programador (29/11/2026) ──

/** O topo da janela: o «×» que fecha o painel no site (carregador.js) e o «Funciona com Recato». */
function prepararAJanela() {
  document.documentElement.classList.add('na-janela');
  $('fechar-janela').hidden = false;
  $('fechar-janela').addEventListener('click', () => plataforma.avisarOSite('fechar'));
  // O Esc também fecha o painel com o foco cá dentro (o da app não chega ao <iframe>); o menu do nível fecha primeiro.
  document.addEventListener('keydown', (evento) => {
    if (escFechaAJanela(evento, { menuAberto: !$('menu-nivel').hidden })) plataforma.avisarOSite('fechar');
  });
  $('funciona-com').hidden = false;
}

/** A janela não abre aqui (*motivo*, um texto: 'sem_sessao', 'nao_autorizada', 'sem_saldo' ou 'limite_do_mes'): diz
 *  porquê e não vai à caixa-forte. A caixa de escrita fica desligada (só se liga quando a caixa-forte está verificada). */
function pararAJanela(motivo) {
  document.documentElement.classList.add('janela-parada');
  estado(t(motivo), 'erro');
  // O aviso de privacidade dá lugar à mesma frase, no meio da janela (estilo.css, .janela-parada).
  document.querySelector('#mensagens .aviso').textContent = t(motivo);
}

/** O título, a cor e o logótipo da empresa (a chave dela, no Recato). */
function aplicarAspeto(aspeto) {
  const raiz = document.documentElement;
  const cor = corValida(aspeto.cor);
  raiz.style.setProperty('--cor-da-janela', cor);
  raiz.style.setProperty('--sobre-cor-da-janela', corPorCima(cor));
  const titulo = (typeof aspeto.titulo === 'string' && aspeto.titulo.trim()) || t('titulo');
  document.querySelector('.titulo').textContent = titulo;
  document.title = titulo;
  // Só imagens em data: (o CSP do ecrã não deixa outras): é assim que o Recato as manda.
  if (typeof aspeto.logotipo === 'string' && aspeto.logotipo.startsWith('data:image/')) {
    $('logotipo').src = aspeto.logotipo;
    $('logotipo').hidden = false;
  }
}

/** O texto de quando o saldo não deixou responder: um 402, ou a resposta cortada a meio (*aMeio*). Na janela diz-se
 *  porquê (03/12/2026, o Pedro: «deve avisar que a conta não tem saldo»), e o aspeto sabe-o: quem paga a chave chegou
 *  ao limite do mês que o titular lhe pôs, ou a conta não tem saldo — que é o que fica se o aspeto não responder. */
async function textoSemSaldo({ aMeio = false } = {}) {
  let motivo = null;
  if (NA_JANELA) {
    try {
      ({ motivo } = await servidor.aspeto());
    } catch {
      motivo = null;
    }
  }
  return t(chaveDoSemSaldo(motivo, { aMeio }));
}

/** O aspeto da empresa e se a janela pode abrir aqui: o site onde está tem de ser um dos que a chave autoriza, e a
 *  conta tem de ter saldo (o único limite da janela, com o limite do mês de quem paga a chave, se o titular lho pôs).
 *  Senão diz porquê, sem ir à caixa-forte. */
async function aJanelaPodeAbrir() {
  let aspeto;
  try {
    aspeto = await servidor.aspeto();
  } catch {
    pararAJanela('sem_sessao');
    return false;
  }
  aplicarAspeto(aspeto);
  if (!siteAutorizado(aspeto.sites, plataforma.site)) {
    pararAJanela('nao_autorizada');
    return false;
  }
  if (!aspeto.disponivel) {
    pararAJanela(chaveDoSemSaldo(aspeto.motivo));
    return false;
  }
  return true;
}

// ── o arranque ───────────────────────────────────────────────────────

async function arrancar() {
  esquecerOHistorico();
  // Na página web não há prova de que o código é o publicado: diz-se às
  // claras (a extensão, se a pessoa a tiver, confere-a e muda a faixa).
  $('faixa').hidden = plataforma.onde !== 'web';
  // «Voltar ao Recato» (pedido do Pedro, 27/10/2026): no browser, o mesmo
  // separador volta às conversas normais da conta. Na app não aparece: o
  // «voltar» do Android fecha este ecrã, e uma ligação para fora abria o browser.
  // Na janela de um site também não: quem conversa não tem conta no Recato.
  $('voltar-ao-recato').href = enderecoDoRecato(null);
  $('voltar-ao-recato').hidden = plataforma.onde === 'app' || NA_JANELA;
  if (NA_JANELA) prepararAJanela();
  // A sessão e o endereço do carteiro vêm do Recato aberto com a conta
  // (/fs_chat/privada/sessao), pela app, pela extensão ou pela ligação; na
  // janela de um site, é o passe que o site pôs na ligação.
  let dados;
  try {
    dados = await plataforma.pedirSessao();
  } catch {
    if (NA_JANELA) pararAJanela('sem_sessao');
    else estado(t('sem_sessao'), 'erro');
    return;
  }
  $('voltar-ao-recato').href = enderecoDoRecato(dados.carteiro);
  sessao = dados.sessao;
  expira = Date.now() / 1000 + (dados.prazo || 0);
  servidor = criarServidor(dados.carteiro, () => sessao);
  avisos.ligar((campos) => servidor.avisarFalha(campos));
  if (NA_JANELA && !(await aJanelaPodeAbrir())) return;
  // As ações da app (30/11/2026): perguntadas já, para o aviso do topo dizer logo se a app as tem.
  if (NA_JANELA) lerAsAcoesDaApp().catch(() => {});
  cliente = new PrivatemodeAI({
    auth: () => ({ type: 'apiKey', value: sessao }),
    apiBaseURL: dados.carteiro,
    dangerouslyAllowBrowser: true,
    browserWasmURL: './privatemode.wasm',
    wasmURL: './privatemode.wasm',
    expectedWasmHash: WASM_SHA256,
    enableWasmLogging: false,
    openAIOptions: { timeout: SEM_PRAZO_MS },
    onSecretUpdate: (segredo) => {
      ultimoSegredo = segredo;
    },
  });
  try {
    await cliente.verify();
  } catch (e) {
    // Sem rede, ou o servidor a recusar, é do ambiente; o resto (a prova da caixa-forte que não confere, um
    // defeito) tem de chegar a quem mantém o ecrã: sem ela ninguém consegue conversar.
    if (!eDaRede(e) && e?.status === undefined && navigator.onLine !== false) avisos.avisar('verificar', 'acao', e);
    estado(t('falhou'), 'erro');
    return;
  }
  // O segredo de cifra já agora, e não só no 1.º pedido (29/10/2026): quem fecha logo a seguir a enviar tem a
  // resposta guardada à espera, e ela abre-se com ele (espera.js). Se falhar, o SDK fá-lo no 1.º pedido.
  await cliente.refreshSecret().catch(() => {});
  // As respostas à espera (espera.js) antes de se poder enviar (30/10/2026, achado no Chrome do Android: quem
  // enviava logo, antes de elas estarem prontas, ficava sem a espera guardada e, ao fechar, sem a resposta).
  esperas = criarEsperas({ armazem: armazemIndexedDB(), fechar: plataforma.fechar, abrir: plataforma.abrir,
    conta: dados.carteiro });
  estado(t('verificada'), 'ok');
  pronta = true;
  aplicarCaixa();
  const enviarOTexto = (opcoes = {}) => {
    abrirMenuNivel(false);
    const texto = $('texto').value.trim();
    if (!texto && !porEnviar.length && !documentosPorEnviar.length) return;
    // Com a resposta a caminho (08/12/2026), a mensagem entra no mesmo pedido, na ronda seguinte do modelo: aparece já na
    // conversa e não espera pelo fim. Os anexos que estejam por juntar ficam para a pergunta seguinte.
    if (aResponder) {
      if (!texto) return;
      $('texto').value = '';
      escreverAMeio(texto);
      aplicarCaixa();
      return;
    }
    if ($('enviar').disabled) return;
    $('texto').value = '';
    const imagens = porEnviar;
    const documentos = documentosPorEnviar;
    porEnviar = [];
    documentosPorEnviar = [];
    mostrarPorEnviar();
    $('aviso-anexos').textContent = '';
    enviar(texto, { ...opcoes, imagens, documentos });
  };
  $('anexar').addEventListener('click', () => $('ficheiros').click());
  $('ficheiros').addEventListener('change', async () => {
    // O campo só se limpa depois de os ficheiros estarem lidos (e assim o
    // mesmo pode voltar a ser escolhido).
    await juntarFicheiros([...$('ficheiros').files]);
    $('ficheiros').value = '';
  });
  $('caixa').addEventListener('submit', (evento) => {
    evento.preventDefault();
    enviarOTexto();
  });
  $('parar').addEventListener('click', pararResposta);
  // Na app, o «Parar» da notificação de quando a app está fechada (TrabalhoPrivadoServico).
  document.addEventListener('privada:parar', pararResposta);
  // Como no chat do Recato e no Recato Code (23/11/2026, pedido do Pedro): o
  // Enter envia e o Shift+Enter muda de linha; o Ctrl/Cmd+Enter também envia
  // e, com Shift, a pensar ao máximo (a conversa fica no «Máximo»).
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const comTeclado = !matchMedia('(pointer: coarse)').matches;
  // O botão é «Enviar» ou «Parar» conforme há texto (08/12/2026).
  $('texto').addEventListener('input', () => aplicarCaixa());
  $('texto').addEventListener('keydown', (evento) => {
    const tecla = teclaDaCaixa(evento, { comTeclado });
    if (!tecla) return;
    evento.preventDefault();
    enviarOTexto({ maximo: tecla === 'maximo' });
  });
  // A dica da pílula diz a tecla, só com teclado (no telemóvel não há).
  $('nivel').title = comTeclado ? t('nivel_dica').replace('%s', `${mac ? 'Cmd' : 'Ctrl'}+Shift+Enter`)
    : t('nivel_titulo');
  $('nivel').addEventListener('click', () => abrirMenuNivel($('menu-nivel').hidden));
  $('nivel-baixo').addEventListener('click', () => escolherNivel(NIVEL_BAIXO));
  $('nivel-alto').addEventListener('click', () => escolherNivel(NIVEL_ALTO));
  $('nivel-maximo').addEventListener('click', () => escolherNivel(NIVEL_MAXIMO));
  $('tirar-web').addEventListener('click', voltarAPerguntar);
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') abrirMenuNivel(false);
  });
  document.addEventListener('click', (evento) => {
    if (!evento.target.closest?.('.nivel')) abrirMenuNivel(false);
  });
  // A resposta que ficou a meio quando o ecrã fechou (28/10/2026): continua aqui.
  await retomarEsperas();
}

arrancar();

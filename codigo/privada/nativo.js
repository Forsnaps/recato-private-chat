// A conversa com a parte nativa da app (ConversaPrivadaActivity): a sessão da
// conversa privada e a chave do chip de segurança do telemóvel, que fecha a
// chave das respostas à espera guardada neste telemóvel (espera.js). A chave
// do chip nunca sai de lá e só esta app a pode usar; daqui só vão os bytes a
// fechar ou a abrir. Até 19/11/2026 fechava também a cópia da chave do
// histórico, e a app confirmava que era a pessoa antes de um código de
// recuperação novo (confirmarAPessoa): o histórico saiu nesse dia.
import { b64, de64 } from './bytes.js';

const pendentes = new Map();
let proximo = 1;

function pedir(pedido) {
  const nativo = globalThis.RecatoNativo;
  if (!nativo) return Promise.reject(new Error('sem_app'));
  nativo.onmessage = (evento) => {
    const dados = JSON.parse(evento.data);
    const resolver = pendentes.get(dados.id);
    pendentes.delete(dados.id);
    if (resolver) resolver(dados);
  };
  return new Promise((resolve) => {
    const id = proximo++;
    pendentes.set(id, resolve);
    nativo.postMessage(JSON.stringify({ ...pedido, id }));
  });
}

export const pedirSessao = () => pedir({ tipo: 'sessao' });

async function comOChip(tipo, dados) {
  const r = await pedir({ tipo, dados });
  if (r.erro) throw new Error(r.erro);
  return r.dados;
}

/** Fecha *bytes* com a chave do chip deste telemóvel: o texto que devolve só
 *  esta app, neste telemóvel, o consegue voltar a abrir. */
export const fecharNoTelemovel = (bytes) => comOChip('telemovel_fechar', b64(bytes));

export const abrirNoTelemovel = async (fechado) => de64(await comOChip('telemovel_abrir', fechado));

/** Guarda um ficheiro feito na conversa (27/10/2026) nas Transferências do
 *  telemóvel: os bytes vão daqui para a parte nativa, nunca para a rede. */
export async function guardarFicheiro(nome, mime, dados) {
  const r = await pedir({ tipo: 'guardar_ficheiro', nome, mime, dados: b64(dados) });
  if (r.erro) throw Object.assign(new Error(r.erro), { codigo: r.erro });
}

/** De quanto em quanto tempo uma resposta a trabalhar dá sinal de vida à app (D7, 05/12/2026): o telemóvel fica
 *  acordado enquanto os sinais chegarem e adormece quando eles param (TrabalhoPrivadoServico, SILENCIO_MS), em vez
 *  de ao fim de 3 horas. O sinal é o aviso do começo outra vez: a app que já sabe que a resposta trabalha (e a do
 *  iPhone) não faz mais nada com ele. À espera do «sim» da pessoa não há sinais: não há trabalho. */
export const SINAL_DE_VIDA_MS = 60_000;

let sinais = null;
let aTrabalharAgora = false;

function pararOsSinais() {
  if (sinais !== null) clearInterval(sinais);
  sinais = null;
}

function darSinais(janela) {
  pararOsSinais();
  sinais = setInterval(() => {
    janela.RecatoNativo?.postMessage(JSON.stringify({ tipo: 'trabalho', a_trabalhar: true }));
  }, SINAL_DE_VIDA_MS);
  // No Node (os testes) o relógio não segura o processo; no browser é um número.
  sinais?.unref?.();
}

/** Diz à app que a conversa privada começou (ou acabou) uma resposta
 *  (28/10/2026, pedido do Pedro: só o «Parar» a para). Enquanto trabalha, a app
 *  mantém este ecrã vivo com a app fechada ou o ecrã desligado, com uma
 *  notificação que tem o «Parar» (TrabalhoPrivadoServico), e recebe um sinal de
 *  vida por minuto (SINAL_DE_VIDA_MS); no fim, se a app estiver fechada, avisa
 *  que a resposta está pronta. Não espera resposta. */
export function avisarTrabalho(aTrabalhar, janela = globalThis) {
  pararOsSinais();
  if (!janela.RecatoNativo) return;
  aTrabalharAgora = !!aTrabalhar;
  janela.RecatoNativo.postMessage(JSON.stringify({ tipo: 'trabalho', a_trabalhar: aTrabalharAgora }));
  if (aTrabalharAgora) darSinais(janela);
}

/** Diz à app que a resposta está (ou deixou de estar) à espera da pessoa: uma
 *  pesquisa na web que só sai com o «sim» dela (decisão do Pedro, 28/10/2026:
 *  esperar e avisar). Com a app fechada, a notificação passa a «O Recato
 *  precisa da tua resposta para continuar» e abre a conversa na pergunta.
 *  Enquanto espera, sem sinais de vida. Não espera resposta. */
export function avisarEspera(aEspera, janela = globalThis) {
  if (!janela.RecatoNativo) return;
  janela.RecatoNativo.postMessage(JSON.stringify({ tipo: 'espera', a_espera: !!aEspera }));
  if (aEspera) pararOsSinais();
  else if (aTrabalharAgora) darSinais(janela);
}


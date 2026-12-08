// Onde corre o ecrã da conversa privada (22/10/2026): na app (nativo.js), na
// extensão do browser ou na página privada.recato.ai (navegador.js). O código
// é o mesmo nos três; só muda de onde vem a sessão, quem fecha a chave das
// respostas à espera e se há prova de que o código é o publicado — na app e
// na extensão há (vem instalado com elas); na página web, só com a extensão.
//
// Desde 29/11/2026 há um quarto sítio, a janela do Recato dentro do site de um
// programador (janela.recato.ai: os mesmos ficheiros da página, com outro
// endereço). A sessão é o passe que o site lhe dá, e é ao site que pede outro.
import * as nativo from './nativo.js';
import {
  acoesDoSite, avisarOSite, carregadorDaLigacao, criarChaveDoNavegador, fazerNoSite, passeDoSite, sessaoDaExtensao,
  sessaoDaLigacao, siteDaJanela,
} from './navegador.js';

/** Quanto tempo antes de o passe de uma janela acabar se pede outro ao site (s): o passe vale uma hora. */
export const RENOVAR_O_PASSE_ANTES_S = 600;

/** 'app', 'extensao', 'janela' ou 'web'. */
export function ondeCorre(janela = globalThis) {
  if (janela.RecatoNativo) return 'app';
  if (/^(chrome|moz)-extension:$/.test(janela.location?.protocol || '')) return 'extensao';
  if (/^janela\./.test(janela.location?.hostname || '')) return 'janela';
  return 'web';
}

/** Descarrega *dados* no browser com o *nome*: um Blob local, sem rede. */
export function descarregarNoBrowser(nome, mime, dados, janela = globalThis) {
  const documento = janela.document;
  const endereco = janela.URL.createObjectURL(new janela.Blob([dados], { type: mime || 'application/octet-stream' }));
  const ligacao = documento.createElement('a');
  ligacao.href = endereco;
  ligacao.download = nome;
  ligacao.rel = 'noopener';
  documento.body.append(ligacao);
  ligacao.click();
  ligacao.remove();
  janela.setTimeout(() => janela.URL.revokeObjectURL(endereco), 60_000);
}

export function criarPlataforma(janela = globalThis) {
  const onde = ondeCorre(janela);
  if (onde === 'app') {
    return {
      onde,
      pedirSessao: nativo.pedirSessao,
      fechar: nativo.fecharNoTelemovel,
      abrir: nativo.abrirNoTelemovel,
      guardarFicheiro: nativo.guardarFicheiro,
      // A resposta continua com a app fechada ou o ecrã desligado (28/10/2026).
      avisarTrabalho: (aTrabalhar) => nativo.avisarTrabalho(aTrabalhar, janela),
      // Uma pesquisa à espera do «sim» da pessoa (decisão do Pedro, 28/10/2026): com a app fechada, a notificação
      // passa a pedir-lhe que volte.
      avisarEspera: (aEspera) => nativo.avisarEspera(aEspera, janela),
    };
  }
  const chave = criarChaveDoNavegador();
  if (onde === 'janela') {
    const site = siteDaJanela(janela);
    // Um carregador com versão (D7, 05/12/2026) responde sempre à lista das ações; lê-se já, antes de a sessão tirar a
    // ligação.
    const carregadorComVersao = carregadorDaLigacao(janela) > 1;
    return {
      onde,
      // O site onde a janela está: tem de ser um dos que a chave autoriza (aspeto.js, siteAutorizado).
      site,
      pedirSessao: async () => sessaoDaLigacao(janela),
      // O passe novo vem do site (o carteiro não renova passes de janelas).
      renovarSessao: () => passeDoSite(site, janela),
      renovarAntesS: RENOVAR_O_PASSE_ANTES_S,
      avisarOSite: (tipo) => avisarOSite(site, tipo, janela),
      // As ações da app (acoes.js, 30/11/2026): a lista e cada uma, pelo carregador, na página da app. A lista, a um
      // carregador com versão, pede-se sem prazo, até ao «Parar» (*sinal*).
      carregadorComVersao,
      acoesDaApp: ({ sinal } = {}) => acoesDoSite(site, janela, { comVersao: carregadorComVersao, sinal }),
      fazerNaApp: (nome, argumentos, opcoes) => fazerNoSite(site, nome, argumentos, opcoes, janela),
      fechar: chave.fechar,
      abrir: chave.abrir,
      guardarFicheiro: (nome, mime, dados) => descarregarNoBrowser(nome, mime, dados, janela),
      avisarTrabalho: null,
      avisarEspera: null,
    };
  }
  return {
    onde,
    pedirSessao: onde === 'extensao'
      ? () => sessaoDaExtensao(janela.browser || janela.chrome, janela)
      : async () => sessaoDaLigacao(janela),
    fechar: chave.fechar,
    abrir: chave.abrir,
    // Um ficheiro feito na conversa descarrega-se pelo browser (27/10/2026).
    guardarFicheiro: (nome, mime, dados) => descarregarNoBrowser(nome, mime, dados, janela),
    // Na página web e na extensão, fechar o separador já não acaba com a
    // resposta (28/10/2026): o servidor guarda-a cifrada e ela fica à espera
    // de quem volta (espera.js). Não há nada a avisar.
    avisarTrabalho: null,
    avisarEspera: null,
  };
}

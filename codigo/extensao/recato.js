// No Recato aberto no browser (22/10/2026): o botão «Privada» pergunta se a
// extensão está cá e, se estiver, entrega-lhe a sessão da conversa privada
// para ela abrir o ecrã que traz consigo (fundo.js). Só mensagens da própria
// página; nunca devolve nada além de «estou», «a_abrir», «aberta» e «recusada».
const api = globalThis.browser || globalThis.chrome;
const VERSAO = api.runtime.getManifest().version;
/** De quanto em quanto tempo se diz à página que o ecrã ainda está a abrir (ms). */
const SINAL_DE_VIDA_MS = 2000;

window.addEventListener('message', (evento) => {
  if (evento.source !== window || evento.origin !== location.origin) return;
  const dados = evento.data;
  if (!dados || typeof dados !== 'object') return;
  if (dados.recato_privada === 'ola') {
    window.postMessage({ recato_privada: 'estou', versao: VERSAO }, location.origin);
  } else if (dados.recato_privada === 'abrir') {
    // Sinal de vida enquanto o fundo abre o ecrã (03/12/2026, regra do Pedro: «Em todo este projeto não quero
    // limites, quero apenas a proteção do silêncio»): a página (botao_privada.js, menu_privacidade.js) espera
    // enquanto ele vier e só desiste com 5 s sem nada; até aqui desistia aos 5 s, mesmo com o ecrã a abrir num
    // browser ocupado. Um fundo que morre a meio responde null («recusada»), e o sinal para.
    const aAbrir = () => window.postMessage({ recato_privada: 'a_abrir' }, location.origin);
    aAbrir();
    const vivo = setInterval(aAbrir, SINAL_DE_VIDA_MS);
    api.runtime.sendMessage({
      tipo: 'abrir', sessao: dados.sessao, carteiro: dados.carteiro, prazo: dados.prazo, lingua: dados.lingua,
    })
      .then((r) => r, () => null)
      .then((r) => {
        clearInterval(vivo);
        window.postMessage({ recato_privada: r?.aberta ? 'aberta' : 'recusada' }, location.origin);
      });
  }
});

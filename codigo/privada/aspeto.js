// O aspeto da janela do Recato num site (29/11/2026, fs_chat_autonomo models/janela.py): a cor da empresa e a cor do
// que fica por cima dela, se o site onde a janela está é um dos que a chave autoriza e o texto de quando o saldo a para.
// Sem dependências: serve o ecrã (privada.js) e o carregador que o programador põe no site (carregador.js).

const COR = /^#[0-9a-f]{6}$/i;
/** A cor que não diz outra: a do Recato. */
export const COR_POR_OMISSAO = '#161616';
const ESCURA = '#0c0c0c';
const CLARA = '#ffffff';

/** A *cor* se for como #1A2B3C; senão a do Recato. */
export const corValida = (cor) => (typeof cor === 'string' && COR.test(cor) ? cor : COR_POR_OMISSAO);

/** A luminância relativa de uma cor #RRGGBB (WCAG 2.1). */
function luminancia(cor) {
  const canais = [1, 3, 5].map((i) => Number.parseInt(cor.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

const contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** A cor do texto por cima da *cor* da empresa: a escura ou a clara, a que contrastar mais com ela. */
export function corPorCima(cor) {
  const fundo = luminancia(corValida(cor));
  return contraste(fundo, luminancia(ESCURA)) >= contraste(fundo, luminancia(CLARA)) ? ESCURA : CLARA;
}

/** A chave do texto (textos.js) de quando o saldo para a janela, pelo *motivo* que o aspeto diz (03/12/2026, o Pedro:
 *  «deve avisar que a conta não tem saldo»): 'limite' — quem paga a chave chegou ao limite do mês que o titular lhe
 *  pôs, com saldo na conta —, ou outro qualquer (ou nenhum), a conta sem saldo. *aMeio*: a resposta foi cortada a meio. */
export function chaveDoSemSaldo(motivo, { aMeio = false } = {}) {
  if (motivo === 'limite') return aMeio ? 'limite_do_mes_a_meio' : 'limite_do_mes';
  return aMeio ? 'sem_saldo_a_meio' : 'sem_saldo';
}

/** Um endereço com asterisco da chave (29/11/2026, apps com um endereço por cliente): «https://*.dominio[:porta]». */
const COM_ASTERISCO = /^https:\/\/\*\.([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?::(\d+))?$/;

/** Se o *site* onde a janela está (a origem, como o browser a diz) é um dos *sites* da chave, ou acaba no domínio de
 *  um «https://*.dominio» dela (só os subdomínios: o próprio domínio não; a mesma porta). Sem site (a página aberta
 *  sozinha, fora de um site), nunca. */
export function siteAutorizado(sites, site) {
  if (!site || !Array.isArray(sites)) return false;
  return sites.some((autorizado) => {
    if (autorizado === site) return true;
    const asterisco = typeof autorizado === 'string' ? COM_ASTERISCO.exec(autorizado) : null;
    if (!asterisco) return false;
    let url;
    try {
      url = new URL(site);
    } catch {
      return false;
    }
    return url.protocol === 'https:' && url.port === (asterisco[2] || '') && url.origin === site
      && url.hostname.endsWith(`.${asterisco[1]}`);
  });
}

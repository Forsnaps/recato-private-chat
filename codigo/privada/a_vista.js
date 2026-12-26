// O que a pessoa lê antes de dizer «sim» (22/12/2026). Um comando, um caminho ou um endereço pode trazer carateres que
// não se vêem, ou que trocam a ordem do texto no ecrã (os que mandam escrever da direita para a esquerda): o que ela lê
// deixa de ser o que corre. Aqui cada um troca-se por uma marca que se vê («[U+202E]»). Só muda o que se mostra; o que
// corre é o que o cartão diz, com esses carateres. Sem dependências: serve a conversa privada e o Recato Code (a
// extensão e o painel).

/** Os carateres que não se vêem ou que mudam a ordem dos outros: os de controlo (menos a mudança de linha e o tab), os
 *  espaços sem largura, as marcas de direção, os «enchimentos» sem desenho e as etiquetas escondidas do Unicode. O que
 *  junta dois emojis num só (U+200D) fica como está entre dois emojis. */
const ESCONDIDOS = new RegExp('[\\u0000-\\u0008\\u000b-\\u001f\\u007f-\\u009f\\u00ad\\u034f\\u061c\\u115f\\u1160\\u17b4\\u17b5'
  + '\\u180b-\\u180f\\u200b\\u200c\\u200e\\u200f\\u2028-\\u202e\\u2060-\\u206f\\u3164\\ufeff\\uffa0\\ufff0-\\ufffb]|[\\u{e0000}-\\u{e0fff}]'
  + '|(?<![\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\ufe0f])\\u200d|\\u200d(?!\\p{Extended_Pictographic})', 'gu');

/** *texto* com os carateres escondidos à vista. Com *linhas* a false, também as mudanças de linha («⏎») e os tabs: para
 *  um texto que vai numa linha só, onde uma mudança de linha fazia parecer que o aviso dizia outra coisa. */
export function aVista(texto, { linhas = true } = {}) {
  const visto = String(texto ?? '').replace(ESCONDIDOS,
    (c) => `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`);
  return linhas ? visto : visto.replace(/\n/g, '⏎').replace(/\t/g, '⇥');
}

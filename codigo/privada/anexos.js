// Os documentos anexados à conversa privada (27/10/2026, decisão do Pedro:
// «documentos anexados: sim, junta»): PDF, Word, Excel, PowerPoint e texto.
// Leem-se e editam-se neste ecrã pelo mesmo código do chat do Recato
// (python/privada_anexos.py, com o controlador do chat tal como está), e o
// texto vai com a mensagem à caixa-forte, como no chat. Sem ecrã, para os
// testes (privada/testes/anexos.test.mjs).
//
// Como no chat:
// - o texto dos anexos vai com a mensagem (o bloco «ANEXOS DO UTILIZADOR»),
//   inteiro enquanto couber no pedido, contado como no chat (D7, 05/12/2026:
//   ia só nas 3 mensagens com anexos mais recentes); nas que já não cabem
//   ficam os nomes e os ids, e o texto procura-se com procurar_nos_anexos
//   (_fs_historico);
// - um anexo grande (mais de 20 000 carateres) lê-se UMA vez para uma ficha
//   por anexo, e daí em diante vai a ficha; o pormenor procura-se no texto
//   completo com procurar_nos_anexos;
// - os Word, Excel e PowerPoint leem-se e editam-se com read_document e
//   edit_document; a cópia editada é um ficheiro novo da conversa;
// - as páginas digitalizadas dos PDF (só com imagem) passam a texto pelo
//   modelo das imagens da caixa-forte, todas, antes da resposta (30/10/2026,
//   decisão do Pedro: «sim» ao pdf.js, que as desenha neste ecrã), e as
//   imagens dentro de um Word, PowerPoint ou Excel também (02/11/2026).
//
// O que só o ecrã tem: os bytes dos anexos ficam em memória enquanto ele está
// aberto e guardados (cifrados) com uma resposta à espera, todos os que o
// espaço do aparelho deixar (D7, 05/12/2026: era só 1 MB); sem eles o modelo
// sabe que o original já não está para ler nem editar.
import { avisos } from './falhas.js';
import DADOS from './ficheiros.json' with { type: 'json' };

/** read_document e edit_document (as do chat, FILE_TOOLS_OPENAI). */
export const COM_OS_DOCUMENTOS = new Set(['read_document', 'edit_document']);
export const FERRAMENTAS_DOS_DOCUMENTOS = DADOS.ficheiros.ferramentas
  .filter((f) => COM_OS_DOCUMENTOS.has(f.function.name));
/** procurar_nos_anexos e a regra que vai com ela (ferramenta_anexos.py). */
export const FERRAMENTA_PROCURAR = DADOS.anexos.procurar;
export const REGRA_DAS_FICHAS = DADOS.anexos.regra;
/** O tamanho a partir do qual o chat faz fichas (o número de anexos por
 *  mensagem não tem máximo desde 04/12/2026, e o texto sem ficha vai inteiro
 *  enquanto couber no pedido desde 05/12/2026: comOsAnexos). */
export const LIMITES_DOS_ANEXOS = DADOS.anexos.limites;
/** O teto de saída de uma leitura das fichas (o de uma resposta do chat). */
export const MAX_TOKENS_DAS_FICHAS = DADOS.limites.MAX_TOKENS_CHAT;
/** O que cabe num pedido, contado como no chat (D7, 05/12/2026; ficheiros.json, «historico»): o contexto dos
 *  modelos da caixa-forte, a folga do formato, o pior caso de carateres por token, o que conta cada imagem e as
 *  imagens da conversa que vão num pedido, juntas, em base64. */
export const HISTORICO = DADOS.historico;

/** Os tokens de *entradas* (mensagens ou partes de um pedido) e de *imagens*, por cima, como o chat os conta
 *  (_tokens_do_historico): o histórico pode ficar aquém do que cabia, mas nunca além. */
export const tokensDoHistorico = (entradas, imagens = 0) => Math.ceil(
  JSON.stringify(entradas).length / HISTORICO.CARATERES_POR_TOKEN_NO_PIOR) + imagens * HISTORICO.TOKENS_POR_IMAGEM;

/** Os tokens que o histórico pode levar num pedido, como no chat (_orcamento_do_historico): o contexto dos modelos
 *  da caixa-forte menos o teto de saída, a folga do formato e o *resto* do pedido (o sistema e as ferramentas). */
export const orcamentoDoHistorico = (resto) => HISTORICO.CONTEXTO - MAX_TOKENS_DAS_FICHAS
  - HISTORICO.FOLGA_DA_ENTRADA - tokensDoHistorico(resto);
/** Como o chat desenha as páginas digitalizadas e quantas lê ao mesmo tempo (paginas.js, lerAsPaginas). */
export const LIMITES_DAS_PAGINAS = DADOS.paginas;

const TEXTOS = {
  a_ler: ['A ler os anexos…', 'Reading the attachments…'],
  a_ler_parte: ['A ler os anexos (parte %(parte)s de %(partes)s)…',
    'Reading the attachments (part %(parte)s of %(partes)s)…'],
  a_editar: ['A editar %(nome)s…', 'Editing %(nome)s…'],
  a_ler_paginas: ['A ler as páginas digitalizadas: %(feitas)s de %(total)s…',
    'Reading the scanned pages: %(feitas)s of %(total)s…'],
  erro_por_ler: [DADOS.anexos.erro_por_ler, 'The attachments could not be read: the AI service did not respond. '
    + 'Please try again in a few minutes.'],
};

/** Um texto dos anexos na *lingua* ('pt' ou 'en'). */
export function textoDosAnexos(chave, lingua = 'pt', valores = {}) {
  return TEXTOS[chave][lingua === 'en' ? 1 : 0].replace(/%\((\w+)\)s/g, (_m, nome) => String(valores[nome] ?? ''));
}

/** O que o modelo lê quando o original de um anexo já não está no ecrã (o aparelho não teve espaço para o guardar
 *  com a resposta à espera, ou é de antes disso). */
export const ORIGINAL_EM_FALTA = 'o original deste ficheiro já não está guardado nesta conversa: pede ao '
  + 'utilizador que o junte outra vez';

/** Se um ficheiro escolhido vai como documento (e não como imagem). */
export const eDocumento = (ficheiro) => !String(ficheiro?.type || '').toLowerCase().startsWith('image/');
const ePdf = (anexo) => /pdf$/i.test(anexo.mime || '') || /\.pdf$/i.test(anexo.nome || '');

/**
 * Lê os documentos de uma mensagem como o chat os lê (_process_attachments):
 * *documentos* [{nome, mime, dados}] → {contexto, anexos: [{id, nome, mime,
 * tipo, editavel, tamanho}]}, ou {erro} (o texto do chat, para a pessoa).
 * *novoId()*: o número de cada um na conversa.
 */
export async function lerAnexos(documentos, { python, novoId }) {
  if (!documentos.length) return { contexto: '', anexos: [] };
  const ids = documentos.map(() => novoId());
  // O texto dos PDF lê-o o pdfminer, que só se carrega no primeiro PDF.
  if (documentos.some(ePdf)) await python.carregar('pdf');
  const r = JSON.parse(await python.lerAnexos(JSON.stringify({
    anexos: documentos.map(({ nome, mime }) => ({ nome, mime })), ids,
  }), ...documentos.map((d) => d.dados)));
  if (r.erro) return { erro: r.erro };
  const tamanhos = new Map(ids.map((id, i) => [id, documentos[i].dados?.length || 0]));
  return { contexto: r.contexto || '', anexos: (r.anexos || []).map((a) => ({ ...a, tamanho: tamanhos.get(a.id) || 0 })),
    digitalizadas: r.digitalizadas || [], imagens: r.imagens || [] };
}

/**
 * As páginas digitalizadas que lerAnexos marcou (*lidos*.digitalizadas) e as
 * imagens dentro de um Word, PowerPoint ou Excel (*lidos*.imagens, 02/11/2026),
 * lidas como no chat (_ler_paginas_digitalizadas, no Python do ecrã): as
 * páginas desenhadas aqui (*desenhar(dados, paginas)* → [{pagina, jpeg}], o
 * pdf.js de paginas.js), as imagens tiradas do próprio documento pelo Python, e
 * com os pedidos ao modelo das imagens feitos pelo ecrã (*chamar(pedido)* →
 * {texto, cortada}), os de vários lotes ao mesmo tempo, como no chat.
 * Devolve o texto dos anexos com cada página e imagem no lugar da marca — ou,
 * a que não se leu, com o aviso do chat. Sem saldo ou com o «Parar», o erro sobe.
 */
export async function lerAsPaginas(lidos, documentos, { python, desenhar, chamar, etapa, lingua = 'pt',
  emSimultaneo = LIMITES_DAS_PAGINAS.PAGINAS_EM_SIMULTANEO }) {
  const digitalizadas = lidos.digitalizadas || [];
  const imagens = lidos.imagens || [];
  if (!digitalizadas.length && !imagens.length) return lidos.contexto;
  const porAnexo = new Map();
  for (const [anexo, pagina] of digitalizadas) porAnexo.set(anexo, [...(porAnexo.get(anexo) || []), pagina]);
  for (const [anexo] of imagens) if (!porAnexo.has(anexo)) porAnexo.set(anexo, []);
  const anexos = [];
  const ficheiros = [];
  const paginas = [];
  for (const [anexo, numeros] of porAnexo) {
    const indice = lidos.anexos.findIndex((a) => a.id === anexo);
    const dados = documentos[indice]?.dados;
    if (!dados) continue;
    anexos.push({ id: anexo, nome: lidos.anexos[indice].nome, mime: lidos.anexos[indice].mime });
    ficheiros.push(dados);
    if (!numeros.length) continue;
    try {
      for (const { pagina, jpeg } of await desenhar(dados, numeros)) paginas.push([anexo, pagina, jpeg]);
    } catch {
      // O pdf.js não abriu este PDF: as páginas dele ficam por ler, com o aviso do chat.
    }
  }
  const total = digitalizadas.length + imagens.length;
  let feitas = 0;
  const mostrar = () => etapa?.(textoDosAnexos('a_ler_paginas', lingua, { feitas, total }));
  const respostas = {};
  const perguntar = async (extra = {}) => JSON.parse(await python.paginas(JSON.stringify({
    contexto: lidos.contexto, anexos, paginas, respostas, ...extra }), ...ficheiros));
  const ler = async (pedido) => {
    try {
      respostas[pedido.chave] = await chamar(pedido);
    } catch (e) {
      if (String(e?.status) === '402' || e?.name === 'AbortError' || e?.codigo === 'parada') throw e;
      // O erro vai inteiro (D7, 06/12/2026: eram os primeiros 500 carateres).
      respostas[pedido.chave] = { erro: e?.status ? `HTTP ${e.status}` : String(e?.message || e),
        ...(e?.emBaixo ? { emBaixo: true } : {}) };
    }
    feitas = Math.min(total, feitas + pedido.paginas.length);
    mostrar();
  };
  mostrar();
  let r = await perguntar({ planear: true });
  if (r.pedidos) {
    const fila = [...r.pedidos];
    await Promise.all(Array.from({ length: Math.min(emSimultaneo, fila.length) }, async () => {
      while (fila.length) await ler(fila.shift());
    }));
    r = await perguntar();
  }
  // Os lotes que falharam ou voltaram sem todas as páginas pedem-se outra vez, em metades (como no chat): um de
  // cada vez — menos os que se desistiu de pedir com o servidor ou o fornecedor em baixo (emBaixo).
  while (r.pausa) {
    await ler(r.pausa);
    r = await perguntar();
  }
  if (!r.fim) throw new Error(r.erro || 'paginas');
  return r.fim.contexto;
}

/**
 * As mensagens da conversa com o texto dos anexos no fim das da pessoa, como
 * o chat as manda ao modelo (_fs_historico): a ficha, se a houver (vai
 * sempre); senão o texto inteiro enquanto couber no *orcamento* (os tokens que
 * o histórico pode levar no pedido: orcamentoDoHistorico), das mensagens mais
 * recentes para as mais antigas (D7, 05/12/2026: ia só nas 3 mais recentes, e
 * até 250 000 carateres). A que já não cabe com ele vai com a nota do chat,
 * com os nomes e os ids dos ficheiros (notaSemOTexto), e fica marcada com
 * `semOTextoDosAnexos`: o texto dela procura-se com procurar_nos_anexos
 * (textoParaProcurar).
 */
export function comOsAnexos(mensagens, { orcamento = Infinity } = {}) {
  const saida = [...mensagens];
  let resto = orcamento;
  for (let i = mensagens.length - 1; i >= 0; i -= 1) {
    const m = mensagens[i];
    const daPessoa = m.papel === 'eu';
    // O que a mensagem gasta, como vai ao modelo (imagens.js, paraOModelo: a nota das ações vai com a resposta).
    const custo = (texto) => tokensDoHistorico([{ role: daPessoa ? 'user' : 'assistant',
      content: daPessoa ? texto : `${texto}${m.nota || ''}` }], m.imagens?.length || 0);
    let texto = m.texto || '';
    if (!daPessoa || !(m.fichasDosAnexos || m.contextoDosAnexos)) {
      resto -= custo(texto);
      continue;
    }
    let semOTexto = false;
    if (m.fichasDosAnexos) {
      texto += `\n\n${m.fichasDosAnexos}`;
    } else if (custo(texto + m.contextoDosAnexos) <= resto) {
      texto += m.contextoDosAnexos;
    } else {
      texto += notaSemOTexto(m.anexos);
      semOTexto = true;
    }
    resto -= custo(texto);
    saida[i] = { ...m, texto, ...(semOTexto ? { semOTextoDosAnexos: true } : {}) };
  }
  return saida;
}

/** A nota de uma mensagem cujo texto dos anexos já não cabe no pedido, a do chat (_fs_historico): os nomes e os ids
 *  dos ficheiros, pela ordem de envio — as ferramentas pedem os anexos pelo id. */
export function notaSemOTexto(anexos = []) {
  const nomes = [...anexos].sort((a, b) => a.id - b.id).map((a) => `${a.nome} → id ${a.id}`).join(', ');
  return `\n\n[Esta mensagem tinha anexos${nomes ? ` (${nomes})` : ''}; o texto deles não cabe neste pedido: `
    + 'procura nele com procurar_nos_anexos.]';
}

/** Se a conversa tem anexos com ficha (a regra da procura no texto deles entra nas instruções). */
export const temFichas = (mensagens) => mensagens.some((m) => m.papel === 'eu' && m.fichasDosAnexos);

/**
 * O texto completo dos anexos que não vai no pedido (*pedido*: as mensagens
 * dele), de onde procurar_nos_anexos lê, como no chat: o de todas as mensagens
 * com ficha (até 04/12/2026, só das últimas 5) e o das que já não couberam com
 * ele (comOsAnexos; D7, 05/12/2026), por ordem. Vê-se no próprio pedido, para
 * servir também a uma resposta que continua de um pedido guardado (espera.js).
 */
export function textoParaProcurar(mensagens, pedido = []) {
  const noPedido = pedido.map((m) => (Array.isArray(m.content)
    ? m.content.map((bloco) => bloco?.text || '').join('\n') : String(m.content || ''))).join('\n');
  return mensagens
    .filter((m) => m.papel === 'eu' && m.contextoDosAnexos
      && (m.fichasDosAnexos || !noPedido.includes(m.contextoDosAnexos)))
    .map((m) => m.contextoDosAnexos).join('\n\n');
}

/** Os ficheiros da conversa que o modelo pode ler e editar (_anexo_do_utilizador:
 *  os anexos da pessoa e os ficheiros feitos na conversa): [{id, nome, mime}]. */
export const ficheirosParaLer = (mensagens) => mensagens.flatMap((m) => [...(m.anexos || []), ...(m.ficheiros || [])])
  .filter((f, i, todos) => f?.id && todos.findIndex((g) => g.id === f.id) === i)
  .map(({ id, nome, mime }) => ({ id, nome, mime }));

/**
 * read_document, edit_document ou procurar_nos_anexos, pelo Python do ecrã
 * (_execute_file_tool e _executar_procurar_nos_anexos). Devolve {saida: o
 * JSON para o modelo, ficheiro: a cópia editada, se a houver}.
 *
 * - *ficheiros*: os da conversa (ficheirosParaLer); *bytesDe(id)*: os
 *   bytes de um deles (null se já não estão);
 * - *contexto*: o texto completo dos anexos com ficha (para a procura);
 * - *novoId()*: o número da cópia editada; *autor*: quem assina as
 *   alterações controladas; *etapa(texto)*: o que a pessoa vê.
 */
export async function ferramentaDosAnexos(nome, argumentos, { python, ficheiros = [], bytesDe, contexto = '', novoId,
  autor = '', lingua = 'pt', etapa }) {
  try {
    if (nome === 'procurar_nos_anexos') {
      return { saida: (await python.ferramentaDosAnexos(JSON.stringify({ nome, argumentos, contexto }))).saida };
    }
    const id = Number(argumentos?.attachment_id);
    const ficheiro = ficheiros.find((f) => f.id === id);
    const dados = ficheiro ? await bytesDe(id) : null;
    if (ficheiro && !dados) return { saida: JSON.stringify({ error: ORIGINAL_EM_FALTA }) };
    if (nome === 'edit_document' && ficheiro) etapa?.(textoDosAnexos('a_editar', lingua, { nome: ficheiro.nome }));
    return await python.ferramentaDosAnexos(JSON.stringify({
      nome, argumentos, autor,
      anexos: ficheiro ? [{ id, nome: ficheiro.nome, mime: ficheiro.mime }] : [],
      proximo_id: nome === 'edit_document' && ficheiro ? novoId() : null,
    }), ...(ficheiro ? [dados] : []));
  } catch (e) {
    // O Python do ecrã falhou: como no chat, o modelo lê só o erro genérico, e a falha vai a quem mantém o ecrã.
    avisos.seFalhar('anexos', e);
    return { saida: JSON.stringify({ error: 'falha a processar o ficheiro' }) };
  }
}

/** A cópia editada como ficheiro da conversa: guarda o pedido, de onde se
 *  volta a fazer a partir do original (como a fonte do create_file). */
export const ficheiroEditado = (ficheiro, argumentos, autor) => ({
  id: ficheiro.id, nome: ficheiro.nome, formato: ficheiro.formato, mime: ficheiro.mime,
  fonte: { edicao: { anexo: Number(argumentos?.attachment_id), argumentos, autor } },
});

/**
 * As fichas dos anexos grandes (_fichas_dos_anexos): o próprio método do chat
 * corre no Python e pede ao ecrã cada chamada ao modelo (uma por parte do
 * texto). *chamar(mensagens)*: a resposta do modelo (texto), com o recurso
 * das fichas; *etapa(texto)*: o que a pessoa vê. Devolve as fichas, ou ''
 * se uma parte falhou (como no chat: quem chama decide).
 */
export async function fazerFichas(contexto, pergunta, { python, chamar, etapa, lingua = 'pt' }) {
  const respostas = [];
  for (;;) {
    const r = JSON.parse(await python.fichas(JSON.stringify({ contexto, pergunta, respostas })));
    if (r.fim) return r.fim.devolveu || '';
    if (!r.pausa) throw new Error(r.erro || 'fichas');
    const parte = r.pausa.etapa?.valores;
    etapa?.(parte ? textoDosAnexos('a_ler_parte', lingua, parte) : textoDosAnexos('a_ler', lingua));
    try {
      respostas.push({ texto: await chamar(r.pausa.messages) });
    } catch (e) {
      if (String(e?.status) === '402' || e?.name === 'AbortError') throw e;
      // O erro vai inteiro (D7, 06/12/2026: eram os primeiros 500 carateres).
      respostas.push({ erro: String(e?.message || e) });
    }
  }
}

/**
 * Os originais a guardar com uma resposta à espera ({id: base64}): todos (D7,
 * 05/12/2026: eram os mais recentes até 1 MB). O limite é o espaço que o
 * browser ou o telemóvel dão: se não couberem, a espera guarda-se sem eles
 * (espera.js, guardar). *bytes(id)*: os bytes de um anexo (Uint8Array),
 * ou o base64 de quando já estava guardado, ou null.
 */
export function originaisParaGuardar(mensagens, bytes) {
  const guardados = {};
  for (const m of mensagens) {
    if (m.papel !== 'eu') continue;
    for (const { id } of m.anexos || []) {
      const dados = bytes(id);
      if (dados) guardados[id] = typeof dados === 'string' ? dados : paraBase64(dados);
    }
  }
  return guardados;
}

/** O base64 de cada original, feito uma vez: a espera grava-se em cada ronda, e os originais são os mesmos. */
const emBase64 = new WeakMap();

function paraBase64(dados) {
  if (emBase64.has(dados)) return emBase64.get(dados);
  let texto = '';
  for (let i = 0; i < dados.length; i += 0x8000) texto += String.fromCharCode(...dados.subarray(i, i + 0x8000));
  const feito = btoa(texto);
  emBase64.set(dados, feito);
  return feito;
}

/** Os bytes de um original guardado em base64. */
export function deBase64(texto) {
  const binario = atob(texto);
  const dados = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) dados[i] = binario.charCodeAt(i);
  return dados;
}

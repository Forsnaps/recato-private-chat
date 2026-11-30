// Testes dos textos do ecrã da conversa privada (privada/textos.js).
// Correm com: npm test
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { TEXTOS, TEXTOS_DA_JANELA, TEXTOS_DO_BROWSER } from '../textos.js';

test('cada texto pedido pelo ecrã existe, e cada texto daqui é usado no ecrã', () => {
  // As chaves do index.html (data-texto, data-titulo, data-rotulo, data-placeholder) e as do código (t('…')). Um
  // botão que sai do ecrã leva os textos com ele (26/10/2026: a seta do Enviar deu lugar à pílula «Normal / Máximo»).
  const pasta = new URL('../', import.meta.url);
  const html = readFileSync(new URL('index.html', pasta), 'utf8');
  const codigo = readdirSync(pasta).filter((f) => f.endsWith('.js') && f !== 'textos.js')
    .map((f) => readFileSync(new URL(f, pasta), 'utf8')).join('\n');
  const doHtml = [...html.matchAll(/data-(?:texto|titulo|rotulo|placeholder)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(doHtml.length > 10, 'a leitura do index.html partiu-se');
  for (const chave of doHtml) assert.ok(TEXTOS[chave], `«${chave}» do index.html sem texto`);
  for (const chave of Object.keys(TEXTOS)) {
    assert.ok(doHtml.includes(chave) || new RegExp(`['"\`]${chave}['"\`]`).test(codigo), `«${chave}» sem uso no ecrã`);
  }
});

test('quanto pensa a conversa: «Normal» ou «Máximo», com o que custa, como no chat do Recato', () => {
  assert.deepEqual(TEXTOS.nivel_titulo, ['Pensar, nesta conversa', 'Thinking, in this chat']);
  assert.deepEqual(TEXTOS.normal, ['Normal', 'Normal']);
  assert.deepEqual(TEXTOS.maximo, ['Máximo', 'Max']);
  assert.equal(TEXTOS.normal_nota[0], 'Pensa o necessário · responde mais depressa');
  assert.equal(TEXTOS.maximo_nota[0], 'Melhor nos pedidos difíceis · até 1–2 min · gasta mais saldo');
  // A dica leva a tecla de enviar a pensar ao máximo no lugar do %s.
  for (const dica of TEXTOS.nivel_dica) assert.equal(dica.split('%s').length, 2, dica);
});

test('cada texto existe em português e em inglês', () => {
  for (const textos of [TEXTOS, TEXTOS_DO_BROWSER, TEXTOS_DA_JANELA]) {
    for (const [chave, valor] of Object.entries(textos)) {
      assert.ok(Array.isArray(valor) && valor.length === 2, chave);
      assert.ok(valor.every((texto) => typeof texto === 'string' && texto.trim()), chave);
    }
  }
  for (const chave of Object.keys(TEXTOS_DO_BROWSER)) assert.ok(TEXTOS[chave], `${chave} só no browser`);
  for (const chave of Object.keys(TEXTOS_DA_JANELA)) assert.ok(TEXTOS[chave], `${chave} só na janela`);
});

test('a janela num site (29/11/2026): quem conversa não tem conta nem saldo no Recato', () => {
  // Quem paga é a empresa do site: a pessoa nunca lê «saldo», nem que tem de carregar, nem «Voltar ao Recato».
  for (const chave of ['sem_saldo', 'sem_saldo_a_meio', 'saldo_em_uso_espera', 'saldo_em_uso_a_meio', 'maximo_nota',
    'indisponivel', 'nao_autorizada']) {
    const [pt, en] = TEXTOS_DA_JANELA[chave] || TEXTOS[chave];
    assert.doesNotMatch(pt, /saldo|carreg/i, chave);
    assert.doesNotMatch(en, /balance|top up/i, chave);
  }
  assert.match(TEXTOS_DA_JANELA.aviso[0], /Nem o Recato nem esta app o conseguem ler/);
  assert.match(TEXTOS_DA_JANELA.aviso[1], /Neither Recato nor this app can read it/);
  assert.match(TEXTOS_DA_JANELA.aviso[0], /A conversa não fica guardada: quando saíres desta página, desaparece\./);
  assert.match(TEXTOS_DA_JANELA.aviso[1], /The chat is not saved: when you leave this page, it is gone\./);
  assert.match(TEXTOS_DA_JANELA.aviso[0], /menos privada/);
  assert.deepEqual(TEXTOS.funciona_com, ['Funciona com Recato', 'Powered by Recato']);
  assert.match(TEXTOS_DA_JANELA.sem_sessao[0], /Recarrega a página/);
});

test('na janela num site, as imagens e os vídeos não existem, sem mandar para uma conversa do Recato', () => {
  const codigo = readFileSync(new URL('../privada.js', import.meta.url), 'utf8');
  const sistema = codigo.slice(codigo.indexOf('const SISTEMA = PT'), codigo.indexOf("'not sure.") + 400);
  const junto = [...sistema.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]).join('');
  // Desde a noite de 29/11/2026 a janela é para apps, não sites (decisão do Pedro).
  for (const frase of ['numa janela de conversa privada dentro da app de uma empresa: ',
    'Não crias imagens nem vídeos: essa função não existe nesta conversa, porque levaria o pedido para fora da '
      + 'caixa-forte. Se to pedirem, diz numa frase que ela não existe aqui; depois ajuda no que der sem ela. ',
    "in a private chat window inside a company\\'s app: ",
    'You do not create images or videos: that function does not exist in this chat, because it would take the '
      + 'request out of the secure enclave. If asked, say in one sentence that it does not exist here; then help as '
      + 'far as you can without it. ']) {
    assert.ok(junto.includes(frase), frase.slice(0, 40));
  }
});

test('antes de pesquisar: avisa que a conversa fica menos privada, diz porquê e pergunta', () => {
  // Pedido do Pedro (26/10/2026).
  for (const tipo of ['pesquisa', 'pagina']) {
    const [titulo, explica, pergunta] = ['titulo', 'explica', 'pergunta'].map((p) => TEXTOS[`${tipo}_${p}`]);
    assert.match(titulo[0], /menos privada/);
    assert.match(titulo[1], /less private/);
    assert.match(explica[0], /^Porquê:/);
    assert.match(explica[1], /^Why:/);
    assert.match(explica[0], /servidor do Recato e pelo motor de pesquisa/);
    assert.match(explica[0], /O resto da conversa continua cifrado/);
    assert.match(pergunta[0], /mesmo assim\?$/);
    assert.match(pergunta[1], /still want .*\?$/);
  }
  assert.deepEqual(TEXTOS.pesquisar, ['Sim, pesquisar', 'Yes, search']);
  assert.deepEqual(TEXTOS.nao_pesquisar, ['Não pesquisar', 'Don\'t search']);
});

test('o aviso do topo fala das imagens, dos documentos e da pesquisa, no telemóvel e no browser', () => {
  for (const textos of [TEXTOS, TEXTOS_DO_BROWSER]) {
    assert.match(textos.aviso[0], /imagens e os documentos que juntares/);
    assert.match(textos.aviso[1], /images and documents you add/);
    assert.match(textos.aviso[0], /menos privada/);
    assert.match(textos.aviso[1], /less private/);
    // 19/11/2026, pedido do Pedro: «A conversa privada não deve conseguir nunca ser gravada».
    assert.match(textos.aviso[0], /A conversa não fica guardada: quando fechares este (ecrã|separador), desaparece\./);
    assert.match(textos.aviso[1], /The chat is not saved: when you close this (screen|tab), it is gone\./);
  }
  // O index.html traz o aviso do telemóvel, antes de o código o pôr na língua da conta.
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(TEXTOS.aviso[0]), 'o aviso do index.html é o do telemóvel');
});

test('a conversa privada nunca se grava: nada de histórico, código de recuperação nem lista de conversas (19/11/2026)', () => {
  for (const chave of ['oferta', 'guardar', 'conversas', 'codigo_titulo', 'usar_codigo', 'codigo_novo', 'sem_historico']) {
    assert.equal(TEXTOS[chave], undefined, chave);
  }
  // Só o aviso, uma vez, a quem tinha o histórico ligado neste aparelho.
  assert.match(TEXTOS.historico_apagado[0], /deixaram de ficar guardadas, e as que estavam guardadas foram apagadas/);
  assert.match(TEXTOS.historico_apagado[1], /no longer saved, and the ones that were saved have been deleted/);
});

test('a autorização vale só para esta conversa, e diz-se', () => {
  assert.deepEqual(TEXTOS.sempre_nesta_conversa, ['Não voltar a perguntar nesta conversa', 'Don\'t ask again in this chat']);
  assert.match(TEXTOS.sempre_nota[0], /conversa nova volta a perguntar/);
  assert.match(TEXTOS.pesquisado_sem_perguntar[0], /sem perguntar/);
  assert.match(TEXTOS.voltar_a_perguntar[0], /Voltar a perguntar/);
});


test('quem é: perguntado, diz só que é o Recato, sobre um modelo aberto na caixa-forte, sem a empresa (14/11/2026)', () => {
  // Sem esta regra o GLM-5.3 dizia «treinado pela Z.ai» (ensaiado a 14/11/2026). As instruções vivem em privada.js,
  // que só corre no ecrã: lê-se o código.
  const codigo = readFileSync(new URL('../privada.js', import.meta.url), 'utf8');
  const sistema = codigo.slice(codigo.indexOf('const SISTEMA = PT'), codigo.indexOf("'not sure.") + 400);
  const junto = [...sistema.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]).join('');
  for (const frase of ['Se te perguntarem que modelo és, quem te criou ou quem te fez, diz só que és o Recato e que corres '
    + 'sobre um modelo aberto, dentro da caixa-forte, em servidores na União Europeia; não digas que empresa criou o modelo '
    + 'nem que empresa o aloja, mesmo que insistam.',
  'If you are asked which model you are, who created you or who made you, say only that you are Recato and that you run '
    + 'on an open model, inside the secure enclave, on servers in the European Union; do not say which company created '
    + 'the model or which company hosts it, even if pressed.']) {
    assert.ok(junto.includes(frase), frase.slice(0, 40));
  }
});

test('imagens e vídeos: diz que não existem na conversa privada e como os ter (21/11/2026)', () => {
  // Pedido do Pedro: quem cria imagens e vídeos fica fora da caixa-forte. Sem a regra, o modelo prometia-os ou
  // inventava uma ligação; com ela, diz que a função não existe aqui e manda para uma conversa normal.
  const codigo = readFileSync(new URL('../privada.js', import.meta.url), 'utf8');
  const sistema = codigo.slice(codigo.indexOf('const SISTEMA = PT'), codigo.indexOf("'not sure.") + 400);
  const junto = [...sistema.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]).join('');
  for (const frase of ['Não crias imagens nem vídeos: essa função não existe na conversa privada, porque levaria o pedido '
    + 'para fora da caixa-forte. Se to pedirem, diz numa frase que ela não existe aqui e que, para a ter, o utilizador '
    + 'pode fechar este ecrã e pedir numa conversa normal do Recato; depois ajuda no que der sem ela.',
  'You do not create images or videos: that function does not exist in the private chat, because it would take the '
    + 'request out of the secure enclave. If asked, say in one sentence that it does not exist here and that, to get '
    + 'it, the user can close this screen and ask in a normal Recato conversation; then help as far as you can '
    + 'without it.']) {
    assert.ok(junto.includes(frase), frase.slice(0, 40));
  }
});

test('as ações da app (30/11/2026): o aviso diz que a app vê os pedidos do assistente, e o «sim» antes de mudar', () => {
  const [pt, en] = TEXTOS.aviso_com_acoes;
  // O resto do aviso da janela fica igual: o que muda é a frase da app.
  assert.match(pt, /Nem o Recato nem esta app conseguem ler a conversa\./);
  assert.match(en, /Neither Recato nor this app can read the chat\./);
  assert.match(pt, /pede-os à própria app, que vê só esse pedido \(fica à vista aqui\)/);
  assert.match(en, /asks the app itself, which only sees that request \(shown here\)/);
  assert.match(pt, /antes de mudar alguma coisa na app, pergunta-te/);
  assert.match(en, /before changing anything in the app, it asks you/);
  assert.match(pt, /A conversa não fica guardada: quando saíres desta página, desaparece\./);
  assert.match(pt, /menos privada/);
  assert.match(en, /less private/);
  assert.deepEqual(TEXTOS.app_fazer, ['Sim, fazer', 'Yes, do it']);
  assert.deepEqual(TEXTOS.app_nao_fazer, ['Não fazer', 'Don\'t do it']);
  for (const chave of ['app_consultado', 'app_a_fazer', 'app_feito', 'app_nao_feito', 'app_falhou', 'app_parado']) {
    assert.ok(TEXTOS[chave].every((texto) => texto.endsWith(':')), `${chave}: a linha acaba com «:» antes da ação`);
  }
  // O «Parar» a meio de uma ação que muda dados (30/11/2026, sem prazo): a app pode acabá-la na mesma.
  assert.deepEqual(TEXTOS.app_parado, ['Parado antes de a app responder (vê na app se ficou feito):',
    'Stopped before the app replied (check in the app whether it was done):']);
  // Quem paga é a empresa da app: nada de saldo nestas frases.
  for (const chave of Object.keys(TEXTOS).filter((c) => c.startsWith('app_') || c === 'aviso_com_acoes')) {
    assert.doesNotMatch(TEXTOS[chave][0], /saldo|carreg/i, chave);
    assert.doesNotMatch(TEXTOS[chave][1], /balance|top up/i, chave);
  }
});

// A resposta à espera, no ecrã (24/12/2026): as funções de privada/privada.js que enviam, guardam e retomam correm aqui sem
// browser, com o pedido ao modelo verdadeiro (pesquisa.js) e o aparelho e o servidor a fingir. Fecha-se o ecrã a meio,
// abre-se outro e vê-se o que a pessoa lá tem, o que se pediu ao modelo e o que ficou guardado. Correm com: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as acoes from '../acoes.js';
import * as anexos from '../anexos.js';
import * as bytes from '../bytes.js';
import * as espera from '../espera.js';
import * as imagens from '../imagens.js';
import * as lingua from '../lingua.js';
import * as pesquisa from '../pesquisa.js';
import { TEXTOS } from '../textos.js';

const CODIGO = readFileSync(new URL('../privada.js', import.meta.url), 'utf8');
const FUNCOES = ['mostrarConversa', 'escreverAMeio', 'pararResposta', 'trabalhoAcabou', 'instantaneo', 'criarEspera',
  'comTrinco', 'enviar', 'correrResposta', 'retomar', 'retomarEsperas'];
/** O código de uma função do ecrã, tal como lá está. */
const funcao = (nome) => CODIGO.match(new RegExp(`\\n((?:async )?function ${nome}\\([\\s\\S]*?\\n\\})\\n`))[1];
// O ecrã não se importa (arranca sozinho, com o DOM todo): as funções dele leem de *ecra* o que usam, e lá escrevem.
const montar = new Function('ecra', `with (ecra) { ${FUNCOES.map((n) => `ecra.${n} = ${funcao(n)};`).join('\n')} }`);

const respira = (ms = 1) => new Promise((r) => { setTimeout(r, ms); });
/** Faz-se tudo o que está por fazer: aqui nada espera pelo relógio, fora o que o apagar demora e a nota «A seguir». */
const calma = async () => {
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 20; j += 1) await new Promise(setImmediate);
    await respira();
  }
};

/**
 * O aparelho e o servidor, que ficam quando um ecrã se fecha. *respostas*: as do modelo, por ordem — o texto; {pesquisa}, a
 * que pede uma pesquisa antes de responder; ou {falha}, o status com que não responde (com *chega*, o texto que o servidor
 * continua a receber). Só chegam com *chegam()*. Guardar no aparelho demora *demora* ms.
 */
function aparelho(...respostas) {
  const guardadas = new Map();
  const noServidor = new Map();
  const trincos = new Map();
  let porChegar = [];
  let aLer = 0;
  const a = { guardadas, noServidor, pedidos: [], perguntas: [], atos: 0, semEspaco: false, demora: 1,
    async chegam() {
      for (const chega of porChegar.splice(0)) chega();
      await calma();
    } };

  async function* fluxo(resposta, chegou) {
    await chegou;
    const chamada = { index: 0, id: 'c1', type: 'function', function: { name: 'web_search',
      arguments: JSON.stringify({ query: resposta.pesquisa }) } };
    yield { choices: [{ delta: resposta.pesquisa ? { content: 'Vou ver.', tool_calls: [chamada] } : { content: resposta } }] };
  }

  /** Abre um ecrã com a caixa-forte já verificada. *fecharNoAto*: fecha-se quando ia fazer esse ato (guardar, apagar, pedir);
   *  *notaAMao*: a «A seguir» fica à vista até tirarANota(), e não uns instantes. */
  a.abrir = ({ fecharNoAto = Infinity, notaAMao = false } = {}) => {
    const porTirar = [];
    const baloes = [];
    const documento = new EventTarget();
    documento.visibilityState = 'visible';
    const nunca = new Promise(() => {});
    const meus = new Set();
    let vivo = true;
    const fechar = () => {
      vivo = false;
      for (const largar of meus) largar();
    };
    /** O que sai do ecrã para o aparelho ou para o servidor: com ele fechado, já nada acontece. */
    const ato = (fazer) => async (...argumentos) => {
      if (vivo && a.atos >= fecharNoAto) fechar();
      if (!vivo) return nunca;
      a.atos += 1;
      const feito = await fazer(...argumentos);
      return vivo ? feito : nunca;
    };
    const mensagem = (quem, texto, { nota = '', antesDe = null } = {}) => {
      const balao = { quem, texto, nota: null, append() {}, querySelector: () => balao.nota,
        set textContent(novo) { balao.texto = novo; } };
      if (nota) balao.nota = { textContent: nota, remove: () => { balao.nota = null; } };
      baloes.splice(antesDe ? baloes.indexOf(antesDe) : baloes.length, 0, balao);
      return balao;
    };
    const lista = { querySelector: () => baloes[0] || null, replaceChildren: () => baloes.splice(0),
      append: (...outros) => { for (const b of outros) baloes.push(...baloes.splice(baloes.indexOf(b), 1)); } };
    const caixa = { value: '' };
    const nada = () => {};
    const ecra = { ...acoes, ...anexos, ...bytes, ...espera, ...imagens, ...lingua, ...pesquisa,
      // O estado do ecrã, como começa.
      atual: { mensagens: [] }, aMeio: [], aResponder: false, paragem: null, confirmacaoPendente: null, esperaAtual: null,
      caixaDaResposta: null, ultimoSegredo: { id: 's', data: 'AAAA' }, LINGUA: 'pt', NOTA_A_SEGUIR_MS: 0,
      porEnviar: [], documentosPorEnviar: [],
      // O único relógio destas funções é o da nota «A seguir».
      setTimeout: (tirar, ms) => (notaAMao ? porTirar.push(tirar) : setTimeout(tirar, ms)),
      // O que se vê.
      t: (chave) => TEXTOS[chave][0], $: (id) => (id === 'texto' ? caixa : lista), mensagem,
      mostrar: (balao, texto) => { balao.texto = texto; },
      document: documento, el: nada, textoDoAviso: nada, mostrarNivel: nada, mostrarWebSemPerguntar: nada,
      aplicarCaixa: nada, botaoDoFicheiro: nada, linhaSemPerguntar: nada, confirmarPesquisa: async () => true,
      // O resto do ecrã, sem anexos, ficheiros nem ações.
      instrucoes: () => 'S', lerAsAcoesDaApp: async () => [], renovarSePreciso: async () => {}, anexosDaConversa: nada,
      bytesDosAnexos: () => new Map(), ficheirosDaConversa: nada, python: { ocupado: () => false }, plataforma: {},
      avisos: { seFalhar: nada },
      responder: (opcoes) => {
        a.perguntas.push(opcoes.pedidoDaPessoa);
        return pesquisa.responder({ ...opcoes, esperar: async () => {} });
      },
      navigator: { locks: { request: async (nome, { ifAvailable }, fazer) => {
        if (vivo && ifAvailable && trincos.has(nome)) return fazer(null);
        while (vivo && trincos.has(nome)) await trincos.get(nome);
        if (!vivo) return nunca;
        let largar;
        trincos.set(nome, new Promise((r) => { largar = () => { trincos.delete(nome); r(); }; }));
        meus.add(largar);
        await fazer({ name: nome });
        // Fechado entretanto, já o largou: agora pode ser de outro.
        if (!vivo) return nunca;
        meus.delete(largar);
        return largar();
      } } },
      esperas: {
        guardar: ato(async (registo) => {
          await respira(a.demora);
          if (a.semEspaco) throw new DOMException('Sem espaço.', 'QuotaExceededError');
          guardadas.set(registo.id, JSON.stringify(registo));
        }),
        lista: ato(async () => {
          // Duas leituras ao mesmo tempo acabam pela ordem que calhar: aqui, a 2.ª à frente.
          aLer += 1;
          for (let i = aLer > 1 ? 9 : 0; i < 10; i += 1) await new Promise(setImmediate);
          aLer -= 1;
          return [...guardadas.values()].map((r) => JSON.parse(r)).sort((x, y) => x.criado - y.criado);
        }),
        apagar: ato(async (id) => {
          await respira();
          guardadas.delete(id);
        }),
      },
      servidor: { apagarResposta: ato(async (numero) => { noServidor.delete(numero); }), pararResposta: async () => {},
        consumo: async () => {}, corteDoFluxo: async () => null, pesquisar: async () => '{"results":[]}' },
      pedirAoModelo: ato(async (pedido, { numero }) => {
        // Sem as instruções nem a linha da língua (lingua.js), que tem os testes dela.
        a.pedidos.push(pedido.messages.filter((m) => m.role !== 'system').map((m) => `${m.role}: ${m.content}`));
        const resposta = respostas[a.pedidos.length - 1];
        const aChegar = () => new Promise((r) => { porChegar.push(r); });
        const chegou = aChegar();
        if (resposta.falha) {
          if (resposta.chega) noServidor.set(numero, () => fluxo(resposta.chega, aChegar()));
          await chegou;
          throw Object.assign(new Error('falhou'), { status: resposta.falha });
        }
        noServidor.set(numero, () => fluxo(resposta, chegou));
        return fluxo(resposta, chegou);
      }),
      fluxoGuardado: ato(async ({ numero }) => {
        if (!noServidor.has(numero)) throw Object.assign(new Error('não a tem'), { status: 404 });
        return noServidor.get(numero)();
      }) };
    montar(ecra);
    return { fechar, parar: () => ecra.pararResposta(),
      /** O que a pessoa tem por enviar: o *texto* na caixa, e as imagens e os documentos que juntou. */
      porMandar({ texto = '', imagens = [], documentos = [] }) {
        caixa.value = texto;
        Object.assign(ecra, { porEnviar: imagens, documentosPorEnviar: documentos });
      },
      /** Como no formulário do ecrã: com uma resposta a caminho, a mensagem junta-se-lhe. */
      async escrever(texto) {
        if (ecra.aResponder) ecra.escreverAMeio(texto);
        else ecra.enviar(texto);
        await calma();
      },
      /** O que o ecrã faz mal se pode escrever nele: continua a resposta que ficou à espera. */
      async retomar() {
        ecra.retomarEsperas();
        await calma();
      },
      async tirarANota() {
        for (const tirar of porTirar.splice(0)) tirar();
        await calma();
      },
      async esconder(sim) {
        documento.visibilityState = sim ? 'hidden' : 'visible';
        documento.dispatchEvent(new Event('visibilitychange'));
        await calma();
      },
      vista: () => baloes.map((b) => `${b.quem}: ${b.texto}${b.nota ? ` [${b.nota.textContent}]` : ''}`) };
  };
  return a;
}

const RECEBIDA = `[${TEXTOS.a_meio_nota[0]}]`;
const lidaAMeio = (texto) => `user: ${TEXTOS.mensagem_a_meio[0].replace('%s', texto)}`;
const NADA_GUARDADO = [0, 0];
const guardado = (a) => [a.guardadas.size, a.noServidor.size];

test('duas escritas a meio que o fim da resposta apanha: a 1.ª é a pergunta seguinte e a outra vai na ronda dela', async () => {
  const a = aparelho('Marquei.', 'Mudei para quarta e avisei.');
  const ecra = a.abrir({ notaAMao: true });
  await ecra.escrever('Marca a reunião.');
  await ecra.escrever('Afinal é quarta.');
  await ecra.escrever('E avisa a Ana.');
  assert.deepEqual(ecra.vista(),
    ['eu: Marca a reunião.', `eu: Afinal é quarta. ${RECEBIDA}`, `eu: E avisa a Ana. ${RECEBIDA}`, 'recato: …']);
  await a.chegam();
  assert.deepEqual(ecra.vista(), ['eu: Marca a reunião.', 'recato: Marquei.',
    `eu: Afinal é quarta. [${TEXTOS.a_meio_seguir[0]}]`, `eu: E avisa a Ana. ${RECEBIDA}`, 'recato: …']);
  await ecra.tirarANota();
  await a.chegam();
  assert.deepEqual(ecra.vista(), ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.',
    `eu: E avisa a Ana. ${RECEBIDA}`, 'recato: Mudei para quarta e avisei.']);
  assert.deepEqual(a.pedidos, [['user: Marca a reunião.'],
    ['user: Marca a reunião.', 'assistant: Marquei.', 'user: Afinal é quarta.', lidaAMeio('E avisa a Ana.')]]);
  assert.deepEqual(guardado(a), NADA_GUARDADO, 'Mostrada, não fica nada no aparelho nem no servidor.');
});

// Fecha-se em cada um dos atos (guardar, pedir, apagar), um de cada vez: nenhum instante perde nada nem paga duas vezes.
for (const [quando, respostas, aMeio, noFim] of [
  ['uma que o fim da resposta apanha', ['Marquei.', 'Mudei para quarta.'], ['Afinal é quarta.'],
    ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.', 'recato: Mudei para quarta.']],
  ['duas que o fim da resposta apanha', ['Marquei.', 'Mudei e avisei.'], ['Afinal é quarta.', 'E avisa a Ana.'],
    ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.', `eu: E avisa a Ana. ${RECEBIDA}`,
      'recato: Mudei e avisei.']],
  ['uma, e a resposta ainda pesquisa', [{ pesquisa: 'salas livres' }, 'Marquei para quarta.'], ['Afinal é quarta.'],
    ['eu: Marca a reunião.', `eu: Afinal é quarta. ${RECEBIDA}`, 'recato: Marquei para quarta.']],
]) {
  test(`escreve-se a meio e fecha-se o ecrã, quando for: ${quando}`, async () => {
    const ate = async (fecharNoAto) => {
      const a = aparelho(...respostas);
      const ecra = a.abrir({ fecharNoAto });
      await ecra.escrever('Marca a reunião.');
      for (const texto of aMeio) await ecra.escrever(texto);
      const escrita = a.atos;
      await a.chegam();
      await a.chegam();
      return { a, ecra, escrita };
    };
    const { a: seguida, ecra, escrita } = await ate(Infinity);
    assert.deepEqual(ecra.vista(), noFim);
    assert.ok(seguida.atos > escrita + 3, 'Há onde fechar.');
    for (let n = escrita; n < seguida.atos; n += 1) {
      const { a, ecra: fechado } = await ate(n);
      const falta = a.guardadas.size;
      const outro = a.abrir();
      await outro.retomar();
      await a.chegam();
      await a.chegam();
      assert.deepEqual((falta ? outro : fechado).vista(), noFim, `Fechado no ato ${n}.`);
      assert.deepEqual(a.pedidos, seguida.pedidos, `Fechado no ato ${n}: pede-se o mesmo, uma vez.`);
      if (falta) assert.deepEqual(guardado(a), NADA_GUARDADO, `Fechado no ato ${n}: também as rondas de antes.`);
    }
  });
}

test('quem volta pode escrever outra e voltar a fechar; a pergunta da resposta continua a ser a dela', async () => {
  const a = aparelho('Marquei.', 'Mudei e avisei.');
  const primeiro = a.abrir();
  await primeiro.escrever('Marca a reunião.');
  await primeiro.escrever('Afinal é quarta.');
  primeiro.fechar();
  const segundo = a.abrir();
  await segundo.retomar();
  assert.deepEqual(segundo.vista(), ['eu: Marca a reunião.', `eu: Afinal é quarta. ${RECEBIDA}`, 'recato: …']);
  await segundo.escrever('E avisa a Ana.');
  segundo.fechar();
  const terceiro = a.abrir();
  await terceiro.retomar();
  await a.chegam();
  await a.chegam();
  assert.deepEqual(terceiro.vista(), ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.',
    `eu: E avisa a Ana. ${RECEBIDA}`, 'recato: Mudei e avisei.']);
  assert.equal(a.pedidos.length, 2);
  assert.deepEqual(a.perguntas, ['Marca a reunião.', 'Marca a reunião.', 'Marca a reunião.', 'Afinal é quarta.']);
});

test('fechado antes de o pedido sair, a mensagem volta a enviar-se com o que se escreveu a meio', async () => {
  const a = aparelho('Olá!', 'Marquei para quarta.');
  // Os cinco atos da 1.ª resposta, a pergunta guardada, o que se escreveu a meio guardado, e fecha-se.
  const primeiro = a.abrir({ fecharNoAto: 7 });
  await primeiro.escrever('Olá.');
  await a.chegam();
  primeiro.escrever('Marca a reunião.');
  await primeiro.escrever('Afinal é quarta.');
  assert.equal(a.pedidos.length, 1);
  const outro = a.abrir();
  await outro.retomar();
  await a.chegam();
  assert.deepEqual(outro.vista(), ['eu: Olá.', 'recato: Olá!', 'eu: Marca a reunião.', `eu: Afinal é quarta. ${RECEBIDA}`,
    'recato: Marquei para quarta.']);
  assert.deepEqual(a.pedidos.at(-1),
    ['user: Olá.', 'assistant: Olá!', 'user: Marca a reunião.', lidaAMeio('Afinal é quarta.')]);
  assert.deepEqual(guardado(a), NADA_GUARDADO);
});

test('a resposta falha: a pergunta sai da conversa, e fica se a pessoa escreveu mais alguma coisa a meio', async () => {
  const a = aparelho({ falha: 400 }, 'Olá!', { falha: 400 }, 'Marquei para quarta.');
  const ecra = a.abrir();
  await ecra.escrever('Que horas são?');
  await a.chegam();
  await ecra.escrever('Olá.');
  await a.chegam();
  assert.deepEqual(a.pedidos[1], ['user: Olá.'], 'A que falhou volta a pessoa a fazê-la, se quiser.');
  await ecra.escrever('Marca a reunião.');
  await ecra.escrever('Afinal é quarta.');
  await a.chegam();
  await a.chegam();
  assert.deepEqual(a.pedidos[3], ['user: Olá.', 'assistant: Olá!', 'user: Marca a reunião.', 'user: Afinal é quarta.'],
    'Só com «Afinal é quarta.», o modelo não sabia do que se falava.');
  assert.deepEqual(ecra.vista().slice(-4), ['eu: Marca a reunião.', `recato: ${TEXTOS.erro[0]}`, 'eu: Afinal é quarta.',
    'recato: Marquei para quarta.']);
});

test('sem espaço para guardar a pergunta seguinte, fica o que já lá estava: quem volta não a perde', async () => {
  const a = aparelho('Marquei.', 'Mudei para quarta.', 'Mudei para quarta.');
  const ecra = a.abrir();
  await ecra.escrever('Marca a reunião.');
  await ecra.escrever('Afinal é quarta.');
  a.semEspaco = true;
  await a.chegam();
  assert.deepEqual(ecra.vista().slice(1), ['recato: Marquei.', 'eu: Afinal é quarta.', 'recato: …'], 'A resposta continua.');
  ecra.fechar();
  a.semEspaco = false;
  const outro = a.abrir();
  await outro.retomar();
  await a.chegam();
  assert.deepEqual(outro.vista(), ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.', 'recato: Mudei para quarta.']);
  assert.deepEqual(a.pedidos.map((p) => p.length), [1, 3, 3], 'A 1.ª resposta, que o servidor ainda tinha, não se pede outra vez.');
});

test('uma gravação atrasada da resposta que acabou não fica por cima da pergunta seguinte', async () => {
  const a = aparelho('Marquei.', 'Mudei para quarta.');
  const ecra = a.abrir();
  await ecra.escrever('Marca a reunião.');
  a.demora = 40;
  await ecra.escrever('Afinal é quarta.');
  a.demora = 1;
  await a.chegam();
  await respira(60);
  ecra.fechar();
  const outro = a.abrir();
  await outro.retomar();
  await a.chegam();
  assert.deepEqual(outro.vista(), ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.', 'recato: Mudei para quarta.']);
  assert.equal(a.pedidos.length, 2);
});

test('um registo de antes de 24/12/2026 também se retoma, e a resposta dele sai do servidor', async () => {
  const a = aparelho('Marquei.');
  const ecra = a.abrir();
  await ecra.escrever('Marca a reunião.');
  ecra.fechar();
  const [id] = a.guardadas.keys();
  const { numeros, porLer, ...antigo } = JSON.parse(a.guardadas.get(id));
  assert.deepEqual([numeros, porLer], [[antigo.ronda.numero], []]);
  a.guardadas.set(id, JSON.stringify(antigo));
  const outro = a.abrir();
  await outro.retomar();
  await a.chegam();
  assert.deepEqual([outro.vista(), a.pedidos.length, ...guardado(a)],
    [['eu: Marca a reunião.', 'recato: Marquei.'], 1, ...NADA_GUARDADO]);
});

test('parada com uma por ler, essa segue como a pergunta seguinte', async () => {
  const a = aparelho('Marquei.', 'Mudei para quarta.');
  const ecra = a.abrir();
  await ecra.escrever('Marca a reunião.');
  await ecra.escrever('Afinal é quarta.');
  ecra.parar();
  await a.chegam();
  await a.chegam();
  assert.deepEqual(ecra.vista().map((b) => b.replace(/\s+/g, ' ')), ['eu: Marca a reunião.',
    `recato: Marquei. ${TEXTOS.interrompida[0]}`, 'eu: Afinal é quarta.', 'recato: Mudei para quarta.']);
  assert.deepEqual(guardado(a), NADA_GUARDADO);
});

test('quem já tem uma conversa no ecrã não a perde para a que outro separador deixou a meio', async () => {
  const a = aparelho('Resposta de A.', 'Resposta de B.', 'Outra de B.');
  const ecraA = a.abrir();
  await ecraA.escrever('Pergunta de A.');
  const ecraB = a.abrir();
  await ecraB.retomar();
  assert.deepEqual(ecraB.vista(), [], 'A de A está a ser respondida lá.');
  await ecraB.escrever('Pergunta de B.');
  ecraA.fechar();
  await a.chegam();
  await ecraB.escrever('Outra pergunta de B.');
  await a.chegam();
  assert.deepEqual(ecraB.vista(),
    ['eu: Pergunta de B.', 'recato: Resposta de B.', 'eu: Outra pergunta de B.', 'recato: Outra de B.']);
  assert.deepEqual(a.pedidos.at(-1), ['user: Pergunta de B.', 'assistant: Resposta de B.', 'user: Outra pergunta de B.']);
  const outro = a.abrir();
  await outro.retomar();
  assert.deepEqual(outro.vista(), ['eu: Pergunta de A.', 'recato: Resposta de A.'], 'A de A espera por um ecrã vazio.');
});

test('o que se escreve num separador vazio não vai para a conversa que outro larga entretanto', async () => {
  for (const porMandar of [{ texto: 'Pergunta de B.' }, { imagens: ['data:image/jpeg;base64,AAAA'] }, { documentos: [{ nome: 'b.pdf' }] }]) {
    const a = aparelho('Resposta de A.', 'Resposta de B.');
    const ecraA = a.abrir();
    await ecraA.escrever('Pergunta de A.');
    const ecraB = a.abrir();
    await ecraB.retomar();
    ecraB.porMandar(porMandar);
    // Acaba com o separador dela escondido: ficava à vista no que a pessoa tem à frente.
    await ecraA.esconder(true);
    await a.chegam();
    assert.deepEqual(ecraB.vista(), [], JSON.stringify(porMandar));
    ecraB.porMandar({});
    await ecraB.escrever('Pergunta de B.');
    await a.chegam();
    assert.deepEqual([ecraB.vista(), a.pedidos.at(-1)], [['eu: Pergunta de B.', 'recato: Resposta de B.'], ['user: Pergunta de B.']]);
    // A de A está no separador dela, e num ecrã novo se esse se fechar.
    ecraA.fechar();
    const outro = a.abrir();
    await outro.retomar();
    await a.chegam();
    assert.deepEqual([outro.vista(), a.pedidos.length], [['eu: Pergunta de A.', 'recato: Resposta de A.'], 2]);
  }
});

test('o que se escreve enquanto o ecrã ainda lê o que ficou à espera também não vai para a conversa antiga', async () => {
  for (const [reposto, escrito] of [['', { texto: 'Pergunta de B.' }], ['Afinal', { texto: 'Afinal, outra coisa' }],
    ['', { imagens: ['data:image/jpeg;base64,AAAA'] }]]) {
    const a = aparelho('Resposta de A.', 'Resposta de B.');
    const antes = a.abrir();
    await antes.escrever('Pergunta de A.');
    antes.fechar();
    const ecra = a.abrir();
    ecra.porMandar({ texto: reposto });
    const aRetomar = ecra.retomar();
    ecra.porMandar(escrito);
    await aRetomar;
    assert.deepEqual(ecra.vista(), [], JSON.stringify(escrito));
    ecra.porMandar({});
    await ecra.escrever('Pergunta de B.');
    await a.chegam();
    assert.deepEqual([ecra.vista(), a.pedidos.at(-1)], [['eu: Pergunta de B.', 'recato: Resposta de B.'], ['user: Pergunta de B.']]);
    const outro = a.abrir();
    await outro.retomar();
    await a.chegam();
    assert.deepEqual([outro.vista(), a.pedidos.length], [['eu: Pergunta de A.', 'recato: Resposta de A.'], 2]);
  }
});

test('recarregada a página com um rascunho na caixa, que o browser repõe, a resposta à espera continua na mesma', async () => {
  // Livre logo ao abrir, ou só quando o separador que a tinha (no Android, o que se fechou e ainda está vivo) a larga.
  for (const largaDepois of [false, true, 'com o rascunho apagado']) {
    const a = aparelho('Marquei.');
    const ecra = a.abrir();
    await ecra.escrever('Marca a reunião.');
    if (!largaDepois) ecra.fechar();
    const recarregado = a.abrir();
    recarregado.porMandar({ texto: 'Afinal' });
    await recarregado.retomar();
    if (largaDepois) {
      assert.deepEqual(recarregado.vista(), []);
      if (largaDepois === 'com o rascunho apagado') recarregado.porMandar({});
      ecra.fechar();
      await calma();
    }
    await a.chegam();
    assert.deepEqual([recarregado.vista(), a.pedidos.length], [['eu: Marca a reunião.', 'recato: Marquei.'], 1]);
  }
});

test('com duas à espera, o ecrã que se abre mostra a mais nova, e o seguinte a outra', async () => {
  const a = aparelho('Resposta de A.', 'Resposta de B.');
  for (const quem of ['A', 'B']) {
    const ecra = a.abrir();
    await ecra.escrever(`Pergunta de ${quem}.`);
    ecra.fechar();
  }
  await a.chegam();
  for (const quem of ['B', 'A']) {
    const ecra = a.abrir();
    await ecra.retomar();
    assert.deepEqual(ecra.vista(), [`eu: Pergunta de ${quem}.`, `recato: Resposta de ${quem}.`]);
  }
  assert.deepEqual([a.pedidos.length, ...guardado(a)], [2, ...NADA_GUARDADO]);
});

test('com outro separador a responder à mais nova, o que se abre ou recarrega mostra logo a que está livre', async () => {
  const a = aparelho('Resposta de B.', 'Resposta de A.');
  const ecraB = a.abrir();
  await ecraB.escrever('Pergunta de B.');
  const ecraA = a.abrir();
  await ecraA.escrever('Pergunta de A.');
  // Um terceiro, aberto com os outros dois a responder: fica-lhe a primeira que se largar, e não a mais nova.
  const outro = a.abrir();
  await outro.retomar();
  assert.deepEqual(outro.vista(), []);
  ecraB.fechar();
  await calma();
  assert.deepEqual(outro.vista(), ['eu: Pergunta de B.', 'recato: …']);
  // Recarregado, com a de A ainda a ser respondida no separador dela.
  outro.fechar();
  const deNovo = a.abrir();
  await deNovo.retomar();
  assert.deepEqual(deNovo.vista(), ['eu: Pergunta de B.', 'recato: …']);
  await a.chegam();
  assert.deepEqual([deNovo.vista(), ecraA.vista()],
    [['eu: Pergunta de B.', 'recato: Resposta de B.'], ['eu: Pergunta de A.', 'recato: Resposta de A.']]);
  assert.deepEqual([a.pedidos.length, ...guardado(a)], [2, ...NADA_GUARDADO]);
});

test('o separador que volta à vista não apaga a resposta que outro continuou, nem quando este a larga', async () => {
  for (const quando of ['a responder', 'já fechado']) {
    const a = aparelho({ falha: 400 }, 'Marquei.', 'Mudei para quarta.');
    const primeiro = a.abrir();
    await primeiro.escrever('Marca a reunião.');
    const segundo = a.abrir();
    await segundo.retomar();
    // Falha com o primeiro escondido: o segundo, que a pessoa tem à frente, continua-a e pede-a outra vez.
    await primeiro.esconder(true);
    await a.chegam();
    assert.deepEqual([primeiro.vista().at(-1), segundo.vista().at(-1)], [`recato: ${TEXTOS.erro[0]}`, 'recato: …']);
    await segundo.escrever('Afinal é quarta.');
    if (quando === 'já fechado') segundo.fechar();
    await primeiro.esconder(false);
    segundo.fechar();
    await calma();
    const terceiro = a.abrir();
    await terceiro.retomar();
    await a.chegam();
    await a.chegam();
    assert.deepEqual(terceiro.vista(),
      ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.', 'recato: Mudei para quarta.'], `Com o segundo ${quando}.`);
    assert.deepEqual([a.pedidos.length, ...guardado(a)], [3, ...NADA_GUARDADO]);
  }
});

test('nem a que outro está a ler do servidor: a que a rede cortou neste, e que lá continua a chegar', async () => {
  const a = aparelho({ falha: 400, chega: 'Marquei.' });
  const primeiro = a.abrir();
  await primeiro.escrever('Marca a reunião.');
  await primeiro.esconder(true);
  await a.chegam();
  const segundo = a.abrir();
  await segundo.retomar();
  await primeiro.esconder(false);
  assert.deepEqual(guardado(a), [1, 1], 'O segundo ainda a lê.');
  await a.chegam();
  assert.deepEqual([segundo.vista(), a.pedidos.length, ...guardado(a)],
    [['eu: Marca a reunião.', 'recato: Marquei.'], 1, ...NADA_GUARDADO]);
});

test('outro separador à espera: à vista, só lhe chega o que este não mostrou; escondido, chega-lhe tudo', async () => {
  for (const escondido of [false, true]) {
    const a = aparelho('Marquei.', 'Mudei para quarta.');
    const ecra = a.abrir();
    await ecra.escrever('Marca a reunião.');
    const outro = a.abrir();
    await outro.retomar();
    await ecra.escrever('Afinal é quarta.');
    await ecra.esconder(escondido);
    await a.chegam();
    assert.deepEqual(outro.vista(), [], 'A pergunta seguinte ainda é deste.');
    await a.chegam();
    const tudo = ['eu: Marca a reunião.', 'recato: Marquei.', 'eu: Afinal é quarta.', 'recato: Mudei para quarta.'];
    assert.deepEqual([ecra.vista(), outro.vista()], [tudo, escondido ? tudo : []]);
    assert.equal(a.pedidos.length, 2, 'Nenhuma se pede outra vez.');
    assert.deepEqual(guardado(a), NADA_GUARDADO);
  }
});

test('acabada com o ecrã escondido e sem mais ninguém, espera que ele volte à vista', async () => {
  const a = aparelho('Marquei.', 'Mudei para quarta.');
  const ecra = a.abrir();
  await ecra.escrever('Marca a reunião.');
  await ecra.escrever('Afinal é quarta.');
  await ecra.esconder(true);
  await a.chegam();
  await a.chegam();
  assert.deepEqual(guardado(a), [1, 1], 'A resposta anterior já vai na conversa guardada, e sai do servidor.');
  await ecra.esconder(false);
  assert.deepEqual(guardado(a), NADA_GUARDADO);
});

test('no formulário, com uma resposta a caminho, o que se escreve junta-se-lhe', () => {
  assert.match(CODIGO, /if \(aResponder\) \{\n\s+if \(!texto\) return;\n\s+\$\('texto'\)\.value = '';\n\s+escreverAMeio\(texto\);/);
  assert.match(CODIGO, /\n {2}await retomarEsperas\(\);\n\}\n\narrancar\(\);/);
});

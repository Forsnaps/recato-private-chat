// D7 «Sem limites» (05/12/2026), lote 14: a página privada.recato.ai confere-se outra vez quando o módulo da
// caixa-forte (privatemode.wasm) chegar, sem prazo (eram 60 s). Testes de extensao/conferir.js, com a página, o
// browser e o relógio a fingir. Correm com: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

const MODULO = { name: 'https://privada.recato.ai/privatemode.wasm', responseEnd: 812 };
const mensagens = [];
const entradas = [];
const observadores = [];

/** O aviso do browser de cada ficheiro recebido, a fingir: o teste entrega as entradas quando quer. */
class ObservadorFalso {
  constructor(aviso) {
    this.aviso = aviso;
    this.ligado = false;
    observadores.push(this);
  }

  observe(opcoes) {
    assert.deepEqual(opcoes, { type: 'resource', buffered: true });
    this.ligado = true;
  }

  disconnect() {
    this.ligado = false;
  }
}

const definir = (nome, valor) => Object.defineProperty(globalThis, nome, { value: valor, configurable: true,
  writable: true });
definir('navigator', { language: 'pt-PT' });
definir('location', { href: 'https://privada.recato.ai/' });
definir('performance', { getEntriesByType: (tipo) => (tipo === 'resource' ? [...entradas] : []) });
definir('document', { getElementById: () => null, scripts: [], addEventListener: () => {} });
definir('chrome', {
  runtime: {
    // O fundo a fingir: a conferência exata (a do Firefox) e o resultado, sempre a versão publicada.
    sendMessage: async (pedido) => {
      mensagens.push(pedido);
      return pedido.tipo === 'conferencia_exata' ? { exata: true } : { estado: 'conferida', versao: '1.0.4' };
    },
  },
});

// O relógio a fingir: só o Date.now avança (os setTimeout continuam os de verdade).
const agoraVerdadeiro = Date.now;
let adiantado = 0;
Date.now = () => agoraVerdadeiro() + adiantado;

const conferencias = () => mensagens.filter((m) => m.tipo === 'conferir').length;
const esperar = (ms) => new Promise((feito) => { setTimeout(feito, ms); });

test('o módulo que chega 2 minutos depois da página também se confere (o browser avisa quando ele chega)',
  async () => {
    definir('PerformanceObserver', ObservadorFalso);
    mensagens.length = 0;
    await import('../conferir.js?com_aviso');
    await esperar(50);
    assert.equal(conferencias(), 1, 'A página confere-se logo.');
    adiantado += 120_000;
    await esperar(700);
    assert.equal(conferencias(), 1, 'Sem o módulo, nada mais.');
    const [observador] = observadores;
    assert.ok(observador?.ligado, 'À espera do aviso do browser.');
    // Chegam outros ficheiros primeiro: continua à espera.
    observador.aviso({ getEntries: () => [{ name: 'https://privada.recato.ai/privada.js', responseEnd: 10 }] });
    await esperar(20);
    assert.equal(conferencias(), 1);
    assert.ok(observador.ligado);
    observador.aviso({ getEntries: () => [MODULO] });
    await esperar(50);
    assert.equal(conferencias(), 2, 'Com o módulo, confere-se outra vez.');
    assert.equal(observador.ligado, false, 'E deixa de esperar.');
  });

test('sem o aviso do browser, vai ver de meio em meio segundo, também passados os 60 s de antes', async () => {
  definir('PerformanceObserver', undefined);
  mensagens.length = 0;
  entradas.length = 0;
  await import('../conferir.js?sem_aviso');
  await esperar(50);
  assert.equal(conferencias(), 1);
  adiantado += 120_000;
  await esperar(700);
  assert.equal(conferencias(), 1);
  entradas.push({ name: 'https://privada.recato.ai/pyodide/pyodide.asm.wasm', responseEnd: 0 }, MODULO);
  await esperar(700);
  assert.equal(conferencias(), 2);
  Date.now = agoraVerdadeiro;
});

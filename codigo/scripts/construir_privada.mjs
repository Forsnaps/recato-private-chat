// Compila a conversa privada (22/10/2026) para os três sítios onde ela vive,
// sempre com os MESMOS ficheiros do ecrã (index.html, estilo.css, privada.js e
// o módulo da caixa-forte, privatemode.wasm):
//
// * a app Android: android/app/src/main/assets/privada/;
// * a página privada.recato.ai: dist/web/, com a página «Como confirmar»
//   (confirmar.html em português, confirm.html em inglês);
// * a extensão do browser, para Chrome/Edge (dist/extensao-chrome/) e para
//   Firefox (dist/extensao-firefox/), com o ecrã dentro dela (privada/).
//
// O código que vê o texto nunca muda sem se ver: a página traz as impressões
// digitais do privada.js e do estilo.css (o browser recusa outros) e o
// privada.js traz a do módulo da caixa-forte (o SDK recusa outro). No fim
// escreve-se dist/manifesto.json, com as impressões digitais SHA-256 de todos
// os ficheiros, que se publica num sítio público (scripts/publicar_privada.mjs).
// A compilação é repetível: as versões estão fixadas no package-lock.json.
//
// Uso: npm run privada [-- --publicacao=producao]   (por omissão: local)
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

import { rodasPython } from './pacotes_python.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const ECRA = path.join(RAIZ, 'privada');
const EXTENSAO = path.join(RAIZ, 'extensao');
const DIST = path.join(RAIZ, 'dist');
const APP = path.join(RAIZ, 'android', 'app', 'src', 'main', 'assets', 'privada');
const IPHONE = path.join(RAIZ, 'ios', 'App', 'App', 'privada');
/** Onde vai o ecrã dentro das apps: no Android e, desde 31/10/2026, no iPhone;
 *  só as que houver (no repositório público não há nenhuma). */
const pastasDasApps = () => [[path.join(RAIZ, 'android'), APP], [path.join(RAIZ, 'ios'), IPHONE]]
  .filter(([projeto]) => fs.existsSync(projeto)).map(([, pasta]) => pasta);
const WASM = path.join(RAIZ, 'node_modules', 'privatemode-ai', 'dist', 'privatemode.wasm');
const PYODIDE = path.join(RAIZ, 'node_modules', 'pyodide');
const LETRAS = path.join(ECRA, 'python', 'letras');
const PDFJS = path.join(RAIZ, 'node_modules', 'pdfjs-dist');

/** Os ficheiros do ecrã, iguais na app, na página e na extensão; mais os do
 *  Python (27/10/2026: o worker, o Pyodide, as rodas e as letras do PDF, em
 *  pyodide/), que vêm de compilarEcra (ecra.python). */
const ECRA_PUBLICADO = ['index.html', 'estilo.css', 'privada.js', 'privatemode.wasm', 'licencas.txt'];
const doEcra = (ecra) => [...ECRA_PUBLICADO, ...ecra.python, ...ecra.pdfjs];
/** Do pdf.js (30/10/2026: as páginas digitalizadas dos PDF, paginas.js), em pdfjs/: o worker e os WebAssembly dos
 *  formatos das digitalizações (JBIG2, JPEG 2000) e das cores (qcms). O worker vai com .js: o nginx da
 *  privada.recato.ai e a app servem-no como JavaScript (um .mjs ia como dados, e o browser recusa o worker). O da
 *  versão «legacy», como o de paginas.js. */
const DO_PDFJS = { 'pdf.worker.min.js': 'legacy/build/pdf.worker.min.mjs', 'jbig2.wasm': 'wasm/jbig2.wasm',
  'openjpeg.wasm': 'wasm/openjpeg.wasm', 'qcms_bg.wasm': 'wasm/qcms_bg.wasm' };
/** Os ficheiros do Pyodide que o worker carrega (o resto do pacote npm é para o Node). */
const DO_PYODIDE = ['pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];

const sha256 = (dados) => createHash('sha256').update(dados).digest('hex');
const sri = (dados) => `sha384-${createHash('sha384').update(dados).digest('base64')}`;

function opcoes(argumentos) {
  const publicacao = (argumentos.find((a) => a.startsWith('--publicacao=')) || '--publicacao=local').split('=')[1];
  const destino = argumentos.find((a) => a.startsWith('--destino='))?.split('=')[1];
  return { publicacao, dist: destino ? path.resolve(destino) : DIST };
}

/** Os endereços públicos onde as impressões digitais e o código ficam. */
function enderecosPublicos(publicacao) {
  const todos = JSON.parse(fs.readFileSync(path.join(ECRA, 'publicacao.json'), 'utf8'));
  const escolhidos = todos[publicacao];
  if (!escolhidos?.manifestos || !escolhidos?.repositorio) {
    throw new Error(`privada/publicacao.json: faltam os endereços de «${publicacao}» `
      + '(o repositório público ainda não existe?)');
  }
  return escolhidos;
}

const ESBUILD = {
  bundle: true,
  platform: 'browser',
  target: ['chrome110', 'firefox115'],
  legalComments: 'inline',
  logLevel: 'warning',
  write: false,
};

/** Os módulos Python do ecrã (privada/python/, com as subpastas), {caminho: texto}. */
export function pythonDoEcra() {
  const base = path.join(ECRA, 'python');
  return Object.fromEntries(fs.readdirSync(base, { recursive: true }).filter((nome) => nome.endsWith('.py')).sort()
    .map((nome) => [nome.split(path.sep).join('/'), fs.readFileSync(path.join(base, nome), 'utf8')]));
}

/** O módulo «python-do-ecra» do worker: os .py de pythonDoEcra(). */
const PYTHON_DO_ECRA = {
  name: 'python-do-ecra',
  setup(construcao) {
    construcao.onResolve({ filter: /^python-do-ecra$/ }, () => ({ path: 'python-do-ecra', namespace: 'python-do-ecra' }));
    construcao.onLoad({ filter: /.*/, namespace: 'python-do-ecra' }, () => ({
      contents: JSON.stringify(pythonDoEcra()), loader: 'json' }));
  },
};

async function compilar(entrada, extra = {}) {
  const resultado = await build({ ...ESBUILD, entryPoints: [entrada], format: 'esm', ...extra });
  return Buffer.from(resultado.outputFiles[0].contents);
}

/** O ecrã: igual nos três sítios. */
async function compilarEcra(versao) {
  const wasm = fs.readFileSync(WASM);
  const privada = await compilar(path.join(ECRA, 'privada.js'), {
    // Os ramos do SDK para o Node.js nunca correm no browser.
    external: ['node:*', 'fs', 'path', 'url', 'crypto', 'worker_threads'],
    // A versão vai também nos avisos de falha do ecrã (privada/falhas.js).
    define: { __WASM_SHA256__: JSON.stringify(sha256(wasm)), __VERSAO__: JSON.stringify(versao) },
  });
  // O Python (27/10/2026): o worker leva os módulos .py dentro dele, como texto.
  const trabalhador = await compilar(path.join(ECRA, 'python_trabalhador.js'), {
    external: ['node:*', 'fs', 'path', 'url', 'crypto', 'worker_threads', 'child_process', 'vm', 'ws'],
    plugins: [PYTHON_DO_ECRA],
  });
  const python = {
    'python_trabalhador.js': trabalhador,
    ...Object.fromEntries(DO_PYODIDE.map((nome) => [`pyodide/${nome}`, fs.readFileSync(path.join(PYODIDE, nome))])),
    ...Object.fromEntries(Object.entries(await rodasPython()).map(([nome, dados]) => [`pyodide/${nome}`, dados])),
    ...Object.fromEntries(fs.readdirSync(LETRAS).filter((nome) => nome.endsWith('.ttf')).sort()
      .map((nome) => [`pyodide/letras/${nome}`, fs.readFileSync(path.join(LETRAS, nome))])),
  };
  const pdfjs = Object.fromEntries(Object.entries(DO_PDFJS).map(([nome, origem]) => [`pdfjs/${nome}`,
    fs.readFileSync(path.join(PDFJS, origem))]));
  const estilo = fs.readFileSync(path.join(ECRA, 'estilo.css'));
  const pagina = fs.readFileSync(path.join(ECRA, 'index.html'), 'utf8')
    .replace('{{SRI_PRIVADA}}', sri(privada))
    .replace('{{SRI_ESTILO}}', sri(estilo));
  if (pagina.includes('{{')) throw new Error('index.html: ficou uma marca por preencher');
  return {
    'index.html': Buffer.from(pagina), 'estilo.css': estilo, 'privada.js': privada, 'privatemode.wasm': wasm,
    // As licenças do código de terceiros que vai no ecrã (SDK da Privatemode,
    // wasm_exec.js do Go, SDK da OpenAI) e a nossa.
    'licencas.txt': fs.readFileSync(path.join(ECRA, 'licencas.txt')),
    ...python,
    python: Object.keys(python),
    ...pdfjs,
    pdfjs: Object.keys(pdfjs),
    versao,
  };
}

/** Uma página «Como confirmar» (confirmar.html ou confirm.html), com as
 *  impressões digitais desta versão. */
function paginaComoConfirmar(nome, ecra, versao, publicos) {
  const linhas = ['index.html', 'estilo.css', 'privada.js', 'privatemode.wasm']
    .map((f) => `<tr><td><code>${f}</code></td><td class="impressao">${sha256(ecra[f])}</td></tr>`).join('\n');
  const pagina = fs.readFileSync(path.join(ECRA, nome), 'utf8')
    .replaceAll('{{VERSAO}}', versao)
    .replaceAll('{{IMPRESSOES}}', linhas)
    .replaceAll('{{MANIFESTOS}}', publicos.manifestos)
    .replaceAll('{{REPOSITORIO}}', publicos.repositorio);
  if (pagina.includes('{{')) throw new Error(`${nome}: ficou uma marca por preencher`);
  return Buffer.from(pagina);
}

/** O nome e o resumo da extensão (no browser e nas lojas) pela língua do
 *  browser, como o ecrã e o popup: pt-* em português, o resto em inglês. */
const NOME_E_RESUMO = {
  en: {
    nome: 'Recato — Private chat',
    nome_curto: 'Recato private',
    resumo: "Recato's private chat with the published code, and the check of the privada.recato.ai page.",
  },
  pt: {
    nome: 'Recato — Conversa privada',
    nome_curto: 'Recato privada',
    resumo: 'A conversa privada do Recato com o código publicado, e a conferência da página privada.recato.ai.',
  },
};
/** As pastas _locales: os browsers e as lojas não juntam pt_PT e pt_BR num «pt». */
const LINGUAS_DA_EXTENSAO = { en: 'en', pt_PT: 'pt', pt_BR: 'pt' };

function linguasDaExtensao() {
  return Object.fromEntries(Object.entries(LINGUAS_DA_EXTENSAO).map(([pasta, lingua]) => {
    const mensagens = Object.fromEntries(Object.entries(NOME_E_RESUMO[lingua])
      .map(([chave, texto]) => [chave, { message: texto }]));
    return [`_locales/${pasta}/messages.json`, Buffer.from(`${JSON.stringify(mensagens, null, 2)}\n`)];
  }));
}

/** O manifest.json da extensão; o Firefox lê os bytes ao passarem
 *  (filterResponseData), o Chrome não tem como. */
function manifestDaExtensao(navegador, versao) {
  const manifest = {
    manifest_version: 3,
    name: '__MSG_nome__',
    short_name: '__MSG_nome_curto__',
    version: versao,
    description: '__MSG_resumo__',
    default_locale: 'en',
    icons: { 16: 'icones/icone-16.png', 32: 'icones/icone-32.png', 48: 'icones/icone-48.png', 128: 'icones/icone-128.png' },
    action: { default_popup: 'popup.html', default_icon: { 16: 'icones/icone-16.png', 32: 'icones/icone-32.png' } },
    permissions: ['storage'],
    host_permissions: ['https://recato.ai/*', 'https://*.recato.ai/*'],
    content_scripts: [
      { matches: ['https://recato.ai/*', 'https://*.recato.ai/*'], exclude_matches: ['https://privada.recato.ai/*'],
        js: ['recato.js'], run_at: 'document_start' },
      { matches: ['https://privada.recato.ai/*'], js: ['conferir.js'], run_at: 'document_idle' },
    ],
    content_security_policy: { extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'" },
  };
  if (navegador === 'firefox') {
    manifest.background = { scripts: ['fundo.js'], type: 'module' };
    manifest.permissions.push('webRequest', 'webRequestBlocking', 'webRequestFilterResponse');
    // O que sai do browser, declarado como a Mozilla exige às extensões novas
    // desde 3/11/2025: o texto das mensagens (cifrado, mas é o que a pessoa
    // escreve) e a sessão que o Recato entrega à extensão. O Firefox só lê
    // esta declaração a partir da 140 (no Android, da 142).
    manifest.browser_specific_settings = {
      gecko: {
        id: 'conversa-privada@recato.ai',
        strict_min_version: '140.0',
        data_collection_permissions: { required: ['personalCommunications', 'authenticationInfo'] },
      },
      gecko_android: { strict_min_version: '142.0' },
    };
  } else {
    manifest.background = { service_worker: 'fundo.js', type: 'module' };
  }
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
}

async function compilarExtensao(navegador, ecra, versao, publicos) {
  const publicacao = {
    name: 'publicacao',
    setup(construtor) {
      construtor.onResolve({ filter: /\/publicacao\.js$/ }, () => ({ path: 'publicacao', namespace: 'publicacao' }));
      construtor.onLoad({ filter: /.*/, namespace: 'publicacao' }, () => ({
        contents: `export const MANIFESTOS = ${JSON.stringify(publicos.manifestos)};\n`
          + `export const REPOSITORIO = ${JSON.stringify(publicos.repositorio)};\n`,
        loader: 'js',
      }));
    },
  };
  const ficheiros = {
    'manifest.json': manifestDaExtensao(navegador, versao),
    'fundo.js': await compilar(path.join(EXTENSAO, 'fundo.js'), { plugins: [publicacao] }),
    'recato.js': await compilar(path.join(EXTENSAO, 'recato.js'), { format: 'iife' }),
    'conferir.js': await compilar(path.join(EXTENSAO, 'conferir.js'), { format: 'iife' }),
    'popup.js': await compilar(path.join(EXTENSAO, 'popup.js'), { plugins: [publicacao] }),
    'popup.html': fs.readFileSync(path.join(EXTENSAO, 'popup.html')),
    'popup.css': fs.readFileSync(path.join(EXTENSAO, 'popup.css')),
    ...linguasDaExtensao(),
  };
  for (const icone of fs.readdirSync(path.join(EXTENSAO, 'icones')).sort()) {
    ficheiros[`icones/${icone}`] = fs.readFileSync(path.join(EXTENSAO, 'icones', icone));
  }
  for (const nome of doEcra(ecra)) {
    ficheiros[`privada/${nome}`] = ecra[nome];
  }
  return ficheiros;
}

function escrever(pasta, ficheiros) {
  fs.rmSync(pasta, { recursive: true, force: true });
  for (const [nome, dados] of Object.entries(ficheiros)) {
    fs.mkdirSync(path.dirname(path.join(pasta, nome)), { recursive: true });
    fs.writeFileSync(path.join(pasta, nome), dados);
  }
}

const impressoes = (ficheiros) => Object.fromEntries(Object.keys(ficheiros).sort()
  .map((nome) => [nome, sha256(ficheiros[nome])]));

export async function construir({ publicacao = 'local', dist = DIST, app = true, pastas = pastasDasApps() } = {}) {
  const versao = JSON.parse(fs.readFileSync(path.join(ECRA, 'package.json'), 'utf8')).version;
  const publicos = enderecosPublicos(publicacao);
  const ecra = await compilarEcra(versao);
  const ficheirosDoEcra = Object.fromEntries(doEcra(ecra).map((nome) => [nome, ecra[nome]]));
  const web = { ...ficheirosDoEcra,
    'confirmar.html': paginaComoConfirmar('confirmar.html', ecra, versao, publicos),
    'confirm.html': paginaComoConfirmar('confirm.html', ecra, versao, publicos),
    'confirmar.css': fs.readFileSync(path.join(ECRA, 'confirmar.css')),
    // O carregador da janela do Recato num site (29/11/2026, privada/carregador.js): a linha que o programador cola
    // no site dele. Só na web: a mesma página, servida também em janela.recato.ai, é a janela.
    'janela.js': await compilar(path.join(ECRA, 'janela.js'), { format: 'iife', minify: true }) };
  const chrome = await compilarExtensao('chrome', ecra, versao, publicos);
  const firefox = await compilarExtensao('firefox', ecra, versao, publicos);

  // O mesmo ecrã, byte a byte, em cada app (o manifesto diz «assets/privada/», o caminho no Android).
  if (app) for (const pasta of pastas) escrever(pasta, ficheirosDoEcra);
  escrever(path.join(dist, 'web'), web);
  escrever(path.join(dist, 'extensao-chrome'), chrome);
  escrever(path.join(dist, 'extensao-firefox'), firefox);
  const manifesto = {
    versao,
    app: impressoes(Object.fromEntries(Object.entries(ficheirosDoEcra).map(([n, d]) => [`assets/privada/${n}`, d]))),
    web: impressoes(web),
    extensao: { chrome: impressoes(chrome), firefox: impressoes(firefox) },
  };
  fs.writeFileSync(path.join(dist, 'manifesto.json'), `${JSON.stringify(manifesto, null, 2)}\n`);
  return manifesto;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { publicacao, dist } = opcoes(process.argv.slice(2));
  // No repositório público não há as apps: compila-se só o resto (pastasDasApps).
  const manifesto = await construir({ publicacao, dist });
  console.log(`versão ${manifesto.versao} (${publicacao}) → ${path.relative(RAIZ, dist)}/`);
  for (const [nome, impressao] of Object.entries(manifesto.web)) {
    console.log(`${impressao}  web/${nome}`);
  }
}

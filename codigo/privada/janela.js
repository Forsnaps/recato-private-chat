// A linha que o programador cola no site (29/11/2026, a janela do Recato dentro de um site; carregador.js): começa
// logo, com o <script> que a trouxe (document.currentScript só existe enquanto ele corre).
import { criarCarregador } from './carregador.js';

if (!globalThis.RecatoJanela) {
  globalThis.RecatoJanela = criarCarregador({ script: document.currentScript }) || undefined;
}

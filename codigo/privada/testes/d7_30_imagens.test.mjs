// D7 «Sem limites», lote 30 (06/12/2026, V36): a conversa privada aceita numa mensagem todas as imagens que a pessoa
// juntar — saíram o máximo de 8 e o aviso «No máximo 8 imagens por mensagem.» (privada.js, imagens.js, textos.js). O
// pedido ao modelo leva as que cabem e diz-lhe quantas ficaram de fora (imagens.js, paraOModelo: ver
// d7_14_imagens.test.mjs). Correm com: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as imagens from '../imagens.js';
import { TEXTOS } from '../textos.js';

test('V36: o ecrã junta todas as imagens escolhidas, sem máximo e sem o aviso «No máximo 8 imagens por mensagem.»',
  () => {
    assert.equal(imagens.MAX_IMAGENS_POR_MENSAGEM, undefined, 'Saiu o máximo (eram 8 por mensagem).');
    assert.equal(TEXTOS.demasiadas_imagens, undefined, 'Saiu o aviso, em português e em inglês.');
    // O que junta os ficheiros escolhidos (com o clip, ou largados) guarda cada imagem, sem contar as que já lá estão.
    const ecra = readFileSync(new URL('../privada.js', import.meta.url), 'utf8');
    const inicio = ecra.indexOf('async function juntarFicheiros(');
    assert.ok(inicio > 0, 'a leitura do privada.js partiu-se');
    const juntar = ecra.slice(inicio, ecra.indexOf('\n}\n', inicio));
    assert.match(juntar, /porEnviar\.push\(await prepararImagem\(ficheiro\)\)/);
    assert.doesNotMatch(juntar, /porEnviar\.length|demasiadas_imagens|break;/,
      'Nenhuma imagem fica de fora por já haver outras na mensagem.');
  });

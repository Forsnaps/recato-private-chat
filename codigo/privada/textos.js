// Os textos do ecrã da conversa privada, em português e em inglês ([pt, en]),
// à parte do privada.js para se poderem testar (privada/testes/textos.test.mjs).
// O que muda fora da app (extensão e página web), onde quem cifra é o browser
// e não o telemóvel, está em TEXTOS_DO_BROWSER.
export const TEXTOS = {
  titulo: ['Conversa privada', 'Private chat'],
  // Só no browser: volta às conversas normais (pedido do Pedro, 27/10/2026).
  voltar_ao_recato: ['Voltar ao Recato', 'Back to Recato'],
  a_verificar: ['A verificar a caixa-forte…', 'Checking the secure enclave…'],
  verificada: ['Caixa-forte verificada: só ela lê o que escreves.',
               'Secure enclave verified: only it can read what you write.'],
  falhou: ['Não foi possível verificar a caixa-forte. Nada foi enviado.',
           'Could not verify the secure enclave. Nothing was sent.'],
  // «A conversa não fica guardada» (19/11/2026, pedido do Pedro: «A conversa privada não deve conseguir nunca ser
  // gravada»).
  aviso: ['O que escreves aqui, e as imagens e os documentos que juntares, é cifrado no teu telemóvel e só é lido dentro da caixa-forte. Nem o Recato o consegue ler. A conversa não fica guardada: quando fechares este ecrã, desaparece. Se for preciso pesquisar na web, o Recato avisa-te antes: a pesquisa torna a conversa menos privada.',
          'What you write here, and the images and documents you add, is encrypted on your phone and only read inside the secure enclave. Not even Recato can read it. The chat is not saved: when you close this screen, it is gone. If a web search is needed, Recato warns you first: searching makes the chat less private.'],
  placeholder: ['Escreve aqui…', 'Type here…'],
  enviar: ['Enviar', 'Send'],
  // O «Parar» (28/10/2026): a única coisa que para uma resposta; o texto do chat do Recato.
  parar: ['Parar', 'Stop'],
  // A mensagem que a pessoa escreve a meio do trabalho (08/12/2026): o modelo continua com ela na ronda seguinte; se a
  // resposta acabar primeiro, segue como a pergunta seguinte. O %s é o texto dela.
  mensagem_a_meio: ['A pessoa escreveu isto a meio do trabalho que estás a fazer (não é uma pergunta nova: faz parte do mesmo pedido). Continua o trabalho já com esta informação; não comeces de novo nem repitas o que já fizeste:\n\n%s',
                    'The person wrote this while you were working (it is not a new question: it is part of the same request). Carry on with the work using this information; do not start over or repeat what you have already done:\n\n%s'],
  a_meio_nota: ['Recebida a meio do trabalho', 'Received mid-work'],
  a_meio_seguir: ['A seguir — segue quando esta resposta acabar', 'Next — it goes when this response ends'],
  interrompida: ['Resposta interrompida.', 'Response stopped.'],
  sem_rede: ['Sem ligação. A tentar outra vez…', 'No connection. Trying again…'],
  // Só no browser (página e extensão), enquanto responde (pedidos do Pedro, 28/10/2026): fechar o separador não
  // interrompe a resposta, que fica à espera de quem volta (espera.js).
  fechar_o_separador: ['Podes fechar este separador: a resposta continua e fica à tua espera neste browser.',
                       'You can close this tab: the response carries on and will be waiting for you in this browser.'],
  sem_saldo: ['Não tens saldo para continuar.', 'You have no balance left.'],
  // O saldo com várias respostas ao mesmo tempo (14/11/2026, as frases do chat do Recato): à espera de que as
  // outras acabem, e a nota de uma resposta que o saldo cortou a meio (o que já escreveu fica).
  saldo_em_uso_espera: ['O saldo que resta está a ser usado por outras respostas em curso. Esta continua quando uma terminar…',
                        'The remaining balance is being used by other replies in progress. This one will carry on when one finishes…'],
  sem_saldo_a_meio: ['Não consegui terminar: não tens saldo para continuar.', 'I couldn\'t finish: you have no balance left.'],
  saldo_em_uso_a_meio: ['Não consegui terminar: o saldo que resta está a ser usado por outras respostas em curso. Quando uma terminar, pede «continua».',
                        'I couldn\'t finish: the remaining balance is being used by other replies in progress. When one finishes, ask me to «continue».'],
  erro: ['A resposta falhou. Tenta outra vez.', 'The answer failed. Please try again.'],
  // Quanto pensa a conversa, «Baixo», «Alto» ou «Máximo» (os textos do chat do Recato, 26/10/2026). Na dica, o %s é a
  // tecla que envia a pensar ao máximo.
  nivel_titulo: ['Pensar, nesta conversa', 'Thinking, in this chat'],
  nivel_dica: ['Pensar, nesta conversa · %s envia a pensar ao máximo',
               'Thinking, in this chat · %s sends with maximum thinking'],
  baixo: ['Baixo', 'Low'],
  baixo_nota: ['Pensa menos · poupa pouco tempo · responde pior', 'Thinks less · saves little time · answers worse'],
  alto: ['Alto', 'High'],
  alto_nota: ['Pensa o necessário · responde mais depressa', 'Thinks as much as needed · answers faster'],
  maximo: ['Máximo', 'Max'],
  maximo_nota: ['Melhor nos pedidos difíceis · até 1–2 min · gasta mais saldo',
                'Best for hard requests · up to 1–2 min · uses more balance'],
  a_pensar_maximo: ['A pensar ao máximo…', 'Thinking at maximum depth…'],
  // A pesquisa na web: avisa que torna a conversa menos privada, diz porquê e
  // pergunta se a pessoa quer mesmo assim (pedido do Pedro, 26/10/2026).
  pesquisa_titulo: ['Pesquisar na web torna esta conversa menos privada',
                    'Searching the web makes this chat less private'],
  pesquisa_explica: ['Porquê: para pesquisar, a frase acima tem de sair da caixa-forte cifrada. Passa pelo servidor do Recato e pelo motor de pesquisa, que a conseguem ler. Se for preciso ler páginas que a pesquisa encontrar, abrem-se sem voltar a perguntar. O resto da conversa continua cifrado, mas a frase e essas páginas podem revelar o assunto de que estás a falar.',
                     'Why: to search, the phrase above has to leave the encrypted secure enclave. It goes through Recato\'s server and the search engine, which can read it. If any of the pages it finds need to be read, they are opened without asking again. The rest of the chat stays encrypted, but the phrase and those pages may reveal what you are talking about.'],
  pesquisa_pergunta: ['Queres pesquisar na web mesmo assim?', 'Do you still want to search the web?'],
  pagina_titulo: ['Abrir esta página torna esta conversa menos privada',
                  'Opening this page makes this chat less private'],
  pagina_explica: ['Porquê: para abrir a página, o endereço acima tem de sair da caixa-forte cifrada. Passa pelo servidor do Recato e pelo motor de pesquisa, que o conseguem ler, e o site recebe o pedido da página. O resto da conversa continua cifrado, mas o endereço pode revelar o assunto de que estás a falar.',
                   'Why: to open the page, the address above has to leave the encrypted secure enclave. It goes through Recato\'s server and the search engine, which can read it, and the site receives the request for the page. The rest of the chat stays encrypted, but the address may reveal what you are talking about.'],
  // Com palavras a procurar na página, saem elas também (22/12/2026).
  pagina_e_palavras_explica: ['Porquê: para abrir a página e procurar lá, o endereço e as palavras acima têm de sair da caixa-forte cifrada. Passam pelo servidor do Recato, que os consegue ler. O endereço passa também pelo motor de pesquisa, e o site recebe o pedido da página. O resto da conversa continua cifrado, mas o endereço e as palavras podem revelar o assunto de que estás a falar.',
                              'Why: to open the page and look there, the address and the words above have to leave the encrypted secure enclave. They go through Recato\'s server, which can read them. The address also goes through the search engine, and the site receives the request for the page. The rest of the chat stays encrypted, but the address and the words may reveal what you are talking about.'],
  pagina_pergunta: ['Queres abrir a página mesmo assim?', 'Do you still want to open the page?'],
  // Com «Não voltar a perguntar», um endereço que só o modelo escreveu pergunta na mesma (22/12/2026).
  pagina_porque: ['Perguntamos na mesma porque não foste tu que escreveste este endereço, nem veio de uma pesquisa: escolheu-o o modelo.',
                  'We ask anyway because you didn\'t write this address and no search returned it: the model chose it.'],
  no_site: ['em', 'on'],
  a_procurar: ['à procura de', 'looking for'],
  // Autorizar as pesquisas seguintes da conversa (26/10/2026, opção A do Pedro).
  sempre_nesta_conversa: ['Não voltar a perguntar nesta conversa', 'Don\'t ask again in this chat'],
  sempre_nota: ['Numa conversa nova volta a perguntar. Um endereço escolhido pelo modelo pergunta sempre.',
                'A new chat asks again. An address the model chose always asks.'],
  web_sem_perguntar: ['Web sem perguntar', 'Web without asking'],
  voltar_a_perguntar: ['Voltar a perguntar antes de pesquisar', 'Ask again before searching'],
  pesquisado_sem_perguntar: ['Pesquisado na web (sem perguntar):', 'Searched the web (without asking):'],
  pagina_aberta_sem_perguntar: ['Página aberta (sem perguntar):', 'Page opened (without asking):'],
  pesquisar: ['Sim, pesquisar', 'Yes, search'],
  nao_pesquisar: ['Não pesquisar', 'Don\'t search'],
  abrir_pagina: ['Sim, abrir', 'Yes, open'],
  nao_abrir: ['Não abrir', 'Don\'t open'],
  pesquisado: ['Pesquisado na web:', 'Searched the web:'],
  nao_pesquisado: ['Não pesquisado:', 'Not searched:'],
  pagina_aberta: ['Página aberta:', 'Page opened:'],
  pagina_nao_aberta: ['Página não aberta:', 'Page not opened:'],
  a_pesquisar: ['A pesquisar na web…', 'Searching the web…'],
  // As imagens (lê-as o GLM-5.3-Flash, na mesma caixa-forte) e os documentos
  // (lê-os o próprio ecrã, como o chat do Recato; 27/10/2026).
  anexar: ['Juntar imagens ou documentos', 'Add images or documents'],
  tirar_imagem: ['Tirar esta imagem', 'Remove this image'],
  tirar_ficheiro: ['Tirar este documento', 'Remove this document'],
  // Os ficheiros que o Recato faz (27/10/2026), para descarregar.
  descarregar: ['Descarregar %s', 'Download %s'],
  a_preparar_ficheiro: ['A preparar…', 'Preparing…'],
  erro_descarregar: ['Não foi possível descarregar o ficheiro. Tenta outra vez.', 'Could not download the file. Please try again.'],
  nao_e_imagem: ['Só se podem juntar imagens (fotografias, capturas de ecrã).',
                 'You can only add images (photos, screenshots).'],
  imagem_invalida: ['Não foi possível abrir esta imagem.', 'Could not open this image.'],
  a_ver_imagens: ['A ver as imagens…', 'Looking at the images…'],
  // As imagens da conversa que não cabem no pedido descrevem-se uma vez, como no chat (V37, D7, 06/12/2026).
  a_ver_imagens_da_conversa: ['A ver as imagens da conversa: {feitas} de {total}…',
                              "Looking at the conversation's images: {feitas} of {total}…"],
  erro_imagens: ['Não foi possível ler as imagens. Tenta outra vez.', 'Could not read the images. Please try again.'],
  // Uma vez, a quem tinha o histórico ligado neste aparelho (19/11/2026): as conversas guardadas foram apagadas.
  historico_apagado: ['As conversas privadas deixaram de ficar guardadas, e as que estavam guardadas foram apagadas.',
                      'Private chats are no longer saved, and the ones that were saved have been deleted.'],
  // Desde 21/11/2026 abre-se no menu «Privacidade» da caixa de escrita (fs_chat_autonomo, menu_privacidade.xml);
  // até aí era o botão «Privada».
  sem_sessao: ['Abre a conversa privada a partir do Recato: menu «Privacidade», na caixa de escrita, e depois «Abrir ecrã privado».',
               'Open the private chat from Recato: the «Privacy» menu in the message box, then «Open private screen».'],
  faixa_web: ['Esta página vem do servidor do Recato: sem a extensão (ou a app) não consegues confirmar que é a publicada.',
              'This page comes from Recato\'s server: without the extension (or the app) you cannot confirm it is the published one.'],
  como_confirmar: ['Como confirmar', 'How to check'],
  // Só na janela do Recato dentro do site de um programador (29/11/2026, TEXTOS_DA_JANELA): estão aqui porque os
  // elementos deles vêm no index.html de todos os sítios, escondidos.
  nao_autorizada: ['Este assistente não está autorizado nesta app.',
                   'This assistant is not authorised in this app.'],
  // Quem paga a chave da janela chegou ao limite do mês que o titular da conta lhe pôs, com saldo na conta (03/12/2026,
  // o Pedro: a janela diz porque não está disponível). Sem saldo na conta, são sem_saldo e sem_saldo_a_meio de
  // TEXTOS_DA_JANELA.
  limite_do_mes: ['O assistente não está disponível: chegou ao limite de gasto deste mês.',
                  'The assistant isn\'t available: it has reached this month\'s spending limit.'],
  limite_do_mes_a_meio: ['Não consegui terminar: chegou ao limite de gasto deste mês.',
                         'I couldn\'t finish: this month\'s spending limit has been reached.'],
  fechar: ['Fechar', 'Close'],
  funciona_com: ['Funciona com Recato', 'Powered by Recato'],
  // As ações da app onde a janela está (30/11/2026, acoes.js): também só na janela. O aviso do topo quando a app as
  // tem (a app vê os pedidos que o assistente lhe faz), o cartão do «sim» das que mudam dados e as linhas que ficam.
  aviso_com_acoes: ['O que escreves aqui, e as imagens e os documentos que juntares, é cifrado neste browser e só é lido dentro da caixa-forte. Nem o Recato nem esta app conseguem ler a conversa. Quando o assistente precisa de dados desta app, pede-os à própria app, que vê só esse pedido (fica à vista aqui); antes de mudar alguma coisa na app, pergunta-te. A conversa não fica guardada: quando saíres desta página, desaparece. Se for preciso pesquisar na web, o assistente avisa-te antes: a pesquisa torna a conversa menos privada.',
                    'What you write here, and the images and documents you add, is encrypted in this browser and only read inside the secure enclave. Neither Recato nor this app can read the chat. When the assistant needs data from this app, it asks the app itself, which only sees that request (shown here); before changing anything in the app, it asks you. The chat is not saved: when you leave this page, it is gone. If a web search is needed, the assistant warns you first: searching makes the chat less private.'],
  app_titulo: ['O assistente quer fazer isto na app', 'The assistant wants to do this in the app'],
  app_pergunta: ['Fazer isto na app?', 'Do this in the app?'],
  app_fazer: ['Sim, fazer', 'Yes, do it'],
  app_nao_fazer: ['Não fazer', 'Don\'t do it'],
  a_consultar_a_app: ['A consultar a app…', 'Looking it up in the app…'],
  a_fazer_na_app: ['A fazer na app…', 'Working in the app…'],
  app_consultado: ['Consultado na app:', 'Looked up in the app:'],
  app_a_fazer: ['A fazer na app:', 'Doing in the app:'],
  app_feito: ['Feito na app:', 'Done in the app:'],
  app_nao_feito: ['Não feito:', 'Not done:'],
  app_falhou: ['A app não conseguiu:', 'The app couldn\'t do it:'],
  // O «Parar» a meio de uma ação que muda dados: a janela deixa de esperar, mas a app pode acabá-la na mesma.
  app_parado: ['Parado antes de a app responder (vê na app se ficou feito):',
               'Stopped before the app replied (check in the app whether it was done):'],
};
// A janela do Recato dentro do site de um programador (29/11/2026): quem conversa é uma pessoa do site, que não tem
// conta no Recato nem saldo — quem paga é a empresa. O que muda nela; o resto vem de TEXTOS_DO_BROWSER e de TEXTOS.
export const TEXTOS_DA_JANELA = {
  // Sem título na chave da empresa.
  titulo: ['Assistente', 'Assistant'],
  aviso: ['O que escreves aqui, e as imagens e os documentos que juntares, é cifrado neste browser e só é lido dentro da caixa-forte. Nem o Recato nem esta app o conseguem ler. A conversa não fica guardada: quando saíres desta página, desaparece. Se for preciso pesquisar na web, o assistente avisa-te antes: a pesquisa torna a conversa menos privada.',
          'What you write here, and the images and documents you add, is encrypted in this browser and only read inside the secure enclave. Neither Recato nor this app can read it. The chat is not saved: when you leave this page, it is gone. If a web search is needed, the assistant warns you first: searching makes the chat less private.'],
  fechar_o_separador: ['Podes fechar esta janela: a resposta continua e fica à tua espera neste browser.',
                       'You can close this window: the response carries on and will be waiting for you in this browser.'],
  // Sem saldo na conta de quem paga: diz-se porquê (03/12/2026, o Pedro: «deve avisar que a conta não tem saldo»), mas
  // nunca que é preciso carregar — quem conversa não tem conta no Recato. «a» e «conta» sempre juntos ( ): um
  // «a» sozinho no fim da linha lia-se mal.
  sem_saldo: ['O assistente não está disponível: a conta não tem saldo.',
              'The assistant isn\'t available: the account has no balance left.'],
  sem_saldo_a_meio: ['Não consegui terminar: a conta ficou sem saldo.',
                     'I couldn\'t finish: the account has run out of balance.'],
  saldo_em_uso_espera: ['Há muitos pedidos ao mesmo tempo. Esta resposta continua quando houver vez…',
                        'There are many requests at the same time. This reply will carry on when there is room…'],
  saldo_em_uso_a_meio: ['Não consegui terminar: há muitos pedidos ao mesmo tempo. Daqui a pouco, pede «continua».',
                        'I couldn\'t finish: there are many requests at the same time. In a moment, ask me to «continue».'],
  maximo_nota: ['Melhor nos pedidos difíceis · até 1–2 min', 'Best for hard requests · up to 1–2 min'],
  sem_sessao: ['Não foi possível abrir o assistente. Recarrega a página.',
               'Could not open the assistant. Reload the page.'],
};
export const TEXTOS_DO_BROWSER = {
  aviso: ['O que escreves aqui, e as imagens e os documentos que juntares, é cifrado neste browser e só é lido dentro da caixa-forte. Nem o Recato o consegue ler. A conversa não fica guardada: quando fechares este separador, desaparece. Se for preciso pesquisar na web, o Recato avisa-te antes: a pesquisa torna a conversa menos privada.',
          'What you write here, and the images and documents you add, is encrypted in this browser and only read inside the secure enclave. Not even Recato can read it. The chat is not saved: when you close this tab, it is gone. If a web search is needed, Recato warns you first: searching makes the chat less private.'],
};

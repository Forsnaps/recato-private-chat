# Copyright (c) 2026 Forsnaps AI - Soluções Tecnológicas, Unipessoal Lda.
# Todos os direitos reservados (all rights reserved) — ver privada/licencas.txt.
"""Os ficheiros da conversa privada (27/10/2026, decisão do Pedro: «mesmo código»).

Corre no ecrã, no browser ou na app, com o Pyodide (python_trabalhador.js),
e usa os MESMOS módulos do chat do Recato que fazem os ficheiros
(documentos.py e revisoes.py, copiados tal como estão por
scripts/python_do_chat.py para forsnaps/addons/forsnaps_ai_chat/). O que
aqui está é o que o servidor faz à volta deles nas ferramentas create_file e
append_to_file (forsnaps_ai_chat, controllers/ai_chat.py: _tool_create_file,
_tool_append_to_file e _gerar_ficheiro), sem a base de dados: o ficheiro fica
na conversa, cifrado, e guarda-se a «fonte» dele (os argumentos do
create_file, como _fontes_dos_ficheiros no servidor), de onde o ecrã o volta a
fazer. O que o modelo recebe de volta (_saida_do_ficheiro) e a junção das
partes (_juntar_markdown) são os do chat (controllers/ai_chat.py, gerado por
scripts/python_do_chat.py) desde 24/12/2026; um teste do servidor
(TestConversaPrivada) confere que o ecrã responde ao modelo como o chat.

Só muda o PDF: no servidor o HTML de documentos.gerar('pdf') passa pelo
wkhtmltopdf; aqui é o fpdf2 que o desenha, a partir do mesmo HTML.
"""
import json
import pathlib
import re
import types

from forsnaps.addons.forsnaps_ai_chat import documentos, entrega_ficheiros
from forsnaps.addons.forsnaps_ai_chat.controllers.ai_chat import _juntar_markdown, _saida_do_ficheiro

#: As letras do PDF (DejaVu, com o «€» e as letras portuguesas): no
#: Pyodide, na pasta que o trabalhador monta.
PASTA_DAS_LETRAS = pathlib.Path('/privada/letras')
LETRAS = {'': 'DejaVuSans.ttf', 'B': 'DejaVuSans-Bold.ttf', 'I': 'DejaVuSans-Oblique.ttf',
          'BI': 'DejaVuSans-BoldOblique.ttf'}

NOTA_DO_CREATE = ('O ficheiro segue anexado à tua resposta: diz ao utilizador que o pode descarregar e '
                  'não repitas o conteúdo todo no chat. Se ainda faltam partes, acrescenta-as com '
                  'append_to_file e este attachment_id.')
NOTA_DO_SUBSTITUIDO = (' Substituiu o ficheiro com o mesmo nome que criaste antes nesta resposta: o '
                       'utilizador recebe só este.')
NOTA_DO_APPEND = ('Parte acrescentada: o ficheiro continua a ser um só, anexado à tua resposta. '
                  'Se ainda faltam partes, acrescenta-as da mesma maneira.')


def _sem_rede_no_fpdf():
    """O fpdf2 importa peças de HTTPS (para ir buscar imagens à rede) que o
    Pyodide não tem: ficam peças vazias — aqui nunca se vai à rede."""
    import http.client
    import urllib.request
    if not hasattr(urllib.request, 'HTTPSHandler'):
        urllib.request.HTTPSHandler = type('HTTPSHandler', (urllib.request.BaseHandler,), {})
    if not hasattr(http.client, 'HTTPSConnection'):
        http.client.HTTPSConnection = http.client.HTTPConnection


def pdf_do_html(html):
    """O PDF (bytes) do HTML que documentos.gerar('pdf') devolve, com os
    tamanhos do estilo dele (corpo 11 pt, títulos 20/16/13 pt, margens 20 mm)."""
    _sem_rede_no_fpdf()
    from fpdf import FPDF, FontFace
    pdf = FPDF(format='A4')
    pdf.set_margins(20, 20, 20)
    pdf.set_auto_page_break(True, margin=20)
    titulo = re.search(r'<title>(.*?)</title>', html, re.S)
    if titulo:
        pdf.set_title(documentos._html.unescape(titulo.group(1)))
    familia = 'helvetica'
    if all((PASTA_DAS_LETRAS / f).exists() for f in LETRAS.values()):
        familia = 'DejaVu'
        for estilo, ficheiro in LETRAS.items():
            pdf.add_font('DejaVu', estilo, str(PASTA_DAS_LETRAS / ficheiro))
    pdf.set_font(familia, size=11)
    pdf.set_text_color(0x22, 0x22, 0x22)
    pdf.add_page()
    corpo = html.split('<body>', 1)[-1].rsplit('</body>', 1)[0]
    estilos = {
        'h1': FontFace(family=familia, emphasis='BOLD', size_pt=20),
        'h2': FontFace(family=familia, emphasis='BOLD', size_pt=16),
        'h3': FontFace(family=familia, emphasis='BOLD', size_pt=13),
        'h4': FontFace(family=familia, emphasis='BOLD', size_pt=11),
        'pre': FontFace(family=familia, size_pt=9.5),
        'code': FontFace(family=familia, size_pt=9.5),
    }
    pdf.write_html(corpo, tag_styles=estilos, li_prefix_color=(0x22, 0x22, 0x22))
    return bytes(pdf.output())


def _gerar(fonte):
    """``(bytes, resumo das contas ou None)`` do ficheiro descrito em *fonte*
    (os argumentos do create_file), como _gerar_ficheiro no servidor: com o
    texto e as linhas inteiros (05/12/2026, decisão do Pedro na página «Sem
    limites», D4: o Markdown de um só argumento era cortado aos 200 000
    carateres)."""
    formato = fonte['format']
    resumo = None
    if fonte.get('computed') or fonte.get('totals'):
        dados, resumo = documentos.gerar_tabela(
            formato, conteudo=fonte.get('content'), linhas=fonte.get('rows'), titulo=fonte.get('title'),
            calculadas=fonte.get('computed'), totais=fonte.get('totals'),
            rotulo_total=fonte.get('total_label'))
    else:
        dados = documentos.gerar(formato, conteudo=fonte.get('content'),
                                 linhas=fonte.get('rows'), titulo=fonte.get('title'))
    if formato == 'pdf':
        dados = pdf_do_html(dados.decode('utf-8'))
    return dados, resumo


def _saida(attachment_id, nome, formato, dados, resumo, nota):
    """O que o create_file e o append_to_file devolvem ao modelo, pelo chat."""
    return _saida_do_ficheiro(types.SimpleNamespace(id=attachment_id), nome, formato, dados, resumo, nota)


def criar(args, attachment_id, anteriores=None):
    """create_file: ``{'id', 'fonte', 'nome', 'formato', 'mime', 'dados', 'saida'}``,
    ou ``{'erro'}`` (o JSON que o modelo recebe), como _tool_create_file.

    *anteriores* ({nome: id}): os ficheiros que a resposta já entregou. Com o
    nome de um deles, refaz-se esse, com o id que tinha (24/12/2026, como
    _tirar_os_anteriores_com_o_mesmo_nome no chat desde 12/12/2026: a pessoa
    recebia os dois, com o mesmo nome e o primeiro já ultrapassado)."""
    try:
        formato = str(args.get('format') or '').strip().lower()
        if formato not in documentos.FORMATOS_GERAVEIS:
            raise ValueError(f'formato não suportado: {formato!r} '
                             f'(aceites: {", ".join(documentos.FORMATOS_GERAVEIS)})')
        nome = documentos.nome_seguro(args.get('name'), formato)
        fonte = {'format': formato, 'name': nome}
        for chave in ('content', 'rows', 'title', 'computed', 'totals', 'total_label'):
            if args.get(chave):
                fonte[chave] = args[chave]
        dados, resumo = _gerar(fonte)
        nota = NOTA_DO_CREATE
        if nome in (anteriores or {}):
            attachment_id = anteriores[nome]
            nota += NOTA_DO_SUBSTITUIDO
        return {'id': attachment_id, 'fonte': fonte, 'nome': nome, 'formato': formato,
                'mime': documentos.MIMES[formato], 'dados': dados,
                'saida': _saida(attachment_id, nome, formato, dados, resumo, nota)}
    except ValueError as e:
        return {'erro': json.dumps({'error': str(e)}, ensure_ascii=False)}
    except Exception:  # noqa: BLE001 — como no chat: o modelo lê só o erro genérico
        return {'erro': json.dumps({'error': 'falha a processar o ficheiro'})}


def acrescentar(fonte, args, attachment_id):
    """append_to_file: junta uma parte ao ficheiro de *fonte* e refá-lo
    (_tool_append_to_file); o mesmo formato de resposta que criar."""
    try:
        if not isinstance(fonte, dict) or not fonte.get('format'):
            raise ValueError('ficheiro não encontrado: só se acrescenta a um ficheiro criado com '
                             'create_file nesta resposta — usa o attachment_id que ele devolveu')
        conteudo = args.get('content')
        linhas = args.get('rows')
        tem_texto = isinstance(conteudo, str) and conteudo.strip()
        if linhas is not None and not isinstance(linhas, list):
            raise ValueError('`rows` tem de ser uma lista de linhas')
        if not tem_texto and not linhas:
            raise ValueError('nada para acrescentar: dá o Markdown em content ou as linhas em rows')
        nova = dict(fonte)
        # Cada parte entra inteira e a folha cresce sem máximo de linhas, como no servidor (05/12/2026, decisão do
        # Pedro na página «Sem limites», D4: eram 200 000 carateres por parte e 5 000 linhas por folha).
        if tem_texto:
            nova['content'] = _juntar_markdown(fonte.get('content') or '', conteudo)
        if linhas:
            if fonte.get('rows'):
                if linhas[0] == fonte['rows'][0]:
                    linhas = linhas[1:]
                nova['rows'] = list(fonte['rows']) + list(linhas)
            else:
                nova['content'] = _juntar_markdown(
                    nova.get('content') or '',
                    '\n'.join('| ' + ' | '.join(str(v) for v in fila) + ' |'
                              for fila in linhas if isinstance(fila, list)))
        nome, formato = fonte['name'], fonte['format']
        # Sem o máximo de 10 MB do ficheiro feito em partes (05/12/2026, decisão do Pedro na página «Sem limites»,
        # D4; o chat já não o tem desde a D2): o limite de fora é a memória do telemóvel.
        dados, resumo = _gerar(nova)
        return {'fonte': nova, 'nome': nome, 'formato': formato, 'mime': documentos.MIMES[formato],
                'dados': dados, 'saida': _saida(attachment_id, nome, formato, dados, resumo, NOTA_DO_APPEND)}
    except ValueError as e:
        return {'erro': json.dumps({'error': str(e)}, ensure_ascii=False)}
    except Exception:  # noqa: BLE001
        return {'erro': json.dumps({'error': 'falha a processar o ficheiro'})}


def gerar(fonte):
    """Os bytes de um ficheiro guardado na conversa, refeito da fonte (para o
    descarregar outra vez)."""
    return _gerar(fonte)[0]


def entrega(texto, pedido, entregues):
    """A entrega dos ficheiros de uma resposta (30/10/2026), pelas regras do
    chat (entrega_ficheiros, as de _confirmar_entrega_de_ficheiro): se o
    *texto* anuncia um ficheiro e que formatos o *pedido* da pessoa quer que
    não estão nos *entregues* (os dos ficheiros feitos na resposta). A ronda
    de reparação é o ecrã que a faz (pesquisa.js)."""
    return {'anuncia': entrega_ficheiros.anuncia_ficheiro(texto or ''),
            'em_falta': sorted(entrega_ficheiros.formatos_em_falta(pedido or '', set(entregues or ())))}

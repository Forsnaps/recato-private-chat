# Copyright (c) 2026 Forsnaps AI - Soluções Tecnológicas, Unipessoal Lda.
# Todos os direitos reservados (all rights reserved) — ver privada/licencas.txt.
# Copiado do chat do Recato (forsnaps_ai_chat/leituras_aos_bocados.py) por mobile-recato/scripts/python_do_chat.py, sem os
# comentários nem as notas internas: não se edita à mão.
import os
import re
import shutil
import tempfile
import threading

def bocado(texto, desde, tamanho):
    desde = max(0, desde if isinstance(desde, int) else 0)
    pedaco = texto[desde:desde + max(1, tamanho)]
    seguinte = desde + len(pedaco)
    return (pedaco, seguinte if seguinte < len(texto) else None)

def primeira_linha(valor, erro):
    if valor in (None, ''):
        return 1
    if isinstance(valor, float) and valor.is_integer():
        valor = int(valor)
    texto = '' if isinstance(valor, (bool, float)) else str(valor).strip()
    if not re.fullmatch('[0-9]+', texto) or int(texto) < 1:
        raise erro('primeira_linha: o número da linha onde começa o bocado (1, 2, …), como vem em «bocado» no resultado anterior')
    return int(texto)

def linhas_aos_bocados(primeira, por_bocado, total, ferramenta, erro):
    if primeira > max(1, total):
        raise erro('primeira_linha: a tabela tem %d linhas' % total)
    inicio = primeira - 1
    fim = min(total, inicio + por_bocado)
    if not inicio and fim == total:
        return (slice(0, total), None)
    volta = {'primeira_linha': primeira, 'ultima_linha': fim, 'linhas_ao_todo': total, 'faltam': total - fim}
    if fim < total:
        volta['seguinte'] = {'primeira_linha': fim + 1}
        volta['nota'] = 'tabela longa, aos bocados de %d linhas: aqui vão as linhas %d a %d de %d, e faltam %d (as mais recentes). Para as ler, chama %s outra vez com os mesmos argumentos e primeira_linha=%d (e assim até faltarem 0), e junta os bocados; não respondas sobre o intervalo todo só com este bocado' % (por_bocado, primeira, fim, total, total - fim, ferramenta, fim + 1)
    else:
        volta['nota'] = 'é o último bocado da tabela: junta-o aos anteriores'
    return (slice(inicio, fim), volta)

class Guardados:

    def __init__(self, com_ficheiros=True):
        self.com_ficheiros = com_ficheiros
        self._pasta = None
        self._fechado = False
        self._textos = {}
        self._metas = {}
        self._ficheiros = {}
        self._trinco = threading.Lock()

    def _escrever(self, dados):
        with self._trinco:
            if self._fechado:
                return None
            if self._pasta is None:
                self._pasta = tempfile.mkdtemp(prefix='forsnaps_leituras_')
            descritor, caminho = tempfile.mkstemp(dir=self._pasta)
        with os.fdopen(descritor, 'wb') as ficheiro:
            ficheiro.write(dados)
        return caminho

    @staticmethod
    def _ler(caminho):
        try:
            with open(caminho, 'rb') as ficheiro:
                return ficheiro.read()
        except OSError:
            return None

    def guardar_texto(self, chave, texto, **meta):
        caminho = self._escrever(texto.encode('utf-8'))
        if caminho is None:
            return
        with self._trinco:
            if self._fechado:
                return
            antigo = self._textos.get(chave)
            self._textos[chave] = caminho
            self._metas[chave] = dict(meta)
        if antigo:
            self._apagar(antigo)

    def apagar_texto(self, chave):
        with self._trinco:
            antigo = self._textos.pop(chave, None)
            self._metas.pop(chave, None)
        if antigo:
            self._apagar(antigo)

    def texto(self, chave):
        caminho = self._textos.get(chave)
        dados = self._ler(caminho) if caminho else None
        return dados.decode('utf-8') if dados is not None else None

    def meta(self, chave):
        return dict(self._metas.get(chave) or {})

    def guardar_ficheiro(self, endereco, nome, dados):
        caminho = self._escrever(dados)
        if caminho is None:
            return
        with self._trinco:
            if self._fechado:
                return
            antigo = self._ficheiros.get(endereco)
            self._ficheiros[endereco] = (nome, caminho)
        if antigo:
            self._apagar(antigo[1])

    def ficheiro(self, endereco):
        guardado = self._ficheiros.get(endereco)
        dados = self._ler(guardado[1]) if guardado else None
        return (guardado[0], dados) if dados is not None else None

    @staticmethod
    def _apagar(caminho):
        try:
            os.unlink(caminho)
        except OSError:
            pass

    def fechar(self):
        with self._trinco:
            self._fechado = True
            pasta, self._pasta = (self._pasta, None)
            self._textos.clear()
            self._metas.clear()
            self._ficheiros.clear()
        if pasta:
            shutil.rmtree(pasta, ignore_errors=True)

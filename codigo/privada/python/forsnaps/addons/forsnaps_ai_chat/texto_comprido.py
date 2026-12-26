# Copyright (c) 2026 Forsnaps AI - Soluções Tecnológicas, Unipessoal Lda.
# Todos os direitos reservados (all rights reserved) — ver privada/licencas.txt.
# Copiado do chat do Recato (forsnaps_ai_chat/texto_comprido.py) por mobile-recato/scripts/python_do_chat.py, sem os
# comentários nem as notas internas: não se edita à mão.
import difflib
import itertools
import re
_ESPACOS_SEGUIDOS_RE = re.compile('\\s{2,}')
_ETIQUETA_RE = re.compile('<[^>]+>')
_NOME_E_LUGAR_RE = re.compile('([^(,]+)\\((.+)\\)$|([^,]+),(.+)$')

def espacos_juntos(texto):
    return _ESPACOS_SEGUIDOS_RE.sub(lambda m: '\n' if '\n' in m.group() else ' ', texto or '')

def sem_vedacao(texto, lingua='(?i:json)?'):
    texto = re.sub('^```' + lingua + '\\s*', '', (texto or '').strip())
    return texto[:-3].rstrip() if texto.endswith('```') else texto

def objeto_json(texto):
    texto = texto or ''
    inicio, fim = (texto.find('{'), texto.rfind('}'))
    return texto[inicio:fim + 1] if 0 <= inicio < fim else ''

def sem_etiquetas(texto, troca='', padrao=_ETIQUETA_RE):
    texto = texto or ''
    fim = texto.rfind('>') + 1
    return padrao.sub(troca, texto[:fim]) + texto[fim:]

def sem_elementos(texto, nomes, sozinhas=False):
    texto = texto or ''
    fechos = re.compile('</(?:%s)\\s*>' % nomes, re.I)
    fecho = fechos.search(texto)
    partes, copiado, fim = ([], 0, -1)
    for abre in re.finditer('<(?:%s)\\b' % nomes, texto, re.I):
        if abre.start() < copiado:
            continue
        if fim < abre.end():
            fim = texto.find('>', abre.end())
        if fim < 0:
            break
        while fecho and fecho.start() < abre.end():
            fecho = fechos.search(texto, fecho.end())
        if sozinhas and fim > abre.end() and (texto[fim - 1] == '/'):
            ate = fim + 1
        elif fecho:
            ate = fecho.end()
        elif sozinhas:
            continue
        else:
            ate = fim + 1
        partes.append(texto[copiado:abre.start()])
        copiado = ate
    return ''.join(partes) + texto[copiado:]

def etiquetas(texto, padrao=_ETIQUETA_RE):
    texto = texto or ''
    return (m.group() for m in padrao.finditer(texto, 0, texto.rfind('>') + 1))

def nome_e_lugar(texto):
    achado = _NOME_E_LUGAR_RE.match(' '.join((texto or '').split()))
    if not achado:
        return None
    nome, lugar = achado.group(1, 2) if achado.group(1) else achado.group(3, 4)
    return (nome.strip(), lugar.strip())

def texto_do_titulo(resto):
    return resto.strip().rstrip('#').rstrip()
PARES_DE_UMA_COMPARACAO = 15000000
_PALAVRA_RE = re.compile('\\S+\\s*|\\s+')

class _Comparacao(difflib.SequenceMatcher):

    def __init__(self, a, b, conta):
        super().__init__(None, a, b, autojunk=False)
        self._conta = conta
        self.acabou = False

    def find_longest_match(self, alo=0, ahi=None, blo=0, bhi=None):
        a, b = (self.a, self.b)
        ahi, bhi = (len(a) if ahi is None else ahi, len(b) if bhi is None else bhi)
        pares = ahi - alo + sum((len(self.b2j.get(x, ())) for x in a[alo:ahi]))
        if pares <= self._conta[0]:
            self._conta[0] -= pares
            return super().find_longest_match(alo, ahi, blo, bhi)
        self.acabou = True
        curto = min(ahi - alo, bhi - blo)
        iguais = next((i for i in range(curto) if a[alo + i] != b[blo + i]), curto)
        if iguais:
            return difflib.Match(alo, blo, iguais)
        iguais = next((i for i in range(curto) if a[ahi - 1 - i] != b[bhi - 1 - i]), curto)
        return difflib.Match(ahi - iguais, bhi - iguais, iguais)

def diferencas(a, b, bocados=None, pares=PARES_DE_UMA_COMPARACAO):
    comparacao = _Comparacao(a, b, [pares])
    trocos = comparacao.get_opcodes()
    if not (comparacao.acabou and bocados):
        return trocos
    bocados_a, bocados_b = (bocados(a), bocados(b))
    onde_a = [0, *itertools.accumulate(map(len, bocados_a))]
    onde_b = [0, *itertools.accumulate(map(len, bocados_b))]
    trocos, conta = ([], [pares])
    for operacao, i1, i2, j1, j2 in diferencas(bocados_a, bocados_b, pares=pares):
        i1, i2, j1, j2 = (onde_a[i1], onde_a[i2], onde_b[j1], onde_b[j2])
        dentro = [(operacao, 0, i2 - i1, 0, j2 - j1)]
        if operacao == 'replace':
            dentro = _Comparacao(a[i1:i2], b[j1:j2], conta).get_opcodes()
        for tipo, x1, x2, y1, y2 in dentro:
            x1, x2, y1, y2 = (i1 + x1, i1 + x2, j1 + y1, j1 + y2)
            if tipo == 'equal' and trocos and (trocos[-1][0] == 'equal'):
                _tipo, x1, _x, y1, _y = trocos.pop()
            trocos.append((tipo, x1, x2, y1, y2))
    return trocos

def diferencas_das_letras(a, b):
    return diferencas(a, b, _PALAVRA_RE.findall)

class LugaresTomados:

    def __init__(self, tamanho):
        self._tomado = bytearray(tamanho)

    def tomar(self, texto, procura):
        achados = []
        inicio = texto.find(procura) if procura else -1
        while inicio >= 0:
            fim = inicio + len(procura)
            ocupado = self._tomado.rfind(1, inicio, fim)
            if ocupado < 0:
                self._tomado[inicio:fim] = b'\x01' * len(procura)
                achados.append((inicio, fim))
            else:
                fim = ocupado + 1
            inicio = texto.find(procura, fim)
        return achados

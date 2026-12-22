# Copyright (c) 2026 Forsnaps AI - Soluções Tecnológicas, Unipessoal Lda.
# Todos os direitos reservados (all rights reserved) — ver privada/licencas.txt.
"""The pypdfium2 of the Recato chat, in the private conversation screen
(30/10/2026): Pyodide does not have it. The chat opens PDFs with it to read
the text of each page (_extract_pdf_text, since 16/12/2026) and to draw the
scanned pages (_pagina_em_jpeg). Here pdfminer counts the pages and reads
their text, and pdf.js draws them (paginas.js), before Python asks for them
(privada_anexos.paginas).
"""
import io


class PdfDocument:
    """An open PDF: its pages are counted at once, so a PDF that does not
    open fails here, as in pypdfium2. Their text is read the first time a
    page asks for it, all pages in one go."""

    def __init__(self, data):
        from pdfminer.pdfpage import PDFPage

        self._data = bytes(data)
        self._pages = sum(1 for _page in PDFPage.get_pages(io.BytesIO(self._data)))
        self._texts = None

    def __len__(self):
        return self._pages

    def __getitem__(self, index):
        if not -self._pages <= index < self._pages:
            raise IndexError(index)
        return _Page(self, index % self._pages)

    def _text(self, index):
        if self._texts is None:
            from pdfminer.high_level import extract_text

            # pdfminer closes every page with «\f».
            self._texts = extract_text(io.BytesIO(self._data)).split('\f')
        return self._texts[index] if index < len(self._texts) else ''

    def close(self):
        pass


class _Page:
    def __init__(self, pdf, index):
        self._pdf, self._index = pdf, index

    def get_textpage(self):
        return _TextPage(self._pdf._text(self._index))

    def close(self):
        pass


class _TextPage:
    def __init__(self, text):
        self._text = text

    def get_text_bounded(self):
        return self._text

    def close(self):
        pass

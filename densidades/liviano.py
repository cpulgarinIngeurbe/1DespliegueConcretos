import docx
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml.ns import qn

def aligerar(path):
    """Quita imágenes, partes innecesarias y estilos sin usar del .docx (se sobrescribe)."""
    d = docx.Document(path)
    parts = [d.part] + [s.header.part for s in d.sections] + [s.footer.part for s in d.sections]
    for part in parts:
        el = part.element
        for tag in ('w:drawing', 'w:pict', 'w:object'):
            for x in el.xpath(f'.//{tag}'): x.getparent().remove(x)
        for rid in [r for r, rel in part.rels.items() if rel.reltype == RT.IMAGE]:
            del part.rels[rid]
    # partes legacy: stylesWithEffects, miniatura, customXml
    for rid in [r for r, rel in d.part.rels.items() if rel.reltype.endswith(('/stylesWithEffects', '/customXml'))]:
        del d.part.rels[rid]
    for rid in [r for r, rel in d.part.package.rels.items() if rel.reltype.endswith('/thumbnail')]:
        del d.part.package.rels[rid]
    # estilos: conservar los usados (y su cadena basedOn/next/link) + los predeterminados
    usados = set()
    for part in parts:
        for tag in ('w:pStyle', 'w:rStyle', 'w:tblStyle'):
            usados |= {x.get(qn('w:val')) for x in part.element.xpath(f'.//{tag}')}
    st = d.styles.element
    por_id = {s.get(qn('w:styleId')): s for s in st.findall(qn('w:style'))}
    cola = list(usados) + [i for i, s in por_id.items() if s.get(qn('w:default')) == '1']
    cons = set()
    while cola:
        i = cola.pop()
        if i in cons or i not in por_id: continue
        cons.add(i)
        for t in ('w:basedOn', 'w:next', 'w:link'):
            e = por_id[i].find(qn(t))
            if e is not None: cola.append(e.get(qn('w:val')))
    for i, s in por_id.items():
        if i not in cons: st.remove(s)
    lat = st.find(qn('w:latentStyles'))
    if lat is not None: st.remove(lat)
    d.save(path)

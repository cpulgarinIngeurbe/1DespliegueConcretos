"""Extrae la tabla de resultados (página 2) de los informes de densidades (PDF) y arma un solo JSON."""
import glob, json, os, re, sys, unicodedata
from datetime import datetime
import pdfplumber

def norm(s):
    s = unicodedata.normalize('NFD', (s or '').lower())
    return re.sub(r'\s+', ' ', ''.join(c for c in s if unicodedata.category(c) != 'Mn')).strip()

def limpio(c): return ' '.join((c or '').split())

def num(s):
    s = (s or '').strip().replace(',', '.')
    try: return int(s) if re.fullmatch(r'-?\d+', s) else float(s)
    except ValueError: return s or None

def clave_col(h):
    h = norm(h).replace(' ', '')
    if not h or 'esquema' in h: return None
    if h.startswith('ensayo'): return 'ensayo'
    if 'tipo' in h and 'material' in h: return 'tipo_material'
    if 'localiz' in h: return 'localizacion'
    if 'metodo' in h: return 'metodo'
    if 'profundidad' in h: return 'profundidad_cm'
    if 'densidad' in h and 'hum' in h: return 'densidad_humeda_kg_m3'
    if 'densidad' in h and 'seca' in h: return 'densidad_seca_kg_m3'
    if 'compactacion' in h: return 'compactacion_pct'
    if 'humedad' in h: return 'humedad_pct'
    return None

CAB = {'cliente': 'cliente', 'obra': 'obra', 'fecha de ejecucion de ensayo': 'fecha_ejecucion',
       'fecha de elaboracion de informe': 'fecha_elaboracion', 'numero de informe': 'numero_informe', 'paginas': 'paginas'}

def valor_tras(fila, i):  # primer valor no vacío a la derecha de la celda i
    for c in fila[i + 1:]:
        if c: return c
    return None

def extraer(path):
    r = {'archivo': os.path.basename(path), 'ensayos': []}
    equipo, conteo, materiales = {}, {}, []
    with pdfplumber.open(path) as pdf:
        r['paginas_pdf'] = len(pdf.pages)
        p1 = pdf.pages[0].extract_text() or ''
        pg = pdf.pages[-1]; txt = pg.extract_text() or ''
        for k, rx in (('dirigido_a', r'DIRIGIDO A:\s*(.+)'), ('ejecutado_por', r'ENSAYO EJECUTADO POR:\s*(.+)'),
                      ('orden_trabajo', r'ORDEN DE TRABAJO N°:\s*(.+)'), ('norma', r'\b(INV E[\s-]*\d+:\d{4})')):
            m = re.search(rx, p1)
            if m: r[k] = m.group(1).strip()
        for t in pg.extract_tables():
            filas = [[limpio(c) for c in row] for row in t]
            seccion = None
            for ri, f in enumerate(filas):
                ne = [c for c in f if c]
                if not ne: continue
                pri = norm(ne[0])
                if pri.startswith('observaciones') and ri + 1 < len(filas):
                    sig = [c for c in filas[ri + 1] if c]
                    if sig: r['observaciones'] = sig[0]
                    continue
                if pri.startswith('ensayo'):                        # tabla de resultados
                    cols = [clave_col(h) for h in f]
                    rd = td = None
                    sig = filas[ri + 1] if ri + 1 < len(filas) else []
                    if 'RD' in sig and 'TD' in sig: rd, td = sig.index('RD'), sig.index('TD'); ini = ri + 2
                    else: ini = ri + 1
                    for g in filas[ini:]:
                        if not g[0] or not g[0].isdigit(): continue
                        e = {}
                        for c, v in zip(cols, g):
                            if c and c != 'metodo' and v: e[c] = v if c in ('tipo_material', 'localizacion') else num(v)
                        if rd is not None:
                            e['metodo'] = 'RD' if g[rd].upper() == 'X' else 'TD' if g[td].upper() == 'X' else None
                        elif 'metodo' in cols and g[cols.index('metodo')]: e['metodo'] = g[cols.index('metodo')]
                        if len(e) > 2 and ('localizacion' in e or 'humedad_pct' in e):   # descarta filas vacías de la plantilla
                            e['ensayo'] = int(g[0]); r['ensayos'].append(e)
                    continue
                for i, c in enumerate(f):                            # tipo de material / densidad máxima
                    if norm(c).startswith('* tipo de material') or norm(c).startswith('*tipo de material'):
                        c1 = next(j for j in range(i + 1, len(f)) if 'densidad maxima' in norm(f[j]))
                        for g in filas[ri + 1:]:
                            if not g[i]: break
                            materiales.append({'tipo': g[i], 'densidad_maxima_laboratorio_kg_m3': num(g[c1])})
                        break
                if any('conteo estandar' in norm(c) for c in ne): seccion = 'conteo'
                for i, c in enumerate(f):                            # pares etiqueta: valor
                    k = norm(c.rstrip(':'))
                    if k in CAB: r[CAB[k]] = valor_tras(f, i)
                    elif k in ('marca', 'modelo', 'n° de serie'): equipo[{'n° de serie': 'serie'}.get(k, k)] = valor_tras(f, i)
                    elif seccion == 'conteo' and k in ('humedad', 'densidad'): conteo[k] = num(valor_tras(f, i))
    m = re.search(r'Dig[ií]t[oó]:\s*(.+)', txt)
    if m: r['digito'] = m.group(1).strip()
    m = re.search(r'C[oó]digo:\s*(\S+)\s*/\s*Versi[oó]n:\s*(\S+)\s*/\s*Actualizaci[oó]n:\s*(\S+)', txt)
    if m: r['formato'] = {'codigo': m.group(1), 'version': m.group(2), 'actualizacion': m.group(3)}
    if equipo: r['equipo'] = equipo
    if conteo: r['conteo_estandar'] = conteo
    if materiales: r['materiales'] = materiales
    return r

def a_json(rutas, salida, proyecto='TREZE'):
    informes, fallos = [], []
    for f in rutas:
        try: informes.append(extraer(f))
        except Exception as e: fallos.append({'archivo': os.path.basename(f), 'error': str(e)[:80]})
    informes.sort(key=lambda x: x.get('fecha_elaboracion', ''), reverse=True)
    out = {'proyecto': proyecto, 'generado': datetime.now().strftime('%Y-%m-%d %H:%M'), 'total_informes': len(informes),
           'total_ensayos': sum(len(i['ensayos']) for i in informes), 'informes': informes}
    if fallos: out['no_leidos'] = fallos
    with open(salida, 'w', encoding='utf-8') as fh: json.dump(out, fh, ensure_ascii=False, indent=2)
    return out

if __name__ == '__main__':
    o = a_json(sorted(glob.glob(os.path.join(sys.argv[1], '*.pdf'))), sys.argv[2])
    print(o['total_informes'], 'informes;', o['total_ensayos'], 'ensayos; no leídos:', o.get('no_leidos', []))

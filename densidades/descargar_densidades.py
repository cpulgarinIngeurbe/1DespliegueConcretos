"""Descarga los informes de densidades de rellenos (Concrelab > Geotecnia), los convierte a Word liviano
y actualiza densidades/densidades.json. Solo se ejecuta de forma manual (descarga-densidades.yml)."""
import asyncio, json, os, re, sys, tempfile
from datetime import datetime
from pathlib import Path
from playwright.async_api import async_playwright
from pdf2docx import Converter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from liviano import aligerar
from extraer_densidades import extraer

PROYECTOS = ['TREZE', 'ALBURA', 'FLORA']
RAIZ = Path('densidades')
JSON_SALIDA = RAIZ / 'densidades.json'


def cargar_previos():
    if JSON_SALIDA.exists():
        return {(i['proyecto'], i['archivo']): i for i in json.loads(JSON_SALIDA.read_text(encoding='utf-8')).get('informes', [])}
    return {}


async def esperar_resultados(page):
    n, previo = 0, -1
    for _ in range(45):
        try:
            txt = await page.get_by_text('Resultados').first.inner_text(timeout=2000)
            n = int(''.join(c for c in txt if c.isdigit()) or 0)
        except Exception:
            n = 0
        if n > 0 and n == previo:
            break
        previo = n
        await page.wait_for_timeout(2000)
    await page.wait_for_timeout(3000)
    return n


async def descargar_proyecto(browser, proyecto, previos):
    email, clave = os.getenv(f'CONCRELAB_{proyecto}_USER'), os.getenv(f'CONCRELAB_{proyecto}_PASS')
    if not email or not clave:
        print(f'[!] Credenciales faltantes para {proyecto}'); return 0, 0
    carpeta = RAIZ / proyecto
    carpeta.mkdir(parents=True, exist_ok=True)
    page = await (await browser.new_context(accept_downloads=True, viewport={'width': 1300, 'height': 800})).new_page()
    nuevos = total = 0
    try:
        await page.goto('https://clientes.concrelab.com.co/login', timeout=60000)
        await page.locator('input').nth(0).fill(email)
        await page.locator('input').nth(1).fill(clave)
        await page.locator('button').click()
        await page.get_by_text('Geotecnia').first.wait_for(timeout=60000)
        print(f'[+] Login OK - {proyecto}')
        await page.get_by_text('Geotecnia').first.click()
        await page.wait_for_timeout(3000)
        await page.locator('div[class*="indicatorContainer"]').first.click()
        await page.wait_for_timeout(1000)
        await page.locator('div[class*="-option"]').last.click()
        try:
            await page.wait_for_load_state('networkidle', timeout=20000)
        except Exception:
            pass
        n_res = await esperar_resultados(page)
        celdas = page.get_by_text('Publicado', exact=True)
        filas = await celdas.count()
        print(f'[*] {proyecto}: {n_res} resultados en pantalla, {filas} publicados')
        cajas = [await celdas.nth(i).bounding_box() for i in range(filas)]
        for k, c in enumerate(cajas, 1):
            try:
                async with page.expect_download(timeout=30000) as d:
                    await page.mouse.click(c['x'] - 26, c['y'] + c['height'] / 2)
                dl = await d.value
                base = re.sub(r'[\\/:*?"<>|]', '_', os.path.splitext(dl.suggested_filename)[0])
                docx_ruta = carpeta / (base + '.docx')
                total += 1
                if docx_ruta.exists() and (proyecto, docx_ruta.name) in previos:
                    continue  # ya convertido y registrado
                with tempfile.TemporaryDirectory() as tmp:
                    pdf = os.path.join(tmp, 'x.pdf')
                    await dl.save_as(pdf)
                    info = extraer(pdf)
                    cv = Converter(pdf); cv.convert(str(docx_ruta)); cv.close()
                aligerar(str(docx_ruta))
                info['archivo'], info['proyecto'] = docx_ruta.name, proyecto
                previos[(proyecto, docx_ruta.name)] = info
                nuevos += 1
                print(f'[+] [{k}/{filas}] convertido ({docx_ruta.stat().st_size / 1024:.1f} KB)')
            except Exception as e:
                print(f'[!] [{k}/{filas}] falló: {str(e)[:80]}')
            await page.wait_for_timeout(1500)
    finally:
        await page.context.close()
    return nuevos, total


async def main():
    previos = cargar_previos()
    RAIZ.mkdir(exist_ok=True)
    nuevos = total = 0
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for proy in PROYECTOS:
            try:
                n, t = await descargar_proyecto(browser, proy, previos)
                nuevos += n; total += t
            except Exception as e:
                print(f'[!] Error en {proy}: {str(e)[:100]}')
        await browser.close()
    informes = sorted(previos.values(), key=lambda x: (x.get('fecha_elaboracion', ''), x.get('numero_informe', '')), reverse=True)
    salida = {'generado': datetime.now().strftime('%Y-%m-%d %H:%M'), 'total_informes': len(informes),
              'total_ensayos': sum(len(i['ensayos']) for i in informes), 'informes': informes}
    JSON_SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'[+] Descargados {total}, nuevos {nuevos}; JSON con {len(informes)} informes y {salida["total_ensayos"]} ensayos')
    if total == 0:
        sys.exit('No se descargó ningún informe')

asyncio.run(main())

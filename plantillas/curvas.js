// ===== Curvas teóricas: ventana emergente con las tablas cargadas (Estandar/CurvasTeoricas.csv) =====
(function () {
    'use strict';
    var K_PY = 'Proyecto', K_FC = 'Resistencia final esperada (MPa)', K_ED = 'Edad (días)', K_TE = 'Resistencia teórica (MPa)', K_PR = 'Producto';
    var datos = Array.isArray(window.CURVAS_TEORICAS) ? window.CURVAS_TEORICAS : [];

    // Grupos por resistencia final (+ producto)
    var grupos = {}, claves = [];
    datos.forEach(function (r) {
        var k = (r[K_PY] || '') + '|' + r[K_FC] + '|' + (r[K_PR] || '');
        if (!grupos[k]) { grupos[k] = { proyecto: r[K_PY] || '', fc: Number(r[K_FC]), producto: r[K_PR] || '', filas: [] }; claves.push(k); }
        grupos[k].filas.push(r);
    });
    claves.sort(function (a, b) { return grupos[a].proyecto.localeCompare(grupos[b].proyecto) || grupos[a].fc - grupos[b].fc || grupos[a].producto.localeCompare(grupos[b].producto); });
    var proyectos = Array.from(new Set(claves.map(function (k) { return grupos[k].proyecto; })));
    var selProy = [];
    var resistencias = Array.from(new Set(claves.map(function (k) { return grupos[k].fc; })));
    var seleccion = [];

    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function num(v, d) { return Number(v).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }); }

    var overlay = document.createElement('div');
    overlay.className = 'ct-overlay';
    overlay.innerHTML =
        '<div class="ct-modal" role="dialog" aria-modal="true" aria-label="Curvas teóricas">' +
        '<div class="ct-head"><div><h2>Curvas teóricas</h2><span id="ctResumen"></span></div><button class="ct-close" aria-label="Cerrar">&times;</button></div>' +
        '<div class="ct-filtros"><span>Proyecto</span><div id="ctChipsP"></div></div>' +
        '<div class="ct-filtros"><span>Resistencia final esperada</span><div id="ctChips"></div></div>' +
        '<div class="ct-cuerpo" id="ctCuerpo"></div></div>';
    document.body.appendChild(overlay);
    var chipsP = overlay.querySelector('#ctChipsP'), chips = overlay.querySelector('#ctChips'), cuerpo = overlay.querySelector('#ctCuerpo'), resumen = overlay.querySelector('#ctResumen');

    function pintar() {
        chipsP.innerHTML = '<button class="ct-chip' + (selProy.length ? '' : ' on') + '" data-p="">Todos</button>' +
            proyectos.map(function (p) { return '<button class="ct-chip' + (selProy.indexOf(p) >= 0 ? ' on' : '') + '" data-p="' + esc(p) + '">' + esc(p || '—') + '</button>'; }).join('');
        chips.innerHTML = '<button class="ct-chip' + (seleccion.length ? '' : ' on') + '" data-fc="">Todas</button>' +
            resistencias.map(function (fc) {
                return '<button class="ct-chip' + (seleccion.indexOf(fc) >= 0 ? ' on' : '') + '" data-fc="' + fc + '">' + num(fc, fc % 1 ? 1 : 0) + ' MPa</button>';
            }).join('');
        var visibles = claves.filter(function (k) { return (!seleccion.length || seleccion.indexOf(grupos[k].fc) >= 0) && (!selProy.length || selProy.indexOf(grupos[k].proyecto) >= 0); });
        resumen.textContent = visibles.length + ' de ' + claves.length + ' curva(s) · ' + datos.length + ' puntos';
        if (!claves.length) {
            cuerpo.innerHTML = '<p class="ct-vacio">Aún no hay curvas cargadas. Cárgalas con la herramienta local «curvas teóricas» y publica el archivo <b>Estandar/CurvasTeoricas.csv</b>.</p>';
            return;
        }
        cuerpo.innerHTML = visibles.map(function (k) {
            var g = grupos[k];
            return '<section class="ct-grupo"><h3>' + esc(g.proyecto || '—') + ' · ' + num(g.fc, g.fc % 1 ? 1 : 0) + ' MPa' + (g.producto ? ' <small>' + esc(g.producto) + '</small>' : '') + '</h3>' +
                '<table class="ct-tabla"><thead><tr><th>Proyecto</th><th>Resistencia final esperada (MPa)</th><th>Edad (días)</th><th>Resistencia teórica (MPa)</th></tr></thead><tbody>' +
                g.filas.map(function (r) {
                    return '<tr><td>' + esc(r[K_PY] || '—') + '</td><td>' + num(r[K_FC], 1) + '</td><td>' + num(r[K_ED], 0) + '</td><td>' + num(r[K_TE], 2) + '</td></tr>';
                }).join('') + '</tbody></table></section>';
        }).join('') || '<p class="ct-vacio">Ninguna curva coincide con el filtro.</p>';
    }

    chipsP.addEventListener('click', function (e) {
        var b = e.target.closest('.ct-chip');
        if (!b) return;
        var v = b.getAttribute('data-p');
        if (v === '') selProy = [];
        else { var i = selProy.indexOf(v); if (i >= 0) selProy.splice(i, 1); else selProy.push(v); }
        pintar();
    });
    chips.addEventListener('click', function (e) {
        var b = e.target.closest('.ct-chip');
        if (!b) return;
        var v = b.getAttribute('data-fc');
        if (v === '') seleccion = [];
        else { var n = Number(v), i = seleccion.indexOf(n); if (i >= 0) seleccion.splice(i, 1); else seleccion.push(n); }
        pintar();
    });
    function abrir() { pintar(); overlay.classList.add('open'); }
    function cerrar() { overlay.classList.remove('open'); }
    overlay.addEventListener('click', function (e) { if (e.target === overlay || e.target.closest('.ct-close')) cerrar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });

    // Botón junto a "Descargar Excel" en cada pestaña
    document.querySelectorAll('.excel-btn').forEach(function (x) {
        if (x.nextElementSibling && x.nextElementSibling.classList.contains('ct-btn')) return;
        var b = document.createElement('button');
        b.className = 'filter-btn ct-btn';
        b.textContent = 'Curvas teóricas';
        b.title = 'Ver las curvas teóricas cargadas en el sistema';
        b.addEventListener('click', abrir);
        x.after(b);
    });
})();

// ===== Curvas teóricas: ventana emergente con las tablas cargadas (Estandar/CurvasTeoricas.csv) =====
(function () {
    'use strict';
    var K_PY = 'Proyecto', K_FC = 'Resistencia final esperada (MPa)', K_ED = 'Edad (días)', K_TE = 'Resistencia teórica (MPa)', K_PR = 'Producto', K_AC = 'Acelerado (días)', K_CO = 'Código';
    var datos = Array.isArray(window.CURVAS_TEORICAS) ? window.CURVAS_TEORICAS : [];

    // Grupos por resistencia final (+ producto)
    var grupos = {}, claves = [];
    datos.forEach(function (r) {
        var k = (r[K_PY] || '') + '|' + r[K_FC] + '|' + (r[K_PR] || '') + '|' + (r[K_AC] || '') + '|' + (r[K_CO] || '');
        if (!grupos[k]) { grupos[k] = { proyecto: r[K_PY] || '', fc: Number(r[K_FC]), producto: r[K_PR] || '', acel: Number(r[K_AC]) || 0, codigo: String(r[K_CO] || ''), filas: [] }; claves.push(k); }
        grupos[k].filas.push(r);
    });
    claves.sort(function (a, b) { return grupos[a].proyecto.localeCompare(grupos[b].proyecto) || grupos[a].fc - grupos[b].fc || grupos[a].producto.localeCompare(grupos[b].producto) || grupos[a].acel - grupos[b].acel || grupos[a].codigo.localeCompare(grupos[b].codigo); });
    var proyectos = Array.from(new Set(claves.map(function (k) { return grupos[k].proyecto; })));
    var selProy = [];
    var resistencias = Array.from(new Set(claves.map(function (k) { return grupos[k].fc; })));
    var seleccion = [];
    var vista = 'tabla';

    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function num(v, d) { return Number(v).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }); }

    var overlay = document.createElement('div');
    overlay.className = 'ct-overlay';
    overlay.innerHTML =
        '<div class="ct-modal" role="dialog" aria-modal="true" aria-label="Curvas teóricas">' +
        '<div class="ct-head"><div><h2>Curvas teóricas</h2><span id="ctResumen"></span></div><button class="ct-close" aria-label="Cerrar">&times;</button></div>' +
        '<div class="ct-filtros"><span>Proyecto</span><div id="ctChipsP"></div></div>' +
        '<div class="ct-filtros"><span>Resistencia final esperada</span><div id="ctChips"></div></div>' +
        '<div class="ct-filtros"><span>Vista</span><div id="ctVista"></div></div>' +
        '<div class="ct-cuerpo" id="ctCuerpo"></div></div>';
    document.body.appendChild(overlay);
    var vistaEl = overlay.querySelector('#ctVista'), chipsP = overlay.querySelector('#ctChipsP'), chips = overlay.querySelector('#ctChips'), cuerpo = overlay.querySelector('#ctCuerpo'), resumen = overlay.querySelector('#ctResumen');

    function grafica(g, marca, res) {
        var pts = g.filas.map(function (r) { return [Number(r[K_ED]), Number(r[K_TE])]; }).filter(function (p) { return isFinite(p[0]) && isFinite(p[1]); }).sort(function (a, b) { return a[0] - b[0]; });
        if (!pts.length) return '';
        var W = 560, H = 250, L = 40, Rr = 16, T = 36, B = 32, xm = Math.max.apply(null, pts.map(function (p) { return p[0]; })) || 1;
        var ym = Math.max(g.fc, res ? res.val : 0, Math.max.apply(null, pts.map(function (p) { return p[1]; }))) * 1.08;
        var paso = ym > 40 ? 10 : ym > 16 ? 5 : 2;
        ym = Math.ceil(ym / paso) * paso;
        function X(v) { return L + v / xm * (W - L - Rr); }
        function Y(v) { return H - B - v / ym * (H - B - T); }
        var o = '<svg class="ct-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Curva teórica ' + esc(g.proyecto) + ' ' + g.fc + ' MPa">';
        var l1 = [g.proyecto || '—', 'Código: ' + (g.codigo || '—'), 'Producto: ' + (g.producto || '—')], l2 = 'f’c ' + num(g.fc, g.fc % 1 ? 1 : 0) + ' MPa' + (g.acel ? ' · Acelerado ' + g.acel + ' d' : '');
        o += '<text x="' + L + '" y="11" class="ct-tit">' + esc(l1.join('  ·  ')) + '</text><text x="' + L + '" y="24" class="ct-eje">' + esc(l2) + '</text>';
        for (var y = 0; y <= ym + 1e-9; y += paso) o += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(y) + '" y2="' + Y(y) + '" class="ct-grid"/><text x="' + (L - 6) + '" y="' + (Y(y) + 3) + '" class="ct-eje" text-anchor="end">' + y + '</text>';
        var pasoX = xm > 40 ? 7 : xm > 20 ? 4 : xm > 10 ? 2 : 1;
        for (var x = 0; x <= xm + 1e-9; x += pasoX) o += '<text x="' + X(x) + '" y="' + (H - B + 13) + '" class="ct-eje" text-anchor="middle">' + x + '</text>';
        o += '<text x="' + ((L + W - Rr) / 2) + '" y="' + (H - 4) + '" class="ct-eje" text-anchor="middle">Edad (días)</text>' +
            '<text transform="translate(10,' + ((T + H - B) / 2) + ') rotate(-90)" class="ct-eje" text-anchor="middle">MPa</text>' +
            '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(g.fc) + '" y2="' + Y(g.fc) + '" class="ct-meta"/><text x="' + (L + 6) + '" y="' + (Y(g.fc) - 4) + '" class="ct-eje ct-metat" text-anchor="start">f&#39;c ' + num(g.fc, g.fc % 1 ? 1 : 0) + ' MPa</text>';
        var linea = pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ');
        o += '<polygon points="' + X(pts[0][0]).toFixed(1) + ',' + Y(0) + ' ' + linea + ' ' + X(pts[pts.length - 1][0]).toFixed(1) + ',' + Y(0) + '" class="ct-area"/><polyline points="' + linea + '" class="ct-linea"/>';
        var clave = [3, 7, 14, 28, 56];
        pts.forEach(function (p) {
            var k = clave.indexOf(p[0]) >= 0;
            o += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="' + (k ? 3.6 : 2.2) + '" class="ct-pt' + (k ? ' k' : '') + '"><title>' + num(p[0], 0) + ' días: ' + num(p[1], 2) + ' MPa</title></circle>';
            if (k && !(marca && marca.edad === p[0])) o += '<text x="' + X(p[0]).toFixed(1) + '" y="' + (Y(p[1]) - 7).toFixed(1) + '" class="ct-val" text-anchor="middle">' + num(p[1], 1) + '</text>';
        });
        if (marca) {
            var mx = X(marca.edad).toFixed(1), my = Y(marca.val).toFixed(1), tx = Math.min(Math.max(Number(mx), L + 52), W - Rr - 52);
            o += '<line x1="' + mx + '" x2="' + mx + '" y1="' + my + '" y2="' + Y(0) + '" class="ct-guia"/><line x1="' + L + '" x2="' + mx + '" y1="' + my + '" y2="' + my + '" class="ct-guia"/>' +
                '<circle cx="' + mx + '" cy="' + my + '" r="7" class="ct-marca"><title>' + num(marca.edad, 0) + ' días: ' + num(marca.val, 2) + ' MPa</title></circle>' +
                '<rect x="' + (tx - 50) + '" y="' + (Number(my) - 30) + '" width="100" height="18" rx="9" class="ct-burbuja"/><text x="' + tx + '" y="' + (Number(my) - 17) + '" class="ct-burbujat" text-anchor="middle">' + num(marca.val, 2) + ' MPa · ' + num(marca.edad, 0) + ' d</text>';
        }
        if (res) {
            var rx = X(res.edad).toFixed(1), ry = Y(res.val).toFixed(1), debajo = marca && res.val < marca.val, rtx = Math.min(Math.max(Number(rx), L + 62), W - Rr - 62),
                ok = !marca || res.val >= marca.val, col = ok ? '#2E7D32' : '#C62828', by = debajo ? Number(ry) + 12 : Number(ry) - 32;
            o += '<polygon points="' + rx + ',' + (Number(ry) - 8) + ' ' + (Number(rx) + 8) + ',' + ry + ' ' + rx + ',' + (Number(ry) + 8) + ' ' + (Number(rx) - 8) + ',' + ry + '" class="ct-res" style="fill:' + col + '"><title>Resultado: ' + num(res.val, 2) + ' MPa a ' + num(res.edad, 0) + ' días</title></polygon>' +
                '<rect x="' + (rtx - 60) + '" y="' + by + '" width="120" height="18" rx="9" style="fill:' + col + '"/><text x="' + rtx + '" y="' + (by + 13) + '" class="ct-burbujat" text-anchor="middle">Resultado ' + num(res.val, 2) + ' MPa</text>';
        }
        return o + '</svg>';
    }

    function tablaHtml(g, edadMarca, resultado, nominal) {
        var conRes = resultado != null && isFinite(resultado);
        return '<table class="ct-tabla"><thead><tr><th>Proyecto</th><th>Código</th><th>Producto</th><th>Resistencia final esperada (MPa)</th><th>Edad (días)</th><th>Resistencia teórica (MPa)</th>' + (conRes ? "<th>f'c (MPa)</th><th>Resultado (MPa)</th>" : '') + '</tr></thead><tbody>' +
            g.filas.map(function (r) {
                return '<tr' + (edadMarca != null && Math.round(Number(r[K_ED])) === edadMarca ? ' class="ct-hl"' : '') + '><td>' + esc(r[K_PY] || '—') + '</td><td>' + esc(r[K_CO] || '—') + '</td><td>' + esc(r[K_PR] || '—') + '</td><td>' + num(r[K_FC], 1) + '</td><td>' + num(r[K_ED], 0) + '</td><td>' + num(r[K_TE], 2) + '</td>' + (conRes ? (edadMarca != null && Math.round(Number(r[K_ED])) === edadMarca ? '<td>' + num(nominal, 1) + '</td><td>' + num(resultado, 2) + '</td>' : '<td></td><td></td>') : '') + '</tr>';
            }).join('') + '</tbody></table>';
    }

    function titulo(g) {
        return esc(g.proyecto || '—') + ' · ' + num(g.fc, g.fc % 1 ? 1 : 0) + ' MPa' + (g.codigo ? ' <small>Código ' + esc(g.codigo) + '</small>' : '') + (g.acel ? ' <small>Acelerado ' + g.acel + ' d</small>' : '') + (g.producto ? ' <small>' + esc(g.producto) + '</small>' : '');
    }

    // ===== Ventana del registro: curva que origina su Resistencia Teórica =====
    // Misma regla que la unificación: proyecto + f'c más cercano (≤0,6 MPa) + edad; con varias curvas, la de menor valor a esa edad.
    function curvaDeRegistro(proy, nom, edad) {
        if (!isFinite(nom) || !isFinite(edad)) return null;
        var cand = claves.map(function (k) { return grupos[k]; }).filter(function (g) { return g.proyecto === proy && Math.abs(g.fc - nom) <= 0.6; });
        if (!cand.length) return null;
        var fc = cand.reduce(function (m, g) { return Math.abs(g.fc - nom) < Math.abs(m - nom) ? g.fc : m; }, cand[0].fc);
        var mejor = null;
        cand.filter(function (g) { return g.fc === fc; }).forEach(function (g) {
            g.filas.forEach(function (r) {
                if (Math.round(Number(r[K_ED])) === edad && (!mejor || Number(r[K_TE]) < mejor.val)) mejor = { g: g, val: Number(r[K_TE]) };
            });
        });
        if (mejor) mejor.n = cand.filter(function (g) { return g.fc === fc; }).length;
        return mejor;
    }
    var ovReg = document.createElement('div');
    ovReg.className = 'ct-overlay';
    ovReg.innerHTML = '<div class="ct-modal" role="dialog" aria-modal="true" aria-label="Curva de la resistencia teórica"><div class="ct-head"><div><h2>Resistencia teórica del registro</h2><span id="ctRegResumen"></span></div><button class="ct-close" aria-label="Cerrar">&times;</button></div><div class="ct-cuerpo" id="ctRegCuerpo"></div></div>';
    document.body.appendChild(ovReg);
    ovReg.addEventListener('click', function (e) { if (e.target === ovReg || e.target.closest('.ct-close')) ovReg.classList.remove('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') ovReg.classList.remove('open'); });
    function abrirRegistro(proy, nom, edad, resultado) {
        var m = curvaDeRegistro(proy, nom, edad);
        if (!m) return;
        ovReg.querySelector('#ctRegResumen').textContent = proy + " · f'c " + num(nom, 1) + ' MPa · ' + num(edad, 0) + ' días' + (isFinite(resultado) ? ' · resultado ' + num(resultado, 2) + ' MPa' : '') + (m.n > 1 ? ' · ' + m.n + ' curvas para este f\u2019c: se usa la de menor valor' : '');
        ovReg.querySelector('#ctRegCuerpo').innerHTML = '<section class="ct-grupo"><h3>' + titulo(m.g) + '</h3>' + grafica(m.g, { edad: edad, val: m.val }, isFinite(resultado) ? { edad: edad, val: resultado } : null) + '<div class="ct-scroll">' + tablaHtml(m.g, edad, resultado, nom) + '</div></section>';
        ovReg.classList.add('open');
        var hl = ovReg.querySelector('.ct-hl');
        var box = ovReg.querySelector('.ct-scroll');
        if (hl && box) box.scrollTop = Math.max(0, hl.offsetTop - box.clientHeight / 2 + hl.offsetHeight / 2);
    }
    function mensajeSinCurva(proy, nom, edad) {
        ovReg.querySelector('#ctRegResumen').textContent = proy + " · f'c " + num(nom, 1) + ' MPa · ' + num(edad, 0) + ' días';
        ovReg.querySelector('#ctRegCuerpo').innerHTML = '<p class="ct-vacio">Este registro no tiene Resistencia Teórica: no hay una curva de ' + esc(proy || 'este proyecto') + " con f'c cercano a " + num(nom, 1) + ' MPa para ' + num(edad, 0) + ' días.</p>';
        ovReg.classList.add('open');
    }
    // evento: 'click' (Consolidado, Alertas) o 'dblclick' (Incumplimientos, donde el clic ya despliega el detalle)
    function cableTabla(id, evento, buscarResultado) {
        var t = document.getElementById(id);
        if (!t || !datos.length) return;
        t.addEventListener(evento, function (e) {
            var tr = e.target.closest('tbody tr');
            if (!tr || tr.classList.contains('row-expandida')) return;
            if (evento === 'click' && window.getSelection && String(window.getSelection()).length) return;
            var hs = Array.prototype.map.call(t.querySelectorAll('thead th'), function (h) { return h.textContent.trim().toLowerCase(); });
            function celda(n) { var i = hs.indexOf(n); return i >= 0 && tr.children[i] ? tr.children[i].textContent.trim() : ''; }
            function n(v) { return parseFloat(String(v).replace(',', '.')); }
            var proy = celda('proyecto'), nom = n(celda("f'c (mpa)")), edad = Math.round(n(celda('edad (días)')));
            var res = n(celda('resultado (mpa)') || celda('resistencia (mpa)'));
            if (!isFinite(res) && buscarResultado) res = buscarResultado(proy, celda('muestra n°'), edad);
            if (evento === 'dblclick' && window.getSelection) window.getSelection().removeAllRanges();
            if (!celda('resistencia teórica (mpa)')) { if (evento === 'dblclick') mensajeSinCurva(proy, nom, edad); return; }
            abrirRegistro(proy, nom, edad, res);
        });
    }
    // En Incumplimientos las columnas de resultado están ocultas: se busca el registro en los datos de la pestaña
    function resultadoDeIncumplimiento(proy, muestra, edad) {
        try {
            var f = datosIncumplimientos.filter(function (r) {
                return String(r['Proyecto']).trim() === proy && String(r['Cilindro N°']).trim() === muestra && Math.round(Number(r['Edad (días)'])) === edad;
            })[0];
            return f ? parseFloat(f['Resistencia (MPa)']) : NaN;
        } catch (err) { return NaN; }
    }
    cableTabla('dataTableConsolidado', 'click');
    cableTabla('dataTableAlertas', 'click');
    cableTabla('dataTableIncumplimientos', 'dblclick', resultadoDeIncumplimiento);

    function pintar() {
        vistaEl.innerHTML = [['grafica', 'Gráfica'], ['tabla', 'Tabla'], ['ambas', 'Ambas']].map(function (v) { return '<button class="ct-chip' + (vista === v[0] ? ' on' : '') + '" data-v="' + v[0] + '">' + v[1] + '</button>'; }).join('');
        chipsP.innerHTML = '<button class="ct-chip' + (selProy.length ? '' : ' on') + '" data-p="">Todos</button>' +
            proyectos.map(function (p) { return '<button class="ct-chip' + (selProy.indexOf(p) >= 0 ? ' on' : '') + '" data-p="' + esc(p) + '">' + esc(p || '—') + '</button>'; }).join('');
        chips.innerHTML = '<button class="ct-chip' + (seleccion.length ? '' : ' on') + '" data-fc="">Todas</button>' +
            resistencias.map(function (fc) {
                return '<button class="ct-chip' + (seleccion.indexOf(fc) >= 0 ? ' on' : '') + '" data-fc="' + fc + '">' + num(fc, fc % 1 ? 1 : 0) + ' MPa</button>';
            }).join('');
        var visibles = claves.filter(function (k) { return (!seleccion.length || seleccion.indexOf(grupos[k].fc) >= 0) && (!selProy.length || selProy.indexOf(grupos[k].proyecto) >= 0); });
        resumen.textContent = visibles.length + ' de ' + claves.length + ' curva(s) · ' + datos.length + ' puntos';
        if (!claves.length) {
            cuerpo.innerHTML = '<p class="ct-vacio">Aún no hay curvas teóricas disponibles.</p>';
            return;
        }
        cuerpo.innerHTML = visibles.map(function (k) {
            var g = grupos[k];
            return '<section class="ct-grupo"><h3>' + titulo(g) + '</h3>' + (vista !== 'tabla' ? grafica(g) : '') + (vista === 'grafica' ? '' : tablaHtml(g)) + '</section>';
        }).join('') || '<p class="ct-vacio">Ninguna curva coincide con el filtro.</p>';
    }

    vistaEl.addEventListener('click', function (e) {
        var b = e.target.closest('.ct-chip');
        if (!b) return;
        vista = b.getAttribute('data-v');
        pintar();
    });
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

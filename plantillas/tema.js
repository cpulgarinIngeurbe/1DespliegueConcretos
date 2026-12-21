// ===== Tema visual: encabezado con titular animado e indicadores =====
(function () {
    'use strict';

    // Rojo más intenso en rotura a 28 y 56 días (la celda ya viene marcada como incumplimiento)
    window.marcarFuerte = function (td, row) {
        var e = Number(row && row['Edad (días)']);
        if (e === 28 || e === 56) td.classList.add('red-fuerte');
    };
    var header = document.querySelector('.app-header');
    var title = header && header.querySelector('.app-header-title');
    if (!title || header.querySelector('.ig-kpis')) return;

    // Titular letra por letra (el texto completo queda en aria-label)
    var texto = title.textContent.trim(), n = 0;
    title.setAttribute('aria-label', texto);
    var palabras = texto.split(/\s+/);
    title.textContent = '';
    palabras.forEach(function (p, i) {
        var w = document.createElement('span');
        w.className = 'ig-word' + (/laboratorio/i.test(p) ? ' ig-accent' : '');
        w.setAttribute('aria-hidden', 'true');
        Array.from(p).forEach(function (c) {
            var s = document.createElement('span');
            s.className = 'ig-ch';
            s.textContent = c;
            s.style.animationDelay = (0.08 + n++ * 0.025) + 's';
            w.appendChild(s);
        });
        title.appendChild(w);
        if (i < palabras.length - 1) title.appendChild(document.createTextNode(' '));
    });

    // Barra superior: logo + fecha de los datos
    var top = document.createElement('div');
    top.className = 'ig-top';
    var logo = header.querySelector('.app-header-logo');
    if (logo) top.appendChild(logo);
    header.insertBefore(top, title);

    if (typeof datosConsolidado === 'undefined') return;
    var primera = datosConsolidado[0] && datosConsolidado[0]['Fecha Descarga'];
    if (primera && typeof formatearFecha === 'function') {
        var f = document.createElement('span');
        f.className = 'ig-date';
        f.textContent = 'Datos al ' + formatearFecha(primera);
        // Hora de la última sincronización (BUILD_ID = AAAAMMDDHHMMSS en UTC), en horario de Colombia
        var b = typeof BUILD_ID === 'string' && /^\d{14}$/.test(BUILD_ID) ? BUILD_ID : '';
        if (b) {
            try {
                var d = new Date(Date.UTC(+b.slice(0, 4), +b.slice(4, 6) - 1, +b.slice(6, 8), +b.slice(8, 10), +b.slice(10, 12), +b.slice(12, 14)));
                var hora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }).format(d).replace(/ | /g, ' ');
                f.textContent += ' · Sincronizado ' + hora;
            } catch (e) { }
        }
        top.appendChild(f);
    }

    // Indicadores: reflejan lo que se está filtrando
    var box = document.createElement('div');
    box.className = 'ig-kpis';
    var cifras = ['Ensayos', 'Proyectos', 'Registros en alerta'].map(function (nombre) {
        var d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
        d.className = 'ig-kpi';
        b.textContent = '0';
        s.textContent = nombre;
        d.appendChild(b);
        d.appendChild(s);
        box.appendChild(d);
        return b;
    });
    var tablasOriginal = window.actualizarTablas;
    window.actualizarTablas = function () {
        tablasOriginal.apply(this, arguments);
        var proyectos = new Set(datosActualesConsolidado.map(function (r) { return r['Proyecto']; }));
        [datosActualesConsolidado.length, proyectos.size, datosActualesIncumplimientos.length].forEach(function (v, i) {
            cifras[i].textContent = v.toLocaleString('es-CO');
        });
    };
    header.appendChild(box);
})();

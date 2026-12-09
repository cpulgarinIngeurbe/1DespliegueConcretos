// ===== Carga de datos por proyecto: index.html trae solo las filas de muestra; cada proyecto se descarga al elegirlo =====
(function () {
    'use strict';
    var cargados = {}, enCurso = {};
    var muestras = [datosConsolidado[0], datosAlertas[0]];   // filas de muestra (solo sirven para conservar los encabezados)
    var aviso = document.createElement('div');
    aviso.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#4B4F1D;color:#fff;padding:7px 16px;border-radius:999px;font:600 12px Inter,Segoe UI,Arial,sans-serif;z-index:10000;display:none;box-shadow:0 4px 14px rgba(0,0,0,.25)';
    document.body.appendChild(aviso);

    function agregar(destino, filas) { for (var i = 0; i < filas.length; i++) destino.push(filas[i]); }
    function cargar(nombre) {
        if (cargados[nombre]) return Promise.resolve();
        if (enCurso[nombre]) return enCurso[nombre];
        var archivo = (window.PROYECTOS_DATOS || {})[nombre];
        if (!archivo) { cargados[nombre] = true; return Promise.resolve(); }
        enCurso[nombre] = fetch('DatosDashboard/' + archivo + '?v=' + (window.BUILD_ID || ''))
            .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (d) {
                muestras.forEach(function (m) {
                    [datosConsolidado, datosAlertas].forEach(function (arr) { var i = arr.indexOf(m); if (i >= 0) arr.splice(i, 1); });
                });
                agregar(datosConsolidado, d.c || []);
                agregar(datosAlertas, d.a || []);
                cargados[nombre] = true;
            })
            .finally(function () { delete enCurso[nombre]; });
        return enCurso[nombre];
    }

    var original = window.actualizarTodosFiltros;
    window.actualizarTodosFiltros = function () {
        var faltan = proyectosSeleccionados.filter(function (p) { return !cargados[p]; });
        if (!faltan.length) return original.apply(this, arguments);
        aviso.textContent = 'Cargando datos de ' + faltan.join(', ') + '…';
        aviso.style.display = 'block';
        actualizarUIInmediata();   // etiquetas y casillas se ven de inmediato
        var ctx = this, args = arguments;
        Promise.all(faltan.map(cargar)).then(function () {
            aviso.style.display = 'none';
            original.apply(ctx, args);
        }).catch(function () {
            aviso.textContent = 'No se pudieron cargar los datos. Vuelve a intentarlo.';
            setTimeout(function () { aviso.style.display = 'none'; }, 4000);
        });
    };
})();

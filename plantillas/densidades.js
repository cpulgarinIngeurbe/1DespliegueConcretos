(function () {
    var filas = window.DENSIDADES || [];
    var cols = [
        ['Proyecto', 'proyecto'], ['Informe', 'informe'], ['F. ejecución', 'fecha_ejecucion'], ['F. elaboración', 'fecha_elaboracion'],
        ['Ensayo', 'ensayo'], ['Material', 'material'], ['Localización', 'localizacion', 1], ['Método', 'metodo'],
        ['Profundidad (cm)', 'profundidad_cm'], ['Humedad (%)', 'humedad_pct'], ['D. húmeda (kg/m³)', 'densidad_humeda'],
        ['D. seca (kg/m³)', 'densidad_seca'], ['D. máx. lab. (kg/m³)', 'densidad_maxima'], ['Compactación (%)', 'compactacion_pct'],
        ['Equipo', 'equipo', 1]
    ];
    var selP = document.getElementById('dnProyecto'), inp = document.getElementById('dnBuscar');
    var tabla = document.getElementById('dnTabla'), resumen = document.getElementById('dnResumen');
    if (!tabla) return;
    var thr = document.createElement('tr');
    cols.forEach(function (c) { var th = document.createElement('th'); th.textContent = c[0]; thr.appendChild(th); });
    tabla.tHead.appendChild(thr);
    var proys = Array.from(new Set(filas.map(function (f) { return f.proyecto; }))).sort();
    proys.forEach(function (p) { var o = document.createElement('option'); o.value = p; o.textContent = p; selP.appendChild(o); });
    function pintar() {
        var q = inp.value.trim().toLowerCase(), p = selP.value, tb = tabla.tBodies[0], n = 0, informes = {}, previo = null;
        tb.innerHTML = '';
        filas.forEach(function (f) {
            if (p && f.proyecto !== p) return;
            if (q && !Object.keys(f).some(function (k) { return String(f[k]).toLowerCase().indexOf(q) >= 0; })) return;
            var tr = document.createElement('tr');
            if (previo !== null && previo !== f.informe) tr.className = 'dn-sep';
            previo = f.informe; informes[f.informe] = 1; n++;
            cols.forEach(function (c) {
                var td = document.createElement('td'), v = f[c[1]];
                td.textContent = (v === null || v === undefined) ? '' : v;
                if (c[2]) td.className = 'dn-l';
                tr.appendChild(td);
            });
            tb.appendChild(tr);
        });
        resumen.textContent = n + ' ensayos · ' + Object.keys(informes).length + ' informes';
    }
    selP.addEventListener('change', pintar);
    inp.addEventListener('input', pintar);
    document.getElementById('dnReset').addEventListener('click', function () { selP.value = ''; inp.value = ''; pintar(); });
    pintar();
})();

(function () {
    var botones = document.querySelectorAll('.modulo-btn'), panel = document.getElementById('densidades');
    botones.forEach(function (b) {
        b.addEventListener('click', function () {
            var dens = b.getAttribute('data-modulo') === 'densidades';
            botones.forEach(function (x) { x.classList.toggle('active', x === b); });
            document.body.classList.toggle('modulo-densidades', dens);
            if (panel) panel.classList.toggle('active', dens);
        });
    });
})();

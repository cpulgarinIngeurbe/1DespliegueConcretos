// ===== Pantalla completa al primer clic (enlace directo o embebido en SharePoint/ingesite) =====
// El navegador solo la permite tras un clic o tecla del usuario. Embebido, el iframe debe llevar allow="fullscreen".
// Esc: abierto directamente se reserva (para salir, mantener oprimido); embebido sale con un Esc y vuelve con el siguiente clic;
// con dos Esc seguidos se queda afuera.
(function () {
    'use strict';
    var lista = false, bloqueoEsc = false, estaba = false, salidaEn = 0;
    function pedir(ev) {
        if (lista || !ev.isTrusted || ev.key === 'Escape') return;
        if (document.fullscreenElement) { lista = true; return; }
        var el = document.documentElement;
        if (!document.fullscreenEnabled || !el.requestFullscreen) { lista = true; return; }
        el.requestFullscreen({ navigationUI: 'hide' }).then(function () {
            lista = true;
            try { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape']).then(function () { bloqueoEsc = true; }).catch(function () { }); } catch (e) { }
        }).catch(function () { });
    }
    document.addEventListener('pointerdown', pedir, true);
    document.addEventListener('keydown', pedir, true);
    window.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape') return;
        if (salidaEn && Date.now() - salidaEn < 1500) { salidaEn = 0; lista = true; }   // segundo Esc: queda sin pantalla completa
    }, true);
    document.addEventListener('fullscreenchange', function () {
        if (document.fullscreenElement) { estaba = true; return; }
        if (!estaba) return;
        estaba = false;
        if (bloqueoEsc) { bloqueoEsc = false; return; }   // salió a propósito (Esc sostenido)
        salidaEn = Date.now(); lista = false;
    });
    // Embebido: con el cursor sobre la app, la rueda no desplaza la página de afuera
    var embebida = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
    if (embebida) {
        document.documentElement.style.overscrollBehavior = 'contain';
        window.addEventListener('wheel', function (ev) {
            if (ev.defaultPrevented || ev.ctrlKey || Math.abs(ev.deltaY) < Math.abs(ev.deltaX)) return;
            for (var el = ev.target instanceof Element ? ev.target : null; el; el = el.parentElement) {
                var oy = getComputedStyle(el).overflowY;
                var puede = el === document.scrollingElement || el === document.documentElement || el === document.body || oy === 'auto' || oy === 'scroll' || oy === 'overlay';
                if (!puede || el.scrollHeight <= el.clientHeight + 1) continue;
                if (ev.deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return;
            }
            ev.preventDefault();
        }, { passive: false });
    }
})();

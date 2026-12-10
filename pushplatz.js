/* Pushplatz: holt den schwebenden Knopf „Erinnerungen aufs Handy“ (aus push.js) an einen festen Platz
   im Seiteninhalt (Element mit data-push-platz). So überdeckt er keine Karten über der Navigation.
   Gibt es auf der aktuellen Ansicht keinen Platz, wartet der Knopf unsichtbar, bis der Platz wieder da ist.
   push.js selbst bleibt unverändert (gemeinsamer Baustein). */
(() => {
  'use strict';
  let knopf = null, geparkt = false;
  const setzen = () => {
    const neu = document.querySelector('body > [data-push-knopf]');
    if (neu) knopf = neu;
    if (!knopf) return;
    // push.js entfernt den Knopf nach erfolgreicher Anmeldung: dann hat er kein Elternelement mehr
    if (!knopf.parentNode && !geparkt) { knopf = null; return; }
    const platz = document.querySelector('[data-push-platz]');
    if (platz && knopf.parentNode !== platz) { platz.append(knopf); geparkt = false; }
    else if (!platz && knopf.parentNode === document.body) { knopf.remove(); geparkt = true; }
  };
  new MutationObserver(setzen).observe(document.documentElement, { childList: true, subtree: true });
})();

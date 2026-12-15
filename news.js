/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-15-alltagslisten';
  const TITLE = 'Neu in Vergissmeinnicht';
  const NEWS = [
    ['Alltagslisten:', 'Für Schule, Arbeit, Einkaufen, Tagesausflug oder Sport gibt es fertige Vorlagen. Die Listen bleiben gespeichert, du hakst nur ab, was bereitliegt.'],
    ['Jahreszeit:', 'Jede Liste schlägt passend zur Jahreszeit Sachen vor, etwa Handcreme und Regenjacke im Herbst. Ein Tipp übernimmt sie.'],
    ['Ruhiger Bildschirm:', 'Beim Plus und Minus flackert der Bildschirm nicht mehr. Der Titel passt auf kleinen Handys in eine Zeile.'],
    ['Countdown:', 'Jede Reise zeigt oben und in der Übersicht „in 5 Tagen“, „morgen“, „unterwegs“ oder „vorbei“.'],
    ['Platz frei:', '„Erinnerungen aufs Handy“ schwebt nicht mehr über dem Inhalt, er steht unten auf der Startseite.'],
    ['Kein Ort gefunden?', 'Direkt über „Ort festlegen“ nachholen, damit das Wetter kommt.'],
  ];
  const KEY = 'vergissmeinnicht.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }

  const el = (tag, style, text) => {
    const n = document.createElement(tag);
    if (style) n.style.cssText = style;
    if (text) n.textContent = text;
    return n;
  };
  const back = el('div', 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center');
  const card = el('div', 'width:100%;max-width:560px;max-height:85vh;overflow:auto;padding:22px 20px calc(20px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:var(--surface);color:var(--fg)');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', TITLE);
  const list = el('ul', 'list-style:disc;margin:0 0 6px;padding-left:22px');
  NEWS.forEach(([head, text]) => {
    const li = el('li', 'margin-bottom:12px');
    li.append(el('b', '', head), ' ' + text);
    list.append(li);
  });
  const ok = el('button', '', 'Verstanden');
  ok.className = 'btn';
  ok.type = 'button';
  ok.addEventListener('click', () => { localStorage.setItem(KEY, NEWS_ID); back.remove(); });
  card.append(el('b', 'display:block;margin-bottom:14px;font-size:19px;text-align:center', '✨ ' + TITLE), list, ok);
  back.append(card);
  document.body.append(back);
})();

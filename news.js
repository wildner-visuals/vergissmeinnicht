/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-22-hintergrund';
  const TITLE = 'Neu in Vergissmeinnicht';
  const NEWS = [
    ['Lebendiger Hintergrund:', 'Im Hintergrund fliegen Papierflieger über deine Reiserouten.'],
    ['Ganze Gruppe:', 'Mit „✓ alle“ hakst du zum Beispiel alle Anziehsachen auf einmal ab, mit Rückgängig.'],
    ['Vor der Abreise:', 'Der Haus-Check ist eingeklappt, die Startseite zeigt am letzten Tag, was noch offen ist.'],
    ['Behoben:', 'Deine Sicherung behält jetzt auch Reise-Notiz und Haus-Check.'],
  ];
  const KEY = 'vergissmeinnicht.news';
  try { if (localStorage.getItem(KEY) === NEWS_ID) return; } catch (e) { return; }

  const el = (tag, style, text) => {
    const n = document.createElement(tag);
    if (style) n.style.cssText = style;
    if (text) n.textContent = text;
    return n;
  };
  // gleiche Klassen wie die übrigen Fenster
  const back = el('div', 'z-index:10000'); back.className = 'overlay';
  const card = el('div'); card.className = 'sheet';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', TITLE);
  const list = el('ul', 'margin:0 0 6px');
  NEWS.forEach(([head, text]) => {
    const li = el('li', 'margin-bottom:12px');
    li.append(el('b', '', head), ' ' + text);
    list.append(li);
  });
  const ok = el('button', '', 'Verstanden');
  ok.className = 'btn';
  ok.type = 'button';
  ok.addEventListener('click', () => { localStorage.setItem(KEY, NEWS_ID); back.remove(); });
  card.append(el('b', 'display:block;margin-bottom:14px;font-size:19px', TITLE), list, ok);
  back.append(card);
  document.body.append(back);
})();

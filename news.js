/* Neuigkeiten-Fenster nach einem Update. Bei jeder spürbaren Änderung NEWS_ID und NEWS ersetzen. */
(() => {
  'use strict';
  const NEWS_ID = '2026-12-18-haus-fein';
  const TITLE = 'Neu in Vergissmeinnicht';
  const NEWS = [
    ['Feinschliff:', 'Knöpfe reagieren beim Antippen, Überschriften brechen sauberer um, Support und Account verdecken beim Scrollen nichts mehr und die Anmeldung trägt die Farbe der App.'],
    ['Vor der Abreise:', 'Fünf Punkte für zu Hause, z. B. Herd aus und Tür zu, zum Abhaken in jeder Reise.'],
    ['Notiz:', 'Je Reise eine kurze Notiz, z. B. wer den Schlüssel hat.'],
    ['Nur was fehlt:', 'Beim Packen blendet ein Tipp alles aus, was schon drin ist.'],
    ['Nachts am Lagerplatz:', 'Im Dunkelmodus zeigt das Titelbild jetzt Mond und Sterne statt Sonnenuntergang.'],
    ['Aufgeräumt:', 'Packen und Rückreise stehen im Vordergrund, die Symbole zum Ändern und Entfernen sind größer.'],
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

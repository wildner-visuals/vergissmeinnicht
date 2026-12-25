(() => {
  'use strict';
  const L = globalThis.Logic;
  const KEY = 'vergissmeinnicht.v1'; // alle Apps teilen sich dieselbe Adresse, daher eigener Schlüssel
  const app = document.getElementById('app');

  const load = () => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.trips)) {
        const own = d.own || [];
        // "Schuhe" gehört seit Version 2 zu den Anziehsachen
        [...own, ...d.trips.flatMap((t) => (t && t.items) || [])].forEach((i) => { if (i.cat === 'schuhe') i.cat = 'kleidung'; });
        // Unvollständige Einträge (z. B. aus einem alten Cloud-Stand) dürfen die Seite nicht leer lassen
        d.trips = d.trips.filter((t) => t && t.from && t.to && Array.isArray(t.items));
        d.trips.forEach((t) => { t.removed = t.removed || []; t.types = t.types || []; t.extras = t.extras || []; });
        return { trips: d.trips, own, groups: d.groups || [], order: d.order || [], lists: d.lists || [] };
      }
    } catch (e) { /* leerer Start */ }
    return { trips: [], own: [], groups: [], order: [], lists: [] };
  };
  let data = load();
  let view = { page: 'home' };
  let draft = null;      // Formular für neue oder geänderte Reise
  let pending = [];      // erkannte, noch nicht übernommene Sachen
  let dictText = '';
  window.gruppeBeschaeftigt = () => !!draft || pending.length > 0 || !!dictText; // Angefangenes nicht durch einen Abgleich verwerfen (gruppe.js)
  let recog = null;

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { toast('Speichern ging nicht. Bitte eine Sicherung exportieren.'); }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // Feste und eigene Gruppen, in der selbst gewählten Reihenfolge
  const cats = () => Object.assign({}, L.CATS, Object.fromEntries(data.groups.map((g) => [g.id, ['📦', g.name]])));
  const groupIds = () => L.sortGroups(data.order, Object.keys(cats()));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const fmt = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', o || { day: '2-digit', month: '2-digit', year: 'numeric' });
  const current = () => data.trips.find((t) => t.id === view.id);
  const listOf = () => data.lists.find((l) => l.id === view.id);
  const newItem = (i, extra) => Object.assign({ id: uid(), name: i.name, cat: i.cat, icon: i.icon, qty: i.qty || 1, packed: false, back: false, left: false }, extra);

  let toastTimer;
  const toast = (text, undo) => {
    const t = document.getElementById('toast');
    t.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button">Rückgängig</button>' : ''}`;
    t.hidden = false;
    if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
  };

  /* ---------- Wetter (Open-Meteo, ohne Schlüssel) ---------- */
  const getJSON = async (url) => {
    const c = new AbortController();
    const timer = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch(url, { signal: c.signal });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } finally { clearTimeout(timer); }
  };

  const findPlaces = async (q) => {
    const d = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=de&name=${encodeURIComponent(q)}`);
    return (d.results || []).map((r) => ({ name: r.name, region: [r.admin1, r.country].filter(Boolean).join(', '), abroad: !!r.country_code && r.country_code !== 'DE', lat: r.latitude, lon: r.longitude }));
  };

  const DAILY = 'temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,weather_code';

  // Bis 16 Tage im Voraus: Vorhersage. Sonst: Durchschnitt derselben Tage der letzten 3 Jahre.
  const fetchWeather = async (geo, from, to) => {
    const base = `latitude=${geo.lat}&longitude=${geo.lon}&daily=${DAILY}&timezone=auto`;
    if (to >= today() && to <= L.addDays(today(), 15) && from >= L.addDays(today(), -60)) {
      const d = await getJSON(`https://api.open-meteo.com/v1/forecast?${base}&start_date=${from}&end_date=${to}`);
      const s = L.summarize(d.daily);
      return s && Object.assign(s, { kind: 'forecast', fetched: today() });
    }
    const shift = (d, n) => `${Number(d.slice(0, 4)) - n}${d.slice(4)}`.replace('-02-29', '-02-28');
    let back = 1;
    while (shift(to, back) > L.addDays(today(), -7)) back++;
    const years = await Promise.all([0, 1, 2].map((k) =>
      getJSON(`https://archive-api.open-meteo.com/v1/archive?${base}&start_date=${shift(from, back + k)}&end_date=${shift(to, back + k)}`)));
    const all = years.map((y) => L.summarize(y.daily)).filter(Boolean);
    if (!all.length) return null;
    const mean = (f) => Math.round(all.reduce((s, w) => s + f(w), 0) / all.length);
    return { kind: 'climate', fetched: today(), tmax: mean((w) => w.tmax), tmin: mean((w) => w.tmin), rainDays: mean((w) => w.rainDays), total: all[0].total, snow: all.some((w) => w.snow), days: [] };
  };

  const symbol = (c) => c >= 95 ? '⛈️' : c >= 71 && c <= 86 && c !== 80 && c !== 81 && c !== 82 ? '🌨️' : c >= 51 ? '🌧️' : c >= 3 ? '☁️' : c >= 2 ? '⛅' : '☀️';

  // Fehlende Vorschläge ergänzen; Gelöschtes kommt nicht zurück, Vorhandenes bleibt unverändert
  const applySuggestions = (trip) => {
    const have = new Set([...trip.items.map((i) => i.name.toLowerCase()), ...trip.removed]);
    const fresh = L.suggest(trip, trip.weather, data.own).filter((i) => !have.has(i.name.toLowerCase()));
    trip.items.push(...fresh.map((i) => newItem(i)));
    return fresh.length;
  };

  const refreshWeather = async (trip) => {
    if (!trip.geo) return;
    const w = await fetchWeather(trip.geo, trip.from, trip.to);
    if (!w || !data.trips.includes(trip)) return;
    trip.weather = w;
    const n = applySuggestions(trip);
    save();
    if (view.page === 'trip' && view.id === trip.id && !isTyping()) render();
    if (n) toast(`Wetter geladen, ${n} Vorschläge ergänzt.`);
  };
  const isTyping = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName);

  /* ---------- Ansichten ---------- */
  const status = (t) => {
    const taken = t.items.filter((i) => i.packed);
    if (today() >= L.addDays(t.to, -1) && today() >= t.from && taken.length) {
      const n = taken.filter((i) => i.back || i.left).length;
      return { done: n, all: taken.length, text: `${n} von ${taken.length} wieder drin` };
    }
    return { done: taken.length, all: t.items.length, text: `${taken.length} von ${t.items.length} gepackt` };
  };

  // Kleines Etikett: wie lange noch bis zur Abreise
  const countdown = (t) => {
    const n = Math.round((new Date(t.from + 'T12:00') - new Date(today() + 'T12:00')) / 864e5);
    if (t.to < today()) return '<span class="countdown vorbei">vorbei</span>';
    if (n <= 0) return '<span class="countdown jetzt">unterwegs</span>';
    return `<span class="countdown">${n === 1 ? 'morgen' : 'in ' + n + ' Tagen'}</span>`;
  };
  const chips = (group, options, selected) => `<div class="chips">${Object.entries(options).map(([k, v]) =>
    `<button type="button" class="chip" data-act="chip" data-group="${group}" data-key="${k}" aria-pressed="${selected.includes(k)}">${v}</button>`).join('')}</div>`;

  // Strich-Symbole, auf jedem Gerät gleich groß
  const strich = (d) => `<svg class="strich" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const STIFT = strich('M5 19l1-4L15.5 5.5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L9 18zM13.5 7.5l3 3'), KREUZ = strich('M6.5 6.5l11 11M17.5 6.5l-11 11');
  const catOptions = (sel) => { const c = cats(); return groupIds().map((k) => `<option value="${k}"${k === sel ? ' selected' : ''}>${c[k][0]} ${esc(c[k][1])}</option>`).join(''); };

  const HERO = `<svg class="scene" viewBox="0 0 360 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect class="h-tief" width="360" height="130" fill="#f4a259"/><rect class="h-hoch" width="360" height="55" fill="#e9774a"/><circle class="h-sonne" cx="265" cy="62" r="26" fill="#ffe08a"/>
    <path class="h-sterne" d="M28 22h.1M84 14h.1M118 38h.1M206 18h.1M232 40h.1M304 16h.1M336 44h.1M60 30h.1M178 12h.1M322 70h.1" fill="none" stroke="#fff6e3" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M0 96 60 42 98 78 150 28 224 96 268 66 360 112V130H0Z" class="h-berg" fill="#5b7f73"/><path d="m150 28 17 17-9-3-8 7-8-6-9 3ZM60 42l14 13-9-2-6 5-7-5-6 2Z" fill="#fff6e3"/>
    <path d="M0 108q70-24 150-4t210-8v34H0Z" class="h-wiese" fill="#2f5d47"/>
    <path d="m40 112 18-32 18 32Z" fill="#e0712c"/><path d="m58 80 7 32H51Z" fill="#7a3516"/>
    <g class="h-baum" fill="#1e4231"><path d="m300 112 12-34 12 34Z"/><path d="m322 116 10-28 10 28Z"/><path d="m14 112 8-24 8 24Z"/></g>
    <path d="M84 118q40-14 78 0t92-8q22-6 30-22" fill="none" stroke="#fff6e3" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>
    <path d="m279 80 10 10m0-10-10 10" stroke="#c93a4f" stroke-width="4" stroke-linecap="round"/></svg>`;

  const kg = (g) => (g / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg';
  const limitVon = (t) => Object.assign({ koffer: t.travel === 'flug' ? 23 : 0, hand: t.travel === 'flug' ? 8 : 0 }, t.limit);
  const gewichtHtml = (t) => {
    if (!t.items.length) return '';
    const w = L.gewicht(t), lim = limitVon(t);
    const zeile = (k, icon, name) => {
      const max = lim[k] * 1000, zuviel = max && w[k] > max;
      return `<div class="kilo ${zuviel ? 'zuviel' : ''}"><span>${icon} ${name}</span><b>ca. ${kg(w[k])}${max ? ` <small>von ${lim[k].toLocaleString('de-DE')} kg</small>` : ''}</b>${max ? `<div class="bar"><i style="width:${Math.min(100, w[k] / max * 100)}%"></i></div>` : ''}${zuviel ? `<em>${kg(w[k] - max)} zu viel</em>` : ''}</div>`;
    };
    const schwer = [...t.items].map((i) => ({ i, g: L.gramm(i) * i.qty })).sort((a, b) => b.g - a.g).slice(0, 3);
    return `<details class="card gewicht"${view.gewicht ? ' open' : ''}><summary>${t.travel === 'flug' ? zeile('koffer', '🧳', 'Koffer') + zeile('hand', '🎒', 'Handgepäck') : zeile('koffer', '⚖️', 'Gepäck')}</summary>
      <p class="muted small">Geschätzt aus deiner Liste, ohne den Koffer selbst. Am schwersten: ${schwer.map((x) => `${esc(x.i.name)} (${kg(x.g)})`).join(', ')}. Über den Stift trägst du genaue Werte ein.</p>
      <div class="row">${[['koffer', t.travel === 'flug' ? 'Koffer max. (kg)' : 'Grenze (kg, 0 = keine)']].concat(t.travel === 'flug' ? [['hand', 'Hand max. (kg)']] : []).map(([k, l]) => `<div class="grow"><label for="lim-${k}">${l}</label><input id="lim-${k}" data-limit="${k}" type="number" inputmode="decimal" min="0" max="200" step="0.5" value="${lim[k]}"></div>`).join('')}</div></details>`;
  };

  const pages = {
    home() {
      const list = [...data.trips].sort((a, b) => (a.to < today()) - (b.to < today()) || a.from.localeCompare(b.from));
      return `<header class="hero">${HERO}<div><h1>Vergissmeinnicht</h1><p>Auf ins Abenteuer. Alles wieder mit heim.</p></div></header>
        <button class="btn" data-act="new">＋ Neue Reise</button>
        ${list.length ? '<h2>Meine Reisen</h2>' : '<div class="card leer"><span aria-hidden="true">🧭</span><b>Noch keine Reise geplant</b><p class="muted small">Tipp oben auf „Neue Reise“: Ziel und Zeitraum rein, dann schlägt dir die App eine Packliste nach Wetter und Urlaubsart vor.</p></div>'}
        ${list.map((t) => { const s = status(t); return `<button class="card trip" data-act="open" data-id="${t.id}">
          <span class="trip-kopf"><b>📍 ${esc(t.place)}</b>${countdown(t)}</span><span class="muted small">${fmt(t.from)} – ${fmt(t.to)} · ${s.text}</span>${hausOffen(t)}
          <div class="bar"><i style="width:${s.all ? s.done / s.all * 100 : 0}%"></i></div></button>`; }).join('')}
        <button class="btn ghost" data-act="own">⭐ Meine Stammsachen (${data.own.length})</button>
        <button class="btn ghost" data-act="lists">🗂️ Alltagslisten (${data.lists.length})</button>
        <button class="btn ghost" data-act="groups">↕️ Gruppen ordnen</button>
        <h2>Sicherung</h2>
        <div class="row"><button class="btn ghost" data-act="export">Exportieren</button><label class="btn ghost" style="margin:12px 0 0">Importieren<input type="file" accept="application/json,.json" id="import" hidden></label></div>
        <p class="muted small" style="margin-top:14px">Deine Listen liegen auf diesem Gerät und in deinem Account. Für das Wetter gehen nur Ort und Zeitraum an Open-Meteo.</p>
        <div class="push-platz" data-push-platz></div>`;
    },

    form() {
      const d = draft;
      return `<button class="back" data-act="cancel">‹ Zurück</button><h1>${d.id ? 'Reise ändern' : 'Wohin geht’s?'}</h1>
        ${d.copy ? `<p class="card small">📋 Packliste von <b>${esc(d.copyName)}</b> wird übernommen, alle Haken sind wieder leer. Das Ziel kannst du ändern.</p>` : ''}
        <label for="place">Reiseziel</label>
        <div class="row"><input id="place" class="grow" value="${esc(d.place)}" placeholder="z. B. Porto" autocomplete="off" enterkeyhint="search"><button class="btn fit" data-act="search">Suchen</button></div>
        <div class="results" id="results">${d.geo ? `<p class="muted small" style="margin-top:6px">📍 ${esc(d.geo.name)}, ${esc(d.geo.region)}</p>` : ''}</div>
        <div class="row"><div class="grow"><label for="from">Von</label><input type="date" id="from" value="${d.from}"></div>
        <div class="grow"><label for="to">Bis (Rückreise)</label><input type="date" id="to" value="${d.to}"></div></div>
        <label>Was für ein Urlaub? <span class="muted small">Mehrfach möglich</span></label>${chips('types', L.TYPES, d.types)}
        <label>Anreise</label>${chips('travel', L.TRAVEL, [d.travel])}
        <label>Außerdem</label>${chips('extras', L.EXTRAS, d.extras)}
        <button class="btn" data-act="create">${d.id ? 'Speichern' : d.copy ? 'Reise mit dieser Liste anlegen' : 'Vorschläge erstellen'}</button>`;
    },

    trip() {
      const t = current();
      if (!t) { view = { page: 'home' }; return pages.home(); }
      const back = view.phase === 'back';
      const items = t.items.filter((i) => !back || i.packed);
      const done = items.filter((i) => back ? i.back || i.left : i.packed).length;
      const w = t.weather;
      const weather = w ? `<div class="card"><b>🌡️ ${w.tmin}° bis ${w.tmax}°${w.snow ? ' · Schnee' : ''} · ${w.rainDays} von ${w.total} Tagen Regen</b>
          <p class="muted small">${w.kind === 'forecast' ? 'Vorhersage vom ' + fmt(w.fetched) : 'Typisches Wetter: Schnitt derselben Tage aus den letzten 3 Jahren'}</p>
          ${w.days.length ? `<div class="forecast">${w.days.map((d) => `<div>${fmt(d.date, { weekday: 'short' })}<span>${symbol(d.code)}</span>${Math.round(d.max)}°</div>`).join('')}</div>` : ''}</div>`
        : `<div class="card muted small">${t.geo ? 'Wetter noch nicht geladen (Netz nötig).' : 'Kein Ort gefunden, daher kein Wetter.'}${t.geo ? '' : '<button class="link" data-act="edit">📍 Ort festlegen →</button>'}</div>`;
      const remind = !back && today() >= t.from && today() >= L.addDays(t.to, -1) && today() <= t.to;

      const render1 = (i) => {
        const on = back ? i.back : i.packed;
        const cls = `${on ? 'on' : ''} ${back && i.left ? 'left' : ''}`;
        const label = `${i.qty > 1 ? i.qty + ' × ' : ''}${esc(i.name)}`;
        if (view.mode === 'case') return `<button class="tile ${cls}" data-act="tick" data-id="${i.id}" aria-pressed="${on}"><span>${i.icon}</span>${label.replace(/([a-zäöüß]{5,})(karte|beutel|tasche|schuhe|kleidung|flasche|mittel|creme|hosen|sachen)\b/i, '$1&shy;$2')}</button>`;
        return `<li class="item ${cls}"><button class="tick" data-act="tick" data-id="${i.id}" aria-pressed="${on}"><span class="box">${on ? '✓' : ''}</span><span>${i.icon}</span><span class="name">${label}</span></button>
          ${back ? `<button class="side" data-act="left" data-id="${i.id}" aria-pressed="${i.left}">${i.left ? 'doch mit' : 'bleibt da'}</button>`
            : `<button class="side" data-act="item" data-id="${i.id}" aria-label="Anzahl und Gruppe von ${esc(i.name)} ändern">${STIFT}</button><button class="side" data-act="remove" data-id="${i.id}" aria-label="${esc(i.name)} entfernen">${KREUZ}</button>`}</li>`;
      };

      const all = cats();
      const groups = groupIds().map((k) => {
        const [icon, title] = all[k];
        const g = items.filter((i) => (all[i.cat] ? i.cat : 'sonst') === k);
        const offen = view.nurOffen ? g.filter((i) => !(back ? i.back || i.left : i.packed)) : g;
        if (!offen.length) return '';
        const n = g.filter((i) => back ? i.back || i.left : i.packed).length;
        const body = view.mode === 'case' ? `<div class="grid">${offen.map(render1).join('')}</div>` : `<ul class="list">${offen.map(render1).join('')}</ul>`;
        const alle = n < g.length ? `<button class="alle" data-act="tickGroup" data-group="${k}" aria-label="Alles in ${esc(title)} abhaken">✓ alle</button>` : '';
        return `<h2 class="gruppenkopf"><span>${icon} ${esc(title)} · ${n}/${g.length}</span>${alle}</h2>${body}`;
      }).join('');
      const edit = t.items.find((i) => i.id === view.item);

      return `<button class="back" data-act="home">‹ Alle Reisen</button>
        <header class="hero">${HERO}<div><div class="trip-kopf"><h1>${esc(t.place)}</h1>${countdown(t)}</div><p>${fmt(t.from)} – ${fmt(t.to)} · ${L.tripDays(t.from, t.to)} Tage</p></div></header>
        ${remind ? '<button class="banner btn" data-act="phase" data-phase="back" style="background:var(--yellow);color:#17213a">🌙 Letzte Nacht? Jetzt gegenchecken, ob alles wieder dabei ist.</button>' : ''}
        ${back ? '' : hausKarte(t)}
        <details class="card notiz"${t.notiz ? ' open' : ''}><summary><span>📝 Notiz für die Reise</span></summary><textarea id="tripNotiz" rows="3" placeholder="z. B. Schlüssel beim Nachbarn, Pflanzen gießen">${esc(t.notiz || '')}</textarea></details>
        ${weather}
        <div class="seg"><button data-act="phase" data-phase="pack" aria-pressed="${!back}">🧳 Packen</button><button data-act="phase" data-phase="back" aria-pressed="${back}">🏠 Rückreise</button></div>
        <div class="seg klein"><button data-act="mode" data-mode="list" aria-pressed="${view.mode !== 'case'}">Liste</button><button data-act="mode" data-mode="case" aria-pressed="${view.mode === 'case'}">Koffer-Ansicht</button></div>
        <div class="card ${items.length && done === items.length ? 'done-all' : ''}">${items.length && done === items.length
          ? (back ? '🎉 Alles wieder dabei. Gute Heimreise!' : '🎉 Alles gepackt. Gute Reise!')
          : back && !items.length ? 'Noch nichts als gepackt abgehakt. Erst unter „Packen“ abhaken, was mitkommt.'
          : `<b>${done} von ${items.length}</b> ${back ? 'wieder drin' : 'gepackt'}`}
          <div class="bar"><i style="width:${items.length ? done / items.length * 100 : 0}%"></i></div></div>
        ${view.nurOffen || (items.length > done && done > 0) ? `<button class="link" data-act="offen" aria-pressed="${!!view.nurOffen}">${view.nurOffen ? '👀 Alles zeigen' : '🎯 Nur zeigen, was noch fehlt'}</button>` : ''}
        ${back ? '' : gewichtHtml(t)}
        <button class="link" data-act="groups">↕️ Gruppen ordnen</button>
        ${view.mode === 'case' ? `<div class="suitcase">${groups}</div>` : groups}
        ${edit ? `<div class="overlay"><div class="sheet" role="dialog" aria-modal="true" aria-label="Eintrag ändern"><b>${edit.icon} ${esc(edit.name)}</b>
          <label>Anzahl</label><div class="row stepper"><button class="btn ghost fit" data-act="step" data-by="-1" aria-label="Weniger">−</button><strong>${edit.qty}</strong><button class="btn ghost fit" data-act="step" data-by="1" aria-label="Mehr">＋</button></div>
          <label for="itemCat">Gruppe</label><select id="itemCat">${catOptions(all[edit.cat] ? edit.cat : 'sonst')}</select>
          <label for="itemG">Gewicht je Stück (Gramm)</label><input id="itemG" type="number" inputmode="numeric" min="0" max="100000" step="10" value="${edit.g || ''}" placeholder="geschätzt ${L.gramm(Object.assign({}, edit, { g: 0 }))} g">
          ${t.travel === 'flug' ? `<label>Wo kommt es hin?</label><div class="seg">${[['koffer', '🧳 Koffer'], ['hand', '🎒 Hand'], ['an', '👕 An mir']].map(([k, l]) => `<button type="button" data-act="bag" data-bag="${k}" aria-pressed="${L.tasche(edit, t.travel) === k}">${l}</button>`).join('')}</div>` : ''}
          <button class="btn" data-act="closeItem">Fertig</button></div></div>` : ''}

        <div class="add"><h2>Selbst eintragen oder diktieren</h2>
          <textarea id="dict" rows="2" placeholder="z. B. Stativ, drei T-Shirts und Nackenkissen">${esc(dictText)}</textarea>
          <div class="row"><button class="btn ghost mic" data-act="mic" aria-pressed="${!!recog}">${recog ? '⏹️ Stopp' : '🎤 Diktieren'}</button><button class="btn" data-act="parse">Übernehmen</button></div>
          ${pending.length ? `<div class="card"><b>Erkannt – bitte prüfen</b><ul class="preview">${pending.map((p, n) => `<li><span>${p.icon}</span><span class="grow name">${p.qty > 1 ? p.qty + ' × ' : ''}${esc(p.name)}</span>
            <select data-pending="${n}" aria-label="Kategorie">${catOptions(p.cat)}</select><button class="side" data-act="drop" data-n="${n}" aria-label="Verwerfen">${KREUZ}</button></li>`).join('')}</ul>
            <button class="btn" data-act="addPending">${pending.length} hinzufügen</button></div>` : ''}
        </div>
        <button class="btn ghost" data-act="teilen">📤 Liste als Text teilen</button>
        <button class="btn ghost" data-act="calendar">⏰ Erinnerung für den letzten Abend in den Kalender</button>
        <button class="btn ghost" data-act="copy">📋 Als Vorlage für neue Reise</button>
        <button class="btn ghost" data-act="edit">✏️ Reise ändern</button>
        <button class="btn danger" data-act="delete">Reise löschen</button>`;
    },

    groups() {
      const all = cats();
      const ids = groupIds();
      return `<button class="back" data-act="leaveGroups">‹ Zurück</button><h1>↕️ Gruppen ordnen</h1>
        <p class="muted">Am Griff ☰ ziehen oder die Pfeile nutzen. Gilt für alle Reisen.</p>
        <ul class="list sortable">${ids.map((k, n) => `<li class="item" data-group-id="${k}"><span class="handle" aria-hidden="true">☰</span><span class="grow name">${all[k][0]} ${esc(all[k][1])}</span>
          ${data.groups.some((g) => g.id === k) ? `<button class="side" data-act="groupRemove" data-id="${k}" aria-label="Gruppe ${esc(all[k][1])} löschen">${KREUZ}</button>` : ''}
          <button class="side" data-act="move" data-id="${k}" data-by="-1" aria-label="${esc(all[k][1])} nach oben"${n ? '' : ' disabled'}>▲</button>
          <button class="side" data-act="move" data-id="${k}" data-by="1" aria-label="${esc(all[k][1])} nach unten"${n < ids.length - 1 ? '' : ' disabled'}>▼</button></li>`).join('')}</ul>
        <label for="groupName">Eigene Gruppe anlegen</label>
        <div class="row"><input id="groupName" class="grow" maxlength="40" placeholder="z. B. Hundesachen"><button class="btn fit" data-act="groupAdd">Anlegen</button></div>`;
    },

    own() {
      return `<button class="back" data-act="home">‹ Zurück</button><h1>⭐ Stammsachen</h1>
        <p class="muted">Was immer mitkommt, zum Beispiel die Ausrüstung für dein Hobby. Wird bei jeder neuen Reise vorgeschlagen.</p>
        <label for="ownText">Neue Sachen (mehrere mit Komma)</label>
        <textarea id="ownText" rows="2" placeholder="z. B. Nackenkissen, Angelrute, Gimbal"></textarea>
        <label for="ownCat">Kategorie</label><select id="ownCat"><option value="">Automatisch</option>${catOptions('')}</select>
        <button class="btn" data-act="ownAdd">Hinzufügen</button>
        ${data.own.length ? `<h2>Gemerkt</h2><ul class="list">${data.own.map((o, n) => `<li class="item"><span class="tick"><span>${L.iconFor(o.name, o.cat)}</span><span class="name">${esc(o.name)}</span></span><button class="side" data-act="ownRemove" data-n="${n}" aria-label="${esc(o.name)} entfernen">${KREUZ}</button></li>`).join('')}</ul>` : ''}`;
    },

    // Alltagslisten: Schule, Arbeit, Einkaufen … dauerhaft gespeichert, Abhaken setzt sich nur zurück
    lists() {
      return `<button class="back" data-act="home">‹ Zurück</button><h1>🗂️ Alltagslisten</h1>
        <p class="muted">Sachen, die du immer wieder brauchst. Die Listen bleiben gespeichert, nur die Haken lassen sich zurücksetzen.</p>
        ${data.lists.length ? `<ul class="list">${data.lists.map((l) => {
          const n = l.items.filter((i) => i.done).length;
          return `<li class="item"><button class="tick" data-act="openList" data-id="${l.id}"><span>${l.icon}</span><span class="grow name">${esc(l.name)}</span><span class="muted small">${n} von ${l.items.length}</span></button></li>`;
        }).join('')}</ul>`
          : '<div class="card leer"><span aria-hidden="true">🗂️</span><b>Noch keine Liste</b><p class="muted small">Nimm unten eine Vorlage oder lege eine eigene Liste an.</p></div>'}
        <h2>Vorlagen</h2>
        <div class="chips">${Object.entries(L.LIST_PRESETS).map(([k, p]) => `<button class="chip" data-act="preset" data-key="${k}">${p.icon} ${esc(p.name)}</button>`).join('')}</div>
        <h2>Eigene Liste</h2>
        <label for="listName">Name</label>
        <div class="row"><input id="listName" class="grow" maxlength="40" placeholder="z. B. Hundesachen" autocomplete="off"><button class="btn fit" data-act="listAdd">Anlegen</button></div>`;
    },

    list() {
      const l = listOf();
      if (!l) { view = { page: 'lists' }; return pages.lists(); }
      const n = l.items.filter((i) => i.done).length;
      const sug = L.seasonSuggestions(today(), l.items.map((i) => i.name));
      return `<button class="back" data-act="lists">‹ Alltagslisten</button>
        <h1>${l.icon} ${esc(l.name)}</h1>
        <div class="card ${l.items.length && n === l.items.length ? 'done-all' : ''}">${l.items.length ? `<b>${n} von ${l.items.length}</b> abgehakt` : 'Noch leer. Unten Sachen eintragen.'}
          <div class="bar"><i style="width:${l.items.length ? n / l.items.length * 100 : 0}%"></i></div></div>
        ${l.items.length ? `<ul class="list">${l.items.map((i) => `<li class="item ${i.done ? 'on' : ''}"><button class="tick" data-act="listTick" data-id="${i.id}" aria-pressed="${i.done}"><span class="box">${i.done ? '✓' : ''}</span><span>${i.icon}</span><span class="name">${esc(i.name)}</span></button><button class="side" data-act="listRemove" data-id="${i.id}" aria-label="${esc(i.name)} entfernen">${KREUZ}</button></li>`).join('')}</ul>` : ''}
        ${n ? '<button class="btn ghost" data-act="listReset">Alle Haken zurücksetzen</button>' : ''}
        <h2>Eintragen</h2>
        <textarea id="listText" rows="2" placeholder="z. B. Stifte, Mappe, Wasserflasche"></textarea>
        <button class="btn" data-act="listAddItems">Hinzufügen</button>
        ${sug.length ? `<h2>${L.SEASONS[L.seasonOf(today())].name}: Vorschläge</h2><p class="muted small">Ein Tipp übernimmt die Sache. Nur, was du wirklich brauchst.</p>
          <div class="chips">${sug.map((s) => `<button class="chip" data-act="listSuggest" data-icon="${s.icon}" data-name="${esc(s.name)}">${s.icon} ${esc(s.name)}</button>`).join('')}</div>
          <button class="btn ghost" data-act="listSuggestAll">Alle übernehmen</button>` : ''}
        <button class="btn danger" data-act="listDelete">Liste löschen</button>`;
    }
  };

  // Zeichnen; „Alles gepackt“ bekommt beim ersten Erreichen eine kleine Feier
  let warFertig = null;
  const render = () => {
    // Ein offenes Fenster bleibt beim Neuzeichnen stehen (z. B. bei +/−), ohne neu einzublenden
    const offen = !!app.querySelector('.overlay');
    app.innerHTML = pages[view.page]();
    if (offen) { const o = app.querySelector('.overlay'); if (o) o.classList.add('bleibt'); }
    const fertig = view.page === 'trip' && !!app.querySelector('.done-all');
    const key = view.page === 'trip' ? view.id + view.phase : null;
    if (fertig && warFertig && warFertig.key === key && !warFertig.fertig) {
      app.querySelector('.done-all').classList.add('feier');
      if (navigator.vibrate) navigator.vibrate([12, 40, 18]);
    }
    warFertig = { key, fertig };
  };
  // Seitenwechsel: Inhalt gleitet gestaffelt herein (nur beim Wechsel, nicht bei jedem Abhaken)
  let reinTimer;
  const go = (v) => {
    stopMic(); pending = []; dictText = ''; view = v; render(); window.scrollTo(0, 0);
    app.classList.remove('rein'); void app.offsetWidth; app.classList.add('rein');
    clearTimeout(reinTimer); reinTimer = setTimeout(() => app.classList.remove('rein'), 600);
  };
  const openTrip = (t) => {
    const back = today() >= L.addDays(t.to, -1) && today() <= L.addDays(t.to, 1) && t.items.some((i) => i.packed) && today() > t.from;
    go({ page: 'trip', id: t.id, phase: back ? 'back' : 'pack', mode: 'list' });
    // Vorhersage auffrischen, sobald sie verfügbar oder veraltet ist
    const w = t.weather;
    const inRange = t.to >= today() && t.to <= L.addDays(today(), 15);
    if (t.geo && (!w || (inRange && (w.kind !== 'forecast' || w.fetched !== today())))) refreshWeather(t).catch(() => {});
  };

  /* ---------- Diktat ---------- */
  const stopMic = () => { if (recog) { const r = recog; recog = null; r.onend = r.onresult = r.onerror = null; r.stop(); } };
  const startMic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const hint = () => { const f = document.getElementById('dict'); if (f) f.focus(); toast('Nutze die Mikrofon-Taste auf deiner Tastatur zum Diktieren.'); };
    if (!SR) return hint();
    const r = new SR();
    r.lang = 'de-DE';
    r.continuous = true;
    r.interimResults = true;
    const before = dictText.trim();
    r.onresult = (e) => {
      const said = [...e.results].map((x) => x[0].transcript.trim()).join(', ');
      dictText = before ? before + ', ' + said : said;
      const f = document.getElementById('dict');
      if (f) f.value = dictText;
    };
    r.onend = () => { recog = null; render(); };
    r.onerror = () => { recog = null; render(); hint(); };
    try { r.start(); recog = r; render(); } catch (e) { hint(); }
  };

  /* ---------- Datei teilen oder laden ---------- */
  const giveFile = async (name, type, text) => {
    const file = new File([text], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  /* ---------- Aktionen ---------- */
  const readForm = () => {
    for (const k of ['place', 'from', 'to']) { const f = document.getElementById(k); if (f) draft[k] = f.value.trim(); }
  };
  // Ziel außerhalb Deutschlands: "Ausland" vorab auswählen (abwählbar)
  const markAbroad = (p) => {
    if (!p.abroad || draft.extras.includes('ausland')) return;
    draft.extras = [...draft.extras, 'ausland'];
    const chip = document.querySelector('[data-group=extras][data-key=ausland]');
    if (chip) chip.setAttribute('aria-pressed', true);
  };
  const showPlaces = async () => {
    readForm();
    const box = document.getElementById('results');
    if (draft.place.length < 2) return toast('Bitte erst ein Reiseziel eintippen.');
    box.innerHTML = '<p class="muted small">Suche …</p>';
    try {
      draft.places = await findPlaces(draft.place);
      box.innerHTML = draft.places.length
        ? draft.places.map((p, n) => `<button type="button" data-act="pick" data-n="${n}">📍 <b>${esc(p.name)}</b> <span class="muted small">${esc(p.region)}</span></button>`).join('')
        : '<p class="muted small">Nichts gefunden. Probier den nächsten größeren Ort.</p>';
    } catch (e) { box.innerHTML = '<p class="muted small">Ortssuche geht gerade nicht. Du kannst die Reise trotzdem anlegen.</p>'; }
  };

  const create = async (button) => {
    readForm();
    const d = draft;
    if (!d.place) return toast('Wohin soll es gehen?');
    if (!d.from || !d.to) return toast('Bitte Zeitraum wählen.');
    if (d.to < d.from) return toast('Die Rückreise liegt vor der Abreise.');
    if (L.tripDays(d.from, d.to) > 90) return toast('Höchstens 90 Tage.');
    button.disabled = true;
    button.textContent = 'Wetter wird geholt …';
    if (!d.geo) {
      try { const p = await findPlaces(d.place); if (p.length) { d.geo = p[0]; markAbroad(p[0]); } } catch (e) { /* ohne Wetter weiter */ }
    }
    if (draft !== d) return; // inzwischen abgebrochen
    let t = data.trips.find((x) => x.id === d.id);
    const changed = !t || t.from !== d.from || t.to !== d.to || JSON.stringify(t.geo) !== JSON.stringify(d.geo);
    // Erst das Wetter, dann eintragen: Wer beim Warten auf „Zurück“ tippt, soll keine halbe Reise bekommen
    const geo = d.geo;
    let wetter = null;
    if (changed && geo) {
      try { wetter = await fetchWeather(geo, d.from, d.to); } catch (e) { /* später erneut */ }
      if (draft !== d) return;
    }
    if (!t) {
      t = { id: uid(), items: [], removed: [], weather: null };
      const alt = d.copy && data.trips.find((x) => x.id === d.copy);
      if (alt) {
        // Andere Reisedauer: Mengen von Socken und Co. neu berechnen, eigene Mengen sonst behalten
        const gleich = L.tripDays(alt.from, alt.to) === L.tripDays(d.from, d.to);
        const mengen = new Map(L.suggest(d, null, data.own).map((i) => [i.name.toLowerCase(), i.qty]));
        t.items = alt.items.map((i) => newItem(Object.assign({}, i, { qty: gleich ? i.qty : mengen.get(i.name.toLowerCase()) || i.qty }), Object.assign({}, i.g ? { g: i.g } : {}, i.bag ? { bag: i.bag } : {})));
        t.removed = [...alt.removed];
        if (alt.limit && alt.travel === d.travel) t.limit = Object.assign({}, alt.limit);
      }
      data.trips.push(t);
    }
    Object.assign(t, { place: d.place, geo, from: d.from, to: d.to, types: d.types, extras: d.extras, travel: d.travel });
    if (changed) t.weather = wetter;
    applySuggestions(t);
    save();
    draft = null;
    openTrip(t);
  };

  const newDraft = (t) => t
    ? { id: t.id, place: t.place, geo: t.geo, from: t.from, to: t.to, types: [...t.types], extras: [...t.extras], travel: t.travel }
    : { place: '', geo: null, from: L.addDays(today(), 7), to: L.addDays(today(), 14), types: [], extras: [], travel: 'auto' };

  /* Haus-Check vor der Abreise: fünf feste Punkte, je Reise abhakbar */
  const HAUS = ['Herd und Geräte aus', 'Fenster zu', 'Wasser abgestellt', 'Tür abgeschlossen', 'Pflanzen versorgt'];
  // Am Tag vor der Abreise und am Abreisetag an offene Punkte zu Hause erinnern
  const hausOffen = (t) => {
    if (today() < L.addDays(t.from, -1) || today() > t.from) return '';
    const n = HAUS.filter((_, i) => !(t.haus || {})[i]).length;
    return n ? `<span class="haus-offen">🏠 Noch ${n} ${n === 1 ? 'Punkt' : 'Punkte'} vor der Abreise</span>` : '';
  };
  const hausKarte = (t) => {
    const h = t.haus || {};
    // Eingeklappt, bis die Abreise nah ist: die Packliste steht sonst erst weit unten
    const fertig = HAUS.filter((_, i) => h[i]).length;
    const nah = today() >= L.addDays(t.from, -1) && today() <= t.from && fertig < HAUS.length;
    const offen = view.hausOffen !== undefined ? view.hausOffen : nah;
    return `<details class="card haus"${offen ? ' open' : ''}><summary><span>🏠 Vor der Abreise · <span id="haus-zahl">${fertig}/${HAUS.length}</span></span></summary>${HAUS.map((x, i) => `<label class="haken"><input type="checkbox" data-haus="${i}" ${h[i] ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</details>`;
  };
  app.addEventListener('change', (e) => {
    const t = current();
    if (!t || e.target.dataset.haus === undefined) return;
    t.haus = t.haus || {};
    t.haus[e.target.dataset.haus] = e.target.checked;
    save();
    const zahl = document.getElementById('haus-zahl');
    if (zahl) zahl.textContent = `${HAUS.filter((_, i) => t.haus[i]).length}/${HAUS.length}`;
  });
  app.addEventListener('input', (e) => {
    const t = current();
    if (!t || e.target.id !== 'tripNotiz') return;
    t.notiz = e.target.value;
    save();
  });

  const actions = {
    home: () => go({ page: 'home' }),
    new: () => { draft = newDraft(); go({ page: 'form' }); },
    open: (el) => openTrip(data.trips.find((t) => t.id === el.dataset.id)),
    own: () => go({ page: 'own' }),
    groups: () => go({ page: 'groups', from: view }),
    leaveGroups: () => { view = view.from; render(); window.scrollTo(0, 0); },
    move: (el) => {
      const ids = groupIds();
      const n = ids.indexOf(el.dataset.id);
      const to = n + Number(el.dataset.by);
      if (to < 0 || to >= ids.length) return;
      [ids[n], ids[to]] = [ids[to], ids[n]];
      data.order = ids;
      save(); render();
    },
    offen: () => { view.nurOffen = !view.nurOffen; render(); },
    groupAdd: () => {
      const name = document.getElementById('groupName').value.trim().slice(0, 40);
      if (!name) return toast('Bitte einen Namen eintippen.');
      const id = 'g' + uid();
      data.order = [id, ...groupIds()];
      data.groups.push({ id, name });
      save(); render();
    },
    groupRemove: (el) => {
      const g = data.groups.find((x) => x.id === el.dataset.id);
      if (!confirm(`Gruppe „${g.name}“ löschen? Ihre Sachen wandern nach „Sonstiges“.`)) return;
      data.groups = data.groups.filter((x) => x !== g);
      [...data.own, ...data.trips.flatMap((t) => t.items)].forEach((i) => { if (i.cat === g.id) i.cat = 'sonst'; });
      save(); render();
    },
    edit: () => { draft = newDraft(current()); go({ page: 'form', id: view.id }); },
    cancel: () => { const t = data.trips.find((x) => x.id === (draft.id || draft.copy)); draft = null; t ? openTrip(t) : go({ page: 'home' }); },
    copy: () => {
      const t = current();
      const tage = L.tripDays(t.from, t.to);
      draft = Object.assign(newDraft(t), { id: undefined, copy: t.id, copyName: t.place, from: L.addDays(today(), 7), to: L.addDays(today(), 6 + tage) });
      go({ page: 'form' });
    },
    bag: (el) => { current().items.find((x) => x.id === view.item).bag = el.dataset.bag; save(); render(); },
    chip: (el) => {
      const { group, key } = el.dataset;
      if (group === 'travel') {
        draft.travel = key;
        el.parentNode.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === el));
      } else {
        const on = !draft[group].includes(key);
        draft[group] = on ? [...draft[group], key] : draft[group].filter((k) => k !== key);
        el.setAttribute('aria-pressed', on);
      }
    },
    search: showPlaces,
    pick: (el) => {
      const p = draft.places[el.dataset.n];
      draft.geo = p;
      draft.place = p.name;
      markAbroad(p);
      document.getElementById('place').value = p.name;
      document.getElementById('results').innerHTML = `<p class="muted small" style="margin-top:6px">📍 ${esc(p.name)}, ${esc(p.region)}</p>`;
    },
    create,
    phase: (el) => { view.phase = el.dataset.phase; render(); },
    mode: (el) => { view.mode = el.dataset.mode; render(); },
    tick: (el) => {
      const i = current().items.find((x) => x.id === el.dataset.id);
      if (view.phase === 'back') { i.back = !i.back; i.left = false; }
      else { i.packed = !i.packed; if (!i.packed) i.back = i.left = false; }
      save(); render();
      const neu = app.querySelector(`[data-act="tick"][data-id="${i.id}"]`);
      if (neu && neu.getAttribute('aria-pressed') === 'true') { neu.classList.add('hit'); if (navigator.vibrate) navigator.vibrate(10); }
    },
    tickGroup: (el) => {
      const all = cats();
      const back = view.phase === 'back';
      const offen = current().items.filter((i) => (all[i.cat] ? i.cat : 'sonst') === el.dataset.group && (back ? i.packed && !i.back && !i.left : !i.packed));
      if (!offen.length) return;
      offen.forEach((i) => { if (back) i.back = true; else i.packed = true; });
      save(); render();
      toast(`${offen.length} abgehakt.`, () => {
        offen.forEach((i) => { if (back) i.back = false; else i.packed = false; });
        save(); render();
      });
    },
    left: (el) => {
      const i = current().items.find((x) => x.id === el.dataset.id);
      i.left = !i.left; i.back = false;
      save(); render();
    },
    item: (el) => { view.item = el.dataset.id; render(); },
    closeItem: () => { view.item = null; render(); },
    step: (el) => {
      const i = current().items.find((x) => x.id === view.item);
      i.qty = Math.min(99, Math.max(1, i.qty + Number(el.dataset.by)));
      save(); render();
    },
    remove: (el) => {
      const t = current();
      const n = t.items.findIndex((x) => x.id === el.dataset.id);
      const [i] = t.items.splice(n, 1);
      const key = i.name.toLowerCase();
      t.removed.push(key);
      save(); render();
      toast(`${i.name} entfernt.`, () => {
        t.items.splice(n, 0, i);
        t.removed = t.removed.filter((r) => r !== key);
        save(); render();
      });
    },
    mic: () => { if (recog) { stopMic(); render(); } else startMic(); },
    parse: () => {
      stopMic();
      pending = pending.concat(L.parseDictation(dictText));
      if (!pending.length) toast('Bitte erst etwas eintippen oder diktieren.');
      dictText = '';
      render();
    },
    drop: (el) => { pending.splice(el.dataset.n, 1); render(); },
    addPending: () => {
      const t = current();
      const back = view.phase === 'back';
      for (const p of pending) {
        const have = t.items.find((i) => i.name.toLowerCase() === p.name.toLowerCase());
        t.removed = t.removed.filter((r) => r !== p.name.toLowerCase());
        // Während des Rückreise-Checks Eingetragenes ist dabei (z. B. Souvenirs)
        if (have) { have.qty = Math.max(have.qty, p.qty); if (back) have.packed = true; }
        else t.items.push(newItem(p, { packed: back }));
      }
      toast(`${pending.length} eingetragen.`);
      pending = [];
      save(); render();
    },
    calendar: () => {
      const t = current();
      giveFile('rueckreise-check.ics', 'text/calendar', L.ics(t));
    },
    // Packliste als Textdatei (Teilen-Dialog auf dem iPhone, sonst Download)
    teilen: () => {
      const t = current();
      const zeilen = t.items.map((i) => `${i.packed ? '[x]' : '[ ]'} ${i.qty > 1 ? i.qty + ' × ' : ''}${i.name}`);
      const kopf = `Packliste: ${t.place} (${fmt(t.from)} – ${fmt(t.to)})`;
      giveFile(`packliste-${t.place.replace(/[^\p{L}\p{N}]+/gu, '-')}.txt`, 'text/plain', [kopf, '', ...zeilen].join('\n'));
    },
    delete: () => {
      const t = current();
      if (!confirm(`Reise „${t.place}“ mit Liste löschen?`)) return;
      data.trips = data.trips.filter((x) => x !== t);
      save(); go({ page: 'home' });
    },
    ownAdd: () => {
      const found = L.parseDictation(document.getElementById('ownText').value);
      const cat = document.getElementById('ownCat').value;
      if (!found.length) return toast('Bitte etwas eintippen.');
      for (const f of found) {
        if (!data.own.some((o) => o.name.toLowerCase() === f.name.toLowerCase())) data.own.push({ name: f.name, cat: cat || f.cat });
      }
      save(); render();
    },
    ownRemove: (el) => { data.own.splice(el.dataset.n, 1); save(); render(); },
    lists: () => go({ page: 'lists' }),
    openList: (el) => go({ page: 'list', id: el.dataset.id }),
    listAdd: () => {
      const name = document.getElementById('listName').value.trim().slice(0, 40);
      if (!name) return toast('Bitte einen Namen eintippen.');
      const have = data.lists.find((l) => l.name.toLowerCase() === name.toLowerCase());
      if (have) return go({ page: 'list', id: have.id });
      const id = 'l' + uid();
      data.lists.push({ id, name, icon: '📋', items: [] });
      save(); go({ page: 'list', id });
    },
    preset: (el) => {
      const p = L.LIST_PRESETS[el.dataset.key];
      const have = data.lists.find((l) => l.name.toLowerCase() === p.name.toLowerCase());
      if (have) return go({ page: 'list', id: have.id });
      const id = 'l' + uid();
      data.lists.push({ id, name: p.name, icon: p.icon, items: L.presetItems(el.dataset.key).map((i) => ({ id: uid(), name: i.name, icon: i.icon, done: false })) });
      save(); go({ page: 'list', id });
    },
    listTick: (el) => {
      const i = listOf().items.find((x) => x.id === el.dataset.id);
      i.done = !i.done;
      save(); render();
    },
    listRemove: (el) => {
      const l = listOf();
      const n = l.items.findIndex((x) => x.id === el.dataset.id);
      const [i] = l.items.splice(n, 1);
      save(); render();
      toast(`${i.name} entfernt.`, () => { l.items.splice(n, 0, i); save(); render(); });
    },
    listReset: () => {
      listOf().items.forEach((i) => { i.done = false; });
      save(); render();
    },
    listAddItems: () => {
      const l = listOf();
      const found = L.parseDictation(document.getElementById('listText').value);
      if (!found.length) return toast('Bitte erst etwas eintippen.');
      for (const f of found) {
        if (!l.items.some((i) => i.name.toLowerCase() === f.name.toLowerCase())) l.items.push({ id: uid(), name: f.name, icon: f.icon, done: false });
      }
      save(); render();
    },
    listSuggest: (el) => {
      const l = listOf();
      if (!l.items.some((i) => i.name.toLowerCase() === el.dataset.name.toLowerCase())) l.items.push({ id: uid(), name: el.dataset.name, icon: el.dataset.icon, done: false });
      save(); render();
    },
    listSuggestAll: () => {
      const l = listOf();
      for (const s of L.seasonSuggestions(today(), l.items.map((i) => i.name))) l.items.push({ id: uid(), name: s.name, icon: s.icon, done: false });
      save(); render();
    },
    listDelete: () => {
      const l = listOf();
      if (!confirm(`Liste „${l.name}“ löschen?`)) return;
      data.lists = data.lists.filter((x) => x !== l);
      save(); go({ page: 'lists' });
    },
    export: () => giveFile(`vergissmeinnicht-${today()}.json`, 'application/json', JSON.stringify(data, null, 2))
  };

  // Nur gültige Sicherungen annehmen; alle Felder neu aufbauen
  const clean = (d) => {
    const str = (s) => String(s == null ? '' : s).slice(0, 200);
    const date = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Datum'); return s; };
    const keys = (a, o) => (Array.isArray(a) ? a : []).filter((k) => Object.hasOwn(o, k));
    const groups = (d.groups || []).filter((g) => /^g[a-z0-9]+$/.test(g.id)).map((g) => ({ id: g.id, name: str(g.name).slice(0, 40) }));
    const known = [...Object.keys(L.CATS), ...groups.map((g) => g.id)];
    const group = (c) => c === 'schuhe' ? 'kleidung' : known.includes(c) ? c : 'sonst';
    return {
      groups, order: (d.order || []).filter((k) => known.includes(k)),
      lists: (d.lists || []).filter((l) => l && l.name).map((l) => ({
        id: uid(), name: str(l.name).slice(0, 40), icon: str(l.icon).slice(0, 8) || '📋',
        items: (l.items || []).map((i) => ({ id: uid(), name: str(i.name), icon: str(i.icon).slice(0, 8) || L.iconFor(str(i.name)), done: !!i.done })).filter((i) => i.name)
      })),
      own: (d.own || []).map((o) => ({ name: str(o.name), cat: group(o.cat) })),
      trips: d.trips.map((t) => ({
        id: uid(), place: str(t.place), from: date(t.from), to: date(t.to),
        geo: t.geo ? { name: str(t.geo.name), region: str(t.geo.region), lat: Number(t.geo.lat), lon: Number(t.geo.lon) } : null,
        types: keys(t.types, L.TYPES), extras: keys(t.extras, L.EXTRAS), travel: Object.hasOwn(L.TRAVEL, t.travel) ? t.travel : 'auto',
        weather: null, removed: (t.removed || []).map(str),
        ...(t.notiz ? { notiz: String(t.notiz).slice(0, 2000) } : {}),
        ...(t.haus ? { haus: Object.fromEntries(HAUS.map((_, i) => [i, !!t.haus[i]])) } : {}),
        ...(t.limit ? { limit: Object.fromEntries(['koffer', 'hand'].filter((k) => Number(t.limit[k]) >= 0).map((k) => [k, Math.min(200, Number(t.limit[k]))])) } : {}),
        items: t.items.map((i) => {
          const cat = group(i.cat);
          return { id: uid(), name: str(i.name), cat, icon: L.iconFor(str(i.name), cat), qty: Math.min(99, Math.max(1, parseInt(i.qty, 10) || 1)), packed: !!i.packed, back: !!i.back, left: !!i.left, ...(Number(i.g) > 0 ? { g: Math.min(100000, Math.round(Number(i.g))) } : {}), ...(['koffer', 'hand', 'an'].includes(i.bag) ? { bag: i.bag } : {}) };
        })
      }))
    };
  };

  app.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el) actions[el.dataset.act](el);
  });
  app.addEventListener('input', (e) => {
    if (e.target.id === 'dict') dictText = e.target.value;
    if (e.target.id === 'place' && draft) { draft.geo = null; document.getElementById('results').innerHTML = ''; }
    if (e.target.id === 'from' && draft) {
      const to = document.getElementById('to');
      if (e.target.value && to.value < e.target.value) to.value = L.addDays(e.target.value, 7);
    }
  });
  app.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'place') { e.preventDefault(); showPlaces(); }
    if (e.key === 'Enter' && e.target.id === 'groupName') { e.preventDefault(); actions.groupAdd(); }
    if (e.key === 'Enter' && e.target.id === 'listName') { e.preventDefault(); actions.listAdd(); }
  });
  // Bearbeiten-Fenster: Tippen daneben oder Esc schließt
  app.addEventListener('click', (e) => { if (e.target.classList && e.target.classList.contains('overlay') && view.item) actions.closeItem(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && view.item) actions.closeItem(); });
  // Gruppen mit dem Finger ziehen: die Nachbarn rücken um die gezogene Zeile herum
  app.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.handle');
    if (!handle) return;
    e.preventDefault();
    const row = handle.parentNode;
    const mid = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
    const moveTo = (ev) => {
      while (row.previousElementSibling && ev.clientY < mid(row.previousElementSibling)) row.after(row.previousElementSibling);
      while (row.nextElementSibling && ev.clientY > mid(row.nextElementSibling)) row.before(row.nextElementSibling);
    };
    const end = () => {
      removeEventListener('pointermove', moveTo);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      data.order = [...row.parentNode.children].map((li) => li.dataset.groupId);
      save(); render();
    };
    row.classList.add('dragging');
    addEventListener('pointermove', moveTo);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  });
  app.addEventListener('toggle', (e) => { if (e.target.classList.contains('gewicht')) view.gewicht = e.target.open; if (e.target.classList.contains('haus')) view.hausOffen = e.target.open; }, true);
  app.addEventListener('change', async (e) => {
    if (e.target.id === 'itemG') {
      const i = current().items.find((x) => x.id === view.item);
      const g = Math.round(Number(e.target.value));
      if (g > 0) i.g = Math.min(100000, g); else delete i.g;
      save(); // neu gezeichnet wird beim Schließen, sonst ginge der Tipp auf „Fertig“ verloren
    }
    if (e.target.dataset.limit) {
      const t = current();
      t.limit = Object.assign(limitVon(t), { [e.target.dataset.limit]: Math.min(200, Math.max(0, Number(e.target.value) || 0)) });
      save(); render();
    }
    if (e.target.id === 'itemCat') {
      current().items.find((x) => x.id === view.item).cat = e.target.value;
      save(); render();
    }
    if (e.target.dataset.pending !== undefined) {
      const p = pending[e.target.dataset.pending];
      p.cat = e.target.value;
      p.icon = L.iconFor(p.name, p.cat);
      render();
    }
    if (e.target.id === 'import' && e.target.files[0]) {
      try {
        const next = clean(JSON.parse(await e.target.files[0].text()));
        if (!confirm(`Sicherung mit ${next.trips.length} Reisen laden? Der jetzige Stand wird ersetzt.`)) return;
        data = next;
        save(); render();
        toast('Sicherung geladen.');
      } catch (err) { toast('Das ist keine gültige Sicherung.'); }
    }
  });

  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

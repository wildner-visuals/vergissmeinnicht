(() => {
  'use strict';
  const L = globalThis.Logic;
  const KEY = 'vergissmeinnicht.v1'; // alle Apps teilen sich dieselbe Adresse, daher eigener Schlüssel
  const app = document.getElementById('app');

  const load = () => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.trips)) return { trips: d.trips, own: d.own || [] };
    } catch (e) { /* leerer Start */ }
    return { trips: [], own: [] };
  };
  let data = load();
  let view = { page: 'home' };
  let draft = null;      // Formular für neue oder geänderte Reise
  let pending = [];      // erkannte, noch nicht übernommene Sachen
  let dictText = '';
  let recog = null;

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { toast('Speichern ging nicht. Bitte eine Sicherung exportieren.'); }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const fmt = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', o || { day: '2-digit', month: '2-digit', year: 'numeric' });
  const current = () => data.trips.find((t) => t.id === view.id);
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
    if (today() >= L.addDays(t.to, -1) && taken.length) {
      const n = taken.filter((i) => i.back || i.left).length;
      return { done: n, all: taken.length, text: `${n} von ${taken.length} wieder drin` };
    }
    return { done: taken.length, all: t.items.length, text: `${taken.length} von ${t.items.length} gepackt` };
  };

  const chips = (group, options, selected) => `<div class="chips">${Object.entries(options).map(([k, v]) =>
    `<button type="button" class="chip" data-act="chip" data-group="${group}" data-key="${k}" aria-pressed="${selected.includes(k)}">${v}</button>`).join('')}</div>`;

  const catOptions = (sel) => Object.entries(L.CATS).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v[0]} ${v[1]}</option>`).join('');

  const pages = {
    home() {
      const list = [...data.trips].sort((a, b) => (a.to < today()) - (b.to < today()) || a.from.localeCompare(b.from));
      return `<header class="home"><img src="icons/icon-192.png" alt=""><h1>Vergissmeinnicht</h1><p class="muted">Gut packen. Alles wieder mit heim.</p></header>
        <button class="btn" data-act="new">＋ Neue Reise</button>
        ${list.length ? '<h2>Meine Reisen</h2>' : ''}
        ${list.map((t) => { const s = status(t); return `<button class="card trip" data-act="open" data-id="${t.id}">
          <b>${esc(t.place)}</b><span class="muted small">${fmt(t.from)} – ${fmt(t.to)}${t.to < today() ? ' · vorbei' : ''} · ${s.text}</span>
          <div class="bar"><i style="width:${s.all ? s.done / s.all * 100 : 0}%"></i></div></button>`; }).join('')}
        <button class="btn ghost" data-act="own">⭐ Meine Stammsachen (${data.own.length})</button>
        <h2>Sicherung</h2>
        <div class="row"><button class="btn ghost" data-act="export">Exportieren</button><label class="btn ghost" style="margin:12px 0 0">Importieren<input type="file" accept="application/json,.json" id="import" hidden></label></div>
        <p class="muted small" style="margin-top:14px">Deine Listen bleiben auf diesem Gerät. Für das Wetter gehen nur Ort und Zeitraum an Open-Meteo.</p>`;
    },

    form() {
      const d = draft;
      return `<button class="back" data-act="cancel">‹ Zurück</button><h1>${d.id ? 'Reise ändern' : 'Wohin geht’s?'}</h1>
        <label for="place">Reiseziel</label>
        <div class="row"><input id="place" class="grow" value="${esc(d.place)}" placeholder="z. B. Porto" autocomplete="off" enterkeyhint="search"><button class="btn fit" data-act="search">Suchen</button></div>
        <div class="results" id="results">${d.geo ? `<p class="muted small" style="margin-top:6px">📍 ${esc(d.geo.name)}, ${esc(d.geo.region)}</p>` : ''}</div>
        <div class="row"><div class="grow"><label for="from">Von</label><input type="date" id="from" value="${d.from}"></div>
        <div class="grow"><label for="to">Bis (Rückreise)</label><input type="date" id="to" value="${d.to}"></div></div>
        <label>Was für ein Urlaub? <span class="muted small">Mehrfach möglich</span></label>${chips('types', L.TYPES, d.types)}
        <label>Anreise</label>${chips('travel', L.TRAVEL, [d.travel])}
        <label>Außerdem</label>${chips('extras', L.EXTRAS, d.extras)}
        <button class="btn" data-act="create">${d.id ? 'Speichern' : 'Vorschläge erstellen'}</button>`;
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
        : `<div class="card muted small">${t.geo ? 'Wetter noch nicht geladen (Netz nötig).' : 'Kein Ort ausgewählt, daher kein Wetter. Über „Reise ändern“ nachholen.'}</div>`;
      const remind = !back && today() >= L.addDays(t.to, -1) && today() <= t.to;

      const render1 = (i) => {
        const on = back ? i.back : i.packed;
        const cls = `${on ? 'on' : ''} ${back && i.left ? 'left' : ''}`;
        const label = `${i.qty > 1 ? i.qty + ' × ' : ''}${esc(i.name)}`;
        if (view.mode === 'case') return `<button class="tile ${cls}" data-act="tick" data-id="${i.id}" aria-pressed="${on}"><span>${i.icon}</span>${label}</button>`;
        return `<li class="item ${cls}"><button class="tick" data-act="tick" data-id="${i.id}" aria-pressed="${on}"><span class="box">${on ? '✓' : ''}</span><span>${i.icon}</span><span class="name">${label}</span></button>
          ${back ? `<button class="side" data-act="left" data-id="${i.id}" aria-pressed="${i.left}">${i.left ? 'doch mit' : 'bleibt da'}</button>`
            : `<button class="side" data-act="qty" data-id="${i.id}" aria-label="Anzahl von ${esc(i.name)} ändern">${i.qty}×</button><button class="side" data-act="remove" data-id="${i.id}" aria-label="${esc(i.name)} entfernen">✕</button>`}</li>`;
      };

      // Beim Rückreise-Check steht das Kamerazeug oben (erste Kategorie)
      const groups = Object.entries(L.CATS).map(([k, [icon, title]]) => {
        const g = items.filter((i) => (L.CATS[i.cat] ? i.cat : 'sonst') === k);
        if (!g.length) return '';
        const n = g.filter((i) => back ? i.back || i.left : i.packed).length;
        const body = view.mode === 'case' ? `<div class="grid">${g.map(render1).join('')}</div>` : `<ul class="list">${g.map(render1).join('')}</ul>`;
        return `<h2>${icon} ${title} · ${n}/${g.length}</h2>${body}`;
      }).join('');

      return `<button class="back" data-act="home">‹ Alle Reisen</button>
        <h1>${esc(t.place)}</h1><p class="muted">${fmt(t.from)} – ${fmt(t.to)} · ${L.tripDays(t.from, t.to)} Tage</p>
        ${remind ? '<button class="banner btn" data-act="phase" data-phase="back" style="background:var(--yellow);color:#17213a">🌙 Letzte Nacht? Jetzt gegenchecken, besonders das Kamerazeug.</button>' : ''}
        ${weather}
        <div class="seg"><button data-act="phase" data-phase="pack" aria-pressed="${!back}">🧳 Packen</button><button data-act="phase" data-phase="back" aria-pressed="${back}">🏠 Rückreise</button></div>
        <div class="seg"><button data-act="mode" data-mode="list" aria-pressed="${view.mode !== 'case'}">Liste</button><button data-act="mode" data-mode="case" aria-pressed="${view.mode === 'case'}">Koffer-Ansicht</button></div>
        <div class="card ${items.length && done === items.length ? 'done-all' : ''}">${items.length && done === items.length
          ? (back ? '🎉 Alles wieder dabei. Gute Heimreise!' : '🎉 Alles gepackt. Gute Reise!')
          : back && !items.length ? 'Noch nichts als gepackt abgehakt. Erst unter „Packen“ abhaken, was mitkommt.'
          : `<b>${done} von ${items.length}</b> ${back ? 'wieder drin' : 'gepackt'}`}
          <div class="bar"><i style="width:${items.length ? done / items.length * 100 : 0}%"></i></div></div>
        ${view.mode === 'case' ? `<div class="suitcase">${groups}</div>` : groups}

        <div class="add"><h2>Selbst eintragen oder diktieren</h2>
          <textarea id="dict" rows="2" placeholder="z. B. Stativ, drei T-Shirts und Nackenkissen">${esc(dictText)}</textarea>
          <div class="row"><button class="btn ghost mic" data-act="mic" aria-pressed="${!!recog}">${recog ? '⏹️ Stopp' : '🎤 Diktieren'}</button><button class="btn" data-act="parse">Übernehmen</button></div>
          ${pending.length ? `<div class="card"><b>Erkannt – bitte prüfen</b><ul class="preview">${pending.map((p, n) => `<li><span>${p.icon}</span><span class="grow name">${p.qty > 1 ? p.qty + ' × ' : ''}${esc(p.name)}</span>
            <select data-pending="${n}" aria-label="Kategorie" style="width:150px">${catOptions(p.cat)}</select><button class="side" data-act="drop" data-n="${n}" aria-label="Verwerfen">✕</button></li>`).join('')}</ul>
            <button class="btn" data-act="addPending">${pending.length} hinzufügen</button></div>` : ''}
        </div>
        <button class="btn ghost" data-act="calendar">⏰ Erinnerung für den letzten Abend in den Kalender</button>
        <button class="btn ghost" data-act="edit">✏️ Reise ändern</button>
        <button class="btn danger" data-act="delete">Reise löschen</button>`;
    },

    own() {
      return `<button class="back" data-act="home">‹ Zurück</button><h1>⭐ Stammsachen</h1>
        <p class="muted">Was immer mitkommt, zum Beispiel deine eigene Kameraausrüstung. Wird bei jeder neuen Reise vorgeschlagen.</p>
        <label for="ownText">Neue Sachen (mehrere mit Komma)</label>
        <textarea id="ownText" rows="2" placeholder="z. B. Weitwinkel-Objektiv, Gimbal"></textarea>
        <label for="ownCat">Kategorie</label><select id="ownCat"><option value="">Automatisch</option>${catOptions('')}</select>
        <button class="btn" data-act="ownAdd">Hinzufügen</button>
        ${data.own.length ? `<h2>Gemerkt</h2><ul class="list">${data.own.map((o, n) => `<li class="item"><span class="tick"><span>${L.iconFor(o.name, o.cat)}</span><span class="name">${esc(o.name)}</span></span><button class="side" data-act="ownRemove" data-n="${n}" aria-label="${esc(o.name)} entfernen">✕</button></li>`).join('')}</ul>` : ''}`;
    }
  };

  const render = () => { app.innerHTML = pages[view.page](); };
  const go = (v) => { stopMic(); pending = []; dictText = ''; view = v; render(); window.scrollTo(0, 0); };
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
    if (!t) { t = { id: uid(), items: [], removed: [], weather: null }; data.trips.push(t); }
    Object.assign(t, { place: d.place, geo: d.geo, from: d.from, to: d.to, types: d.types, extras: d.extras, travel: d.travel });
    if (changed) t.weather = null;
    if (changed && t.geo) {
      try { t.weather = await fetchWeather(t.geo, t.from, t.to); } catch (e) { /* später erneut */ }
    }
    applySuggestions(t);
    save();
    if (draft !== d) return;
    draft = null;
    openTrip(t);
  };

  const newDraft = (t) => t
    ? { id: t.id, place: t.place, geo: t.geo, from: t.from, to: t.to, types: [...t.types], extras: [...t.extras], travel: t.travel }
    : { place: '', geo: null, from: L.addDays(today(), 7), to: L.addDays(today(), 14), types: [], extras: [], travel: 'auto' };

  const actions = {
    home: () => go({ page: 'home' }),
    new: () => { draft = newDraft(); go({ page: 'form' }); },
    open: (el) => openTrip(data.trips.find((t) => t.id === el.dataset.id)),
    own: () => go({ page: 'own' }),
    edit: () => { draft = newDraft(current()); go({ page: 'form', id: view.id }); },
    cancel: () => { const t = data.trips.find((x) => x.id === draft.id); draft = null; t ? openTrip(t) : go({ page: 'home' }); },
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
    },
    left: (el) => {
      const i = current().items.find((x) => x.id === el.dataset.id);
      i.left = !i.left; i.back = false;
      save(); render();
    },
    qty: (el) => {
      const i = current().items.find((x) => x.id === el.dataset.id);
      const n = parseInt(prompt(`Wie viele: ${i.name}?`, i.qty), 10);
      if (n >= 1 && n <= 99) { i.qty = n; save(); render(); }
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
    export: () => giveFile(`vergissmeinnicht-${today()}.json`, 'application/json', JSON.stringify(data, null, 2))
  };

  // Nur gültige Sicherungen annehmen; alle Felder neu aufbauen
  const clean = (d) => {
    const str = (s) => String(s == null ? '' : s).slice(0, 200);
    const date = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Datum'); return s; };
    const keys = (a, o) => (Array.isArray(a) ? a : []).filter((k) => Object.hasOwn(o, k));
    return {
      own: (d.own || []).map((o) => ({ name: str(o.name), cat: Object.hasOwn(L.CATS, o.cat) ? o.cat : 'sonst' })),
      trips: d.trips.map((t) => ({
        id: uid(), place: str(t.place), from: date(t.from), to: date(t.to),
        geo: t.geo ? { name: str(t.geo.name), region: str(t.geo.region), lat: Number(t.geo.lat), lon: Number(t.geo.lon) } : null,
        types: keys(t.types, L.TYPES), extras: keys(t.extras, L.EXTRAS), travel: Object.hasOwn(L.TRAVEL, t.travel) ? t.travel : 'auto',
        weather: null, removed: (t.removed || []).map(str),
        items: t.items.map((i) => {
          const cat = Object.hasOwn(L.CATS, i.cat) ? i.cat : 'sonst';
          return { id: uid(), name: str(i.name), cat, icon: L.iconFor(str(i.name), cat), qty: Math.min(99, Math.max(1, parseInt(i.qty, 10) || 1)), packed: !!i.packed, back: !!i.back, left: !!i.left };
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
  app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'place') { e.preventDefault(); showPlaces(); } });
  app.addEventListener('change', async (e) => {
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

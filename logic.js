/* Reine Logik ohne Oberfläche: Vorschläge, Diktat, Wetter, Kalender. */
(() => {
  'use strict';

  // Reihenfolge hier = Standard-Reihenfolge der Gruppen
  const CATS = {
    doku: ['🪪', 'Dokumente & Geld'],
    kleidung: ['👕', 'Anziehsachen'],
    bad: ['🧴', 'Hygiene & Gesundheit'],
    tech: ['🔌', 'Elektronik'],
    foto: ['📷', 'Kamera'],
    angeln: ['🎣', 'Angelzeug'],
    sport: ['🏄', 'Sport'],
    camping: ['⛺', 'Camping & Outdoor'],
    sonst: ['🎒', 'Sonstiges']
  };

  const TYPES = {
    relax: '🏖️ Relaxen', hotel: '🏨 Hotel', stadt: '🏙️ Städtetrip', aktiv: '🥾 Aktiv & Wandern',
    wasser: '🤿 Wasser', surf: '🏄 Surfen', rad: '🚴 Radfahren', klettern: '🧗 Klettern',
    ski: '⛷️ Ski & Snowboard', angeln: '🎣 Angeln', camping: '⛺ Camping', kreuzfahrt: '🛳️ Kreuzfahrt',
    roadtrip: '🚐 Roadtrip', festival: '🎪 Festival', business: '💼 Beruflich'
  };

  const EXTRAS = { foto: '📷 Foto & Video', drohne: '🚁 Drohne', laptop: '💻 Laptop', ausland: '🌍 Ausland' };
  const TRAVEL = { auto: '🚗 Auto', flug: '✈️ Flug', bahn: '🚆 Bahn', schiff: '⛴️ Schiff', rad: '🚲 Rad' };

  // 'Emoji Name' oder 'Emoji Name*n' (n = eins je n Tage, 1* = pro Tag plus eins, höchstens 10)
  const parse = (cat, list) => list.map((s) => {
    const [head, per] = s.split('*');
    const i = head.indexOf(' ');
    return { icon: head.slice(0, i), name: head.slice(i + 1), cat, per: per ? Number(per) : 0 };
  });
  const set = (o) => Object.entries(o).flatMap(([cat, list]) => parse(cat, list));

  const BASE = set({
    doku: ['🪪 Ausweis', '💳 Bankkarte', '💶 Bargeld', '🏥 Krankenkassenkarte', '🔑 Schlüssel'],
    tech: ['📱 Handy', '🔌 Ladekabel', '🔋 Powerbank', '🎧 Kopfhörer'],
    kleidung: ['🩲 Unterhosen*1', '🧦 Socken*1', '👕 T-Shirts*1.5', '👖 Hosen*4', '🧥 Pullover*5', '😴 Schlafsachen', '🧺 Wäschebeutel', '👟 Bequeme Schuhe'],
    bad: ['🪥 Zahnbürste', '🦷 Zahnpasta', '🧴 Duschgel & Shampoo', '🌸 Deo', '💊 Medikamente', '🩹 Pflaster']
  });

  const BY_TYPE = {
    relax: set({ kleidung: ['🩳 Badesachen', '🩳 Kurze Hose', '🩴 Badelatschen'], sonst: ['🏖️ Strandtuch', '📚 Buch', '🕶️ Sonnenbrille'] }),
    hotel: set({ kleidung: ['👔 Schickes Outfit'], sonst: ['📄 Buchungsbestätigung'] }),
    stadt: set({ sonst: ['🎒 Tagesrucksack', '💧 Trinkflasche'], kleidung: ['👟 Eingelaufene Laufschuhe'] }),
    aktiv: set({ kleidung: ['🥾 Wanderschuhe', '🧦 Wandersocken*3', '👚 Funktionsshirts*3'], sonst: ['🎒 Tagesrucksack', '💧 Trinkflasche'], sport: ['🗺️ Karte oder Offline-Navigation', '🔦 Stirnlampe'] }),
    wasser: set({ kleidung: ['🩳 Badesachen'], sport: ['🤿 Schnorchel & Maske', '👝 Wasserdichter Beutel'], sonst: ['🏖️ Mikrofaser-Handtuch'] }),
    surf: set({ sport: ['🏄 Surfbrett', '🤿 Neoprenanzug', '🧴 Surfwachs', '🔗 Leash', '🔧 Finnen & Schlüssel'], kleidung: ['🩳 Badesachen', '👕 Lycra-Shirt'], sonst: ['🏖️ Poncho-Handtuch'] }),
    rad: set({ sport: ['🚲 Fahrrad', '⛑️ Fahrradhelm', '🧤 Radhandschuhe', '🔧 Flickzeug & Multitool', '💨 Luftpumpe', '🛞 Ersatzschlauch', '💡 Fahrradlicht', '🔒 Schloss'], kleidung: ['🩳 Radhosen*3', '👕 Radtrikots*3'], sonst: ['💧 Trinkflasche'] }),
    klettern: set({ sport: ['🧗 Klettergurt', '👟 Kletterschuhe', '⛑️ Kletterhelm', '🪢 Seil', '🔗 Karabiner & Sicherung', '🤍 Chalkbag'] }),
    ski: set({ sport: ['🎿 Ski oder Snowboard', '🥾 Skischuhe', '⛑️ Skihelm', '🥽 Skibrille', '🎫 Skipass'], kleidung: ['🧥 Skijacke', '👖 Skihose', '🩳 Skiunterwäsche*3', '🧦 Skisocken*3', '🧤 Handschuhe', '🧣 Schal oder Schlauchtuch'] }),
    angeln: set({ angeln: ['🎣 Angelruten', '🧵 Rollen & Schnur', '🪝 Haken & Köder', '🧰 Angelkoffer', '🥅 Kescher', '🔪 Anglermesser & Zange', '🪑 Angelstuhl'], doku: ['🪪 Angelschein & Erlaubniskarte'], kleidung: ['🥾 Gummistiefel'] }),
    camping: set({ camping: ['⛺ Zelt', '🛌 Schlafsack', '🛏️ Isomatte', '🔥 Kocher & Gas', '🍳 Topf & Besteck', '🔪 Taschenmesser', '🔦 Stirnlampe', '🧨 Feuerzeug'], sonst: ['🗑️ Müllbeutel', '🧻 Toilettenpapier'] }),
    kreuzfahrt: set({ doku: ['🎫 Schiffstickets'], kleidung: ['🤵 Abendgarderobe', '🩳 Badesachen'], bad: ['💊 Mittel gegen Seekrankheit'] }),
    roadtrip: set({ doku: ['🚘 Führerschein', '📄 Fahrzeugschein'], tech: ['🔌 Auto-Ladegerät', '📱 Handyhalterung'], sonst: ['🍫 Snacks', '💧 Trinkflasche'] }),
    festival: set({ doku: ['🎫 Ticket'], camping: ['⛺ Zelt', '🛌 Schlafsack', '🛏️ Isomatte'], bad: ['👂 Ohrstöpsel', '🧻 Feuchttücher'], sonst: ['🌂 Regencape'] }),
    business: set({ kleidung: ['👔 Hemden*1.5', '🤵 Anzug oder Blazer', '👞 Schicke Schuhe'], tech: ['💻 Laptop', '🔌 Laptop-Ladegerät'], sonst: ['📓 Unterlagen'] })
  };

  const BY_EXTRA = {
    foto: set({ foto: ['📷 Kamera', '🔭 Objektive', '🔋 Kamera-Akkus', '🔌 Akku-Ladegerät', '💾 SD-Karten', '📐 Stativ', '🎙️ Mikrofon', '🕶️ ND-Filter', '🧽 Reinigungstuch', '📹 Action-Cam', '🔩 Action-Cam-Halterungen', '💽 SSD oder Festplatte', '🔌 Kartenleser'] }),
    drohne: set({ foto: ['🚁 Drohne', '🎮 Drohnen-Fernsteuerung', '🔋 Drohnen-Akkus', '🔌 Drohnen-Ladegerät', '🌀 Ersatz-Propeller', '📄 Drohnen-Nachweis & Versicherung', '💾 SD-Karten'] }),
    laptop: set({ tech: ['💻 Laptop', '🔌 Laptop-Ladegerät'] }),
    ausland: set({ doku: ['🛂 Reisepass oder Ausweis (Ausland)', '🌍 Auslandskrankenversicherung', '💳 Kreditkarte'], tech: ['🔌 Reiseadapter'] })
  };

  const BY_TRAVEL = {
    flug: set({ doku: ['🎫 Flugtickets & Bordkarte'], bad: ['👝 Flüssigkeiten-Beutel'], sonst: ['🛌 Nackenkissen'] }),
    bahn: set({ doku: ['🎫 Zugticket'] }),
    auto: set({ doku: ['🚘 Führerschein'] }),
    schiff: set({ doku: ['🎫 Fährticket'] }),
    rad: []
  };

  const WEATHER = {
    heiss: set({ bad: ['🧴 Sonnencreme', '🦟 Mückenschutz'], kleidung: ['🩳 Kurze Hose', '🧢 Cap oder Sonnenhut'], sonst: ['🕶️ Sonnenbrille', '💧 Trinkflasche'] }),
    mild: set({ kleidung: ['🧥 Leichte Jacke'] }),
    kalt: set({ kleidung: ['🧥 Winterjacke', '🧣 Schal', '🧤 Handschuhe', '🧶 Mütze', '🩳 Lange Unterwäsche*3', '🥾 Warme Schuhe'], bad: ['💄 Lippenpflege'] }),
    regen: set({ kleidung: ['🧥 Regenjacke'], sonst: ['☂️ Regenschirm'] })
  };

  const CATALOG = [BASE, ...Object.values(BY_TYPE), ...Object.values(BY_EXTRA), ...Object.values(BY_TRAVEL), ...Object.values(WEATHER)].flat();

  const norm = (s) => s.trim().toLowerCase();
  const KNOWN = new Map();
  CATALOG.forEach((i) => KNOWN.has(norm(i.name)) || KNOWN.set(norm(i.name), i));

  const utc = (d) => Date.parse(d + 'T00:00:00Z');
  const addDays = (d, n) => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10);
  const tripDays = (from, to) => Math.max(1, Math.round((utc(to) - utc(from)) / 864e5) + 1);

  const qtyFor = (per, days) => {
    if (!per) return 1;
    return Math.min(per === 1 ? 10 : 7, Math.max(1, Math.ceil(days / per) + (per === 1 ? 1 : 0)));
  };

  const weatherKeys = (w) => {
    if (!w) return [];
    const k = [];
    if (w.tmax >= 22) k.push('heiss');
    if (w.tmin < 14 && w.tmin >= 5) k.push('mild');
    if (w.tmin < 5 || w.snow) k.push('kalt');
    if (w.rainDays > 0) k.push('regen');
    return k;
  };

  // trip: {from,to,types,extras,travel}; weather: summarize() oder null; own: Stammsachen
  const suggest = (trip, weather, own) => {
    const days = tripDays(trip.from, trip.to);
    const lists = [
      ...(own || []).map((o) => [{ icon: iconFor(o.name, o.cat), name: o.name, cat: o.cat, per: 0 }]),
      BASE,
      ...(trip.types || []).map((t) => BY_TYPE[t] || []),
      ...(trip.extras || []).map((t) => BY_EXTRA[t] || []),
      BY_TRAVEL[trip.travel] || [],
      ...weatherKeys(weather).map((k) => WEATHER[k])
    ];
    const seen = new Set();
    return lists.flat().filter((i) => !seen.has(norm(i.name)) && seen.add(norm(i.name)))
      .map((i) => ({ icon: i.icon, name: i.name, cat: i.cat, qty: qtyFor(i.per, days) }));
  };

  // Gespeicherte Gruppen-Reihenfolge auf die vorhandenen Gruppen anwenden; Neues kommt ans Ende
  const sortGroups = (order, ids) => [...new Set([...(order || []).filter((k) => ids.includes(k)), ...ids])];

  const iconFor = (name, cat) => (KNOWN.get(norm(name)) || {}).icon || (CATS[cat] || CATS.sonst)[0];
  const catFor = (name) => (KNOWN.get(norm(name)) || {}).cat || 'sonst';

  // Grobe Gewichte in Gramm je Stück (Schätzung, jede Sache lässt sich überschreiben)
  const GRAMM = {
    'ausweis': 10, 'bankkarte': 5, 'kreditkarte': 5, 'krankenkassenkarte': 5, 'bargeld': 50, 'schlüssel': 80, 'reisepass oder ausweis (ausland)': 40, 'führerschein': 5, 'fahrzeugschein': 10,
    'handy': 200, 'ladekabel': 100, 'powerbank': 350, 'kopfhörer': 150, 'laptop': 1600, 'laptop-ladegerät': 350, 'reiseadapter': 150, 'auto-ladegerät': 60, 'handyhalterung': 120,
    'unterhosen': 60, 'socken': 60, 't-shirts': 170, 'hosen': 600, 'pullover': 500, 'schlafsachen': 350, 'wäschebeutel': 50, 'bequeme schuhe': 800, 'eingelaufene laufschuhe': 700, 'badesachen': 200, 'kurze hose': 300, 'badelatschen': 400,
    'schickes outfit': 900, 'hemden': 250, 'anzug oder blazer': 1300, 'schicke schuhe': 900, 'abendgarderobe': 1100, 'leichte jacke': 500, 'regenjacke': 400, 'winterjacke': 1300, 'schal': 200, 'handschuhe': 120, 'mütze': 80, 'lange unterwäsche': 200, 'warme schuhe': 1200,
    'wanderschuhe': 1200, 'wandersocken': 90, 'funktionsshirts': 150, 'skijacke': 1200, 'skihose': 900, 'skiunterwäsche': 220, 'skisocken': 110, 'gummistiefel': 1500, 'radhosen': 180, 'radtrikots': 160, 'lycra-shirt': 200, 'cap oder sonnenhut': 90,
    'zahnbürste': 20, 'zahnpasta': 100, 'duschgel & shampoo': 500, 'deo': 100, 'medikamente': 100, 'pflaster': 20, 'sonnencreme': 250, 'mückenschutz': 120, 'lippenpflege': 10, 'flüssigkeiten-beutel': 600, 'mittel gegen seekrankheit': 20, 'ohrstöpsel': 10, 'feuchttücher': 250,
    'kamera': 700, 'objektive': 600, 'kamera-akkus': 150, 'akku-ladegerät': 150, 'sd-karten': 10, 'stativ': 1500, 'mikrofon': 150, 'nd-filter': 100, 'reinigungstuch': 10, 'action-cam': 160, 'action-cam-halterungen': 250, 'ssd oder festplatte': 100, 'kartenleser': 40,
    'drohne': 800, 'drohnen-fernsteuerung': 400, 'drohnen-akkus': 400, 'drohnen-ladegerät': 250, 'ersatz-propeller': 20,
    'strandtuch': 500, 'mikrofaser-handtuch': 250, 'poncho-handtuch': 900, 'buch': 350, 'sonnenbrille': 60, 'tagesrucksack': 700, 'trinkflasche': 250, 'nackenkissen': 300, 'regenschirm': 350, 'regencape': 150, 'snacks': 400, 'unterlagen': 400,
    'zelt': 3000, 'schlafsack': 1200, 'isomatte': 600, 'kocher & gas': 700, 'topf & besteck': 600, 'taschenmesser': 100, 'stirnlampe': 100, 'feuerzeug': 20, 'müllbeutel': 60, 'toilettenpapier': 120,
    'surfbrett': 3500, 'neoprenanzug': 2200, 'surfwachs': 90, 'leash': 250, 'finnen & schlüssel': 350, 'schnorchel & maske': 600, 'wasserdichter beutel': 200,
    'klettergurt': 400, 'kletterschuhe': 500, 'kletterhelm': 300, 'seil': 3800, 'karabiner & sicherung': 900, 'chalkbag': 200, 'ski oder snowboard': 6000, 'skischuhe': 3500, 'skihelm': 500, 'skibrille': 200,
    'fahrrad': 13000, 'fahrradhelm': 300, 'radhandschuhe': 60, 'flickzeug & multitool': 300, 'luftpumpe': 200, 'ersatzschlauch': 150, 'fahrradlicht': 100, 'schloss': 1000,
    'angelruten': 900, 'rollen & schnur': 600, 'haken & köder': 400, 'angelkoffer': 2500, 'kescher': 800, 'anglermesser & zange': 300, 'angelstuhl': 3000
  };
  const JE_GRUPPE = { doku: 20, kleidung: 300, bad: 120, tech: 200, foto: 250, angeln: 500, sport: 500, camping: 500, sonst: 250 };
  const gramm = (i) => (i.g > 0 ? i.g : GRAMM[norm(i.name)] || JE_GRUPPE[i.cat] || 250);
  // Beim Flug: Wertsachen, Dokumente und Akkus gehören ins Handgepäck
  const HAND = new Set(['doku', 'tech', 'foto']);
  const tasche = (i, travel) => (travel !== 'flug' ? 'koffer' : i.bag || (HAND.has(i.cat) && norm(i.name) !== 'stativ' ? 'hand' : 'koffer'));
  const gewicht = (trip) => trip.items.reduce((s, i) => { s[tasche(i, trip.travel)] += gramm(i) * i.qty; return s; }, { koffer: 0, hand: 0, an: 0 });

  const NUMBERS = { ein: 1, eine: 1, einen: 1, einmal: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12 };
  const FILLER = /^(ich (habe|hab|nehme|brauche|packe)( noch)?|noch|auch|dann|dazu|außerdem|und|mein|meine|meinen|der|die|das|den)\s+/i;

  const entry = (raw, qty) => {
    const known = KNOWN.get(norm(raw));
    const name = known ? known.name : raw.charAt(0).toUpperCase() + raw.slice(1);
    return { name, qty, cat: catFor(name), icon: iconFor(name, catFor(name)) };
  };

  // Aus einem gesprochenen oder getippten Satz einzelne Sachen machen
  const parseDictation = (text) => String(text)
    .split(/[,;\n]|\.(?:\s|$)|(?:^|\s)(?:und|sowie|außerdem|dann)(?=\s|$)/i)
    .flatMap((chunk) => {
      let s = chunk.trim().replace(/[.!?]+$/, '');
      let prev;
      do { prev = s; s = s.replace(FILLER, ''); } while (s !== prev);
      if (!s) return [];
      let qty = 1;
      const m = s.match(/^(\d{1,2}|[a-zäöü]+)\s*(?:x|mal)?\s+(.+)$/i);
      if (m && (/^\d/.test(m[1]) || NUMBERS[norm(m[1])])) {
        qty = Number(m[1]) || NUMBERS[norm(m[1])] || 1;
        s = m[2].replace(FILLER, '');
      }
      // Diktat ohne Kommas: nur trennen, wenn jedes Wort eine bekannte Sache ist
      const words = s.split(/\s+/);
      if (words.length > 1 && words.every((w) => KNOWN.has(norm(w)))) return words.map((w) => entry(w, 1));
      return [entry(s, qty)];
    });

  const avg = (a) => { const v = a.filter((x) => typeof x === 'number'); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };

  // Open-Meteo "daily" zu einer Kurzfassung
  const summarize = (d) => {
    if (!d || !d.time) return null;
    const tmax = avg(d.temperature_2m_max || []);
    const tmin = avg(d.temperature_2m_min || []);
    if (tmax === null || tmin === null) return null;
    const days = d.time.map((date, i) => ({
      date,
      max: d.temperature_2m_max[i],
      min: d.temperature_2m_min[i],
      rain: (d.precipitation_sum || [])[i] || 0,
      snow: (d.snowfall_sum || [])[i] || 0,
      code: (d.weather_code || [])[i]
    })).filter((x) => typeof x.max === 'number');
    return {
      tmax: Math.round(tmax), tmin: Math.round(tmin),
      rainDays: days.filter((x) => x.rain >= 1).length,
      total: days.length,
      snow: days.some((x) => x.snow > 0),
      days
    };
  };

  const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

  // Kalendereintrag für den Abend vor der Rückreise, 20 Uhr Ortszeit
  const ics = (trip) => {
    const day = addDays(trip.to, -1).replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vergissmeinnicht//DE', 'BEGIN:VEVENT',
      `UID:${trip.id}@vergissmeinnicht`, `DTSTAMP:${day}T000000Z`, `DTSTART:${day}T200000`, 'DURATION:PT30M',
      `SUMMARY:${icsText('Vergissmeinnicht: Rückreise-Check ' + trip.place)}`,
      `DESCRIPTION:${icsText('Alles wieder einpacken und abhaken.')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:Rückreise-Check', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  };

  // Alltagslisten: fertige Vorlagen, dauerhaft gespeichert, unabhängig von Reisen
  const LIST_PRESETS = {
    schule: { name: 'Schule', icon: '🎒', items: ['👛 Portemonnaie', '🎧 Kopfhörer', '🔋 Powerbank', '🔌 Ladekabel', '📱 iPad', '✏️ Stifte & Federmappe', '📓 Hefte & Bücher', '🔑 Schlüssel'] },
    arbeit: { name: 'Arbeit', icon: '💼', items: ['💻 Laptop', '🔌 Ladekabel', '👛 Portemonnaie', '🔑 Schlüssel', '🪪 Ausweis', '🎧 Kopfhörer', '🥪 Brotdose', '🔋 Powerbank'] },
    einkaufen: { name: 'Einkaufen', icon: '🛍️', items: ['👛 Portemonnaie', '📱 Handy', '🛍️ Einkaufstasche', '📝 Einkaufszettel', '🔑 Schlüssel'] },
    ausflug: { name: 'Tagesausflug', icon: '🧺', items: ['💧 Trinkflasche', '🧴 Sonnencreme', '🍎 Snacks', '🪪 Ausweis', '👛 Portemonnaie', '📱 Handy', '🔋 Powerbank', '🧥 Jacke', '🧻 Taschentücher'] },
    sport: { name: 'Sport', icon: '🏃', items: ['👟 Sportschuhe', '👕 Sportkleidung', '🧦 Socken', '🧺 Handtuch', '🧴 Duschgel', '💧 Trinkflasche', '🎧 Kopfhörer', '🔑 Schlüssel'] }
  };

  // Jahreszeiten-Vorschläge: nur Vorschläge, die man mit einem Tipp übernimmt
  const SEASONS = {
    winter: { name: 'Winter', items: ['🧤 Handschuhe', '🧶 Mütze', '🧣 Schal', '💄 Lippenpflege', '🧴 Handcreme'] },
    fruehling: { name: 'Frühling', items: ['🧥 Regenjacke', '☂️ Regenschirm', '🕶️ Sonnenbrille', '🤧 Taschentücher', '💊 Allergiemittel'] },
    sommer: { name: 'Sommer', items: ['🧴 Sonnencreme', '🕶️ Sonnenbrille', '🧢 Cap oder Sonnenhut', '💧 Trinkflasche', '🦟 Mückenschutz'] },
    herbst: { name: 'Herbst', items: ['🧴 Handcreme', '🧥 Regenjacke', '☂️ Regenschirm', '🧣 Schal', '🧤 Handschuhe'] }
  };

  const splitIcon = (s) => { const i = s.indexOf(' '); return { icon: s.slice(0, i), name: s.slice(i + 1) }; };
  const presetItems = (key) => LIST_PRESETS[key].items.map(splitIcon);
  // date: 'JJJJ-MM-TT'; Dez bis Feb ist Winter
  const seasonOf = (date) => { const m = Number(date.slice(5, 7)); return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'fruehling' : m <= 8 ? 'sommer' : 'herbst'; };
  const seasonSuggestions = (date, have) => {
    const names = new Set((have || []).map(norm));
    return SEASONS[seasonOf(date)].items.map(splitIcon).filter((i) => !names.has(norm(i.name)));
  };

  const Logic = { gramm, tasche, gewicht, CATS, TYPES, EXTRAS, TRAVEL, suggest, parseDictation, summarize, sortGroups, iconFor, catFor, tripDays, addDays, ics, LIST_PRESETS, SEASONS, presetItems, seasonOf, seasonSuggestions };
  globalThis.Logic = Logic;
})();

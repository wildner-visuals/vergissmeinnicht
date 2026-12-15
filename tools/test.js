// Ausführen im App-Ordner:
// /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc logic.js tools/test.js
let fails = 0;
const ok = (c, name) => { if (!c) { fails++; print('FEHLER: ' + name); } };
const L = globalThis.Logic;
const names = (a) => a.map((i) => i.name);
const trip = (o) => Object.assign({ from: '2027-07-01', to: '2027-07-07', types: [], extras: [], travel: 'auto' }, o);

ok(L.tripDays('2027-07-01', '2027-07-07') === 7, 'Tage');
ok(L.tripDays('2027-03-27', '2027-03-29') === 3, 'Tage über Zeitumstellung');
let s = L.suggest(trip({ types: ['surf'] }), null, []);
ok(names(s).includes('Neoprenanzug'), 'Surfen');
ok(names(s).includes('Zahnbürste'), 'Basis');
ok(s.find((i) => i.name === 'Unterhosen').qty === 8, 'Menge Tage + 1');
ok(L.suggest(trip({ to: '2027-07-30' }), null, []).find((i) => i.name === 'Unterhosen').qty === 10, 'Menge gedeckelt');
ok(new Set(names(s)).size === s.length, 'keine Doppelten');
s = L.suggest(trip({ extras: ['foto', 'drohne'] }), null, []);
ok(names(s).includes('Kamera') && names(s).includes('Drohne') && names(s).includes('SD-Karten'), 'Kamera');
s = L.suggest(trip({}), { tmax: 30, tmin: 20, rainDays: 0, snow: false }, []);
ok(names(s).includes('Sonnencreme') && !names(s).includes('Winterjacke'), 'heiß');
s = L.suggest(trip({}), { tmax: 2, tmin: -6, rainDays: 4, snow: true }, []);
ok(names(s).includes('Winterjacke') && names(s).includes('Regenjacke'), 'kalt und nass');
ok(!names(L.suggest(trip({}), null, [])).includes('Reisepass oder Ausweis (Ausland)'), 'kein Ausland');
s = L.suggest(trip({}), null, [{ name: 'Nackenkissen', cat: 'sonst' }, { name: 'zahnbürste', cat: 'bad' }]);
ok(names(s).includes('Nackenkissen'), 'Stammsachen');
ok(s.filter((i) => i.name.toLowerCase() === 'zahnbürste').length === 1, 'Stammsache nicht doppelt');

let p = L.parseDictation('Zahnbürste, drei T-Shirts und 2 Handtücher. Außerdem mein Nackenkissen');
ok(JSON.stringify(p.map((i) => [i.name, i.qty])) === JSON.stringify([['Zahnbürste', 1], ['T-Shirts', 3], ['Handtücher', 2], ['Nackenkissen', 1]]), 'Diktat: ' + JSON.stringify(p));
p = L.parseDictation('Zahnbürste Sonnencreme Kamera');
ok(p.length === 3 && p[2].cat === 'foto', 'Diktat ohne Kommas: ' + JSON.stringify(p));
p = L.parseDictation('rote Mütze von Oma');
ok(p.length === 1 && p[0].name === 'Rote Mütze von Oma', 'Wortgruppe bleibt: ' + JSON.stringify(p));
ok(L.parseDictation('  ,  und ').length === 0, 'leer');

const w = L.summarize({ time: ['2027-07-01', '2027-07-02'], temperature_2m_max: [20, 24], temperature_2m_min: [10, 12], precipitation_sum: [0, 5], snowfall_sum: [0, 0], weather_code: [0, 61] });
ok(w.tmax === 22 && w.tmin === 11 && w.rainDays === 1 && !w.snow && w.days.length === 2, 'Wetter-Zusammenfassung');
ok(L.summarize({ time: ['2027-07-01'], temperature_2m_max: [null], temperature_2m_min: [null], precipitation_sum: [null] }) === null, 'Wetter ohne Werte');

ok(L.addDays('2027-03-01', -1) === '2027-02-28', 'Vortag');
const ics = L.ics({ id: 'x', place: 'Porto, Portugal', to: '2027-07-07' });
ok(ics.includes('DTSTART:20270706T200000') && ics.includes('BEGIN:VALARM') && ics.includes('Porto\\, Portugal'), 'Kalender');

s = L.suggest(trip({ types: ['angeln'] }), null, []);
ok(s.find((i) => i.name === 'Angelruten').cat === 'angeln', 'Angeln');
ok(L.suggest(trip({ types: Object.keys(L.TYPES) }), { tmax: 25, tmin: 0, rainDays: 1, snow: true }, []).every((i) => L.CATS[i.cat]), 'alle Gruppen bekannt');
ok(JSON.stringify(L.sortGroups(['c', 'weg', 'a'], ['a', 'b', 'c'])) === '["c","a","b"]', 'Gruppen-Reihenfolge');
ok(!ics.includes('Kamera'), 'Kalender neutral');

// Alltagslisten
const pn = (k) => L.presetItems(k).map((i) => i.name);
ok(['Portemonnaie', 'Kopfhörer', 'Powerbank', 'Ladekabel', 'iPad'].every((n) => pn('schule').includes(n)), 'Vorlage Schule');
ok(pn('einkaufen').includes('Portemonnaie'), 'Vorlage Einkaufen');
ok(Object.keys(L.LIST_PRESETS).every((k) => L.presetItems(k).every((i) => i.icon && i.name)), 'Vorlagen mit Symbol und Name');
ok(L.seasonOf('2027-10-05') === 'herbst' && L.seasonOf('2027-12-24') === 'winter' && L.seasonOf('2027-02-10') === 'winter', 'Jahreszeit Herbst/Winter');
ok(L.seasonOf('2027-04-01') === 'fruehling' && L.seasonOf('2027-07-01') === 'sommer' && L.seasonOf('2027-11-30') === 'herbst', 'Jahreszeit Rest');
const herbst = L.seasonSuggestions('2027-10-05', []).map((i) => i.name);
ok(herbst.includes('Handcreme') && herbst.includes('Regenjacke'), 'Herbst-Vorschläge');
ok(!L.seasonSuggestions('2027-10-05', ['handcreme']).some((i) => i.name === 'Handcreme'), 'Herbst ohne Doppelte');

print(fails ? fails + ' Fehler' : 'Alle Tests bestanden');

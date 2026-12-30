/** Saved cruises, the rules for a valid cruise, statistics and spreadsheet files. */
const Store = (() => {
    'use strict';

    const KEY = 'histacruise_demo_v1';
    const DAY = 86400000;
    const CABINS = ['Interior', 'Ocean View', 'Balcony', 'Suite', 'Haven/Luxury Suite', 'Studio (Solo)'];
    let ref = null, data = null;

    // ---- Dates are plain YYYY-MM-DD text, so time zones can't shift them. ----
    const toDay = iso => Date.parse(iso + 'T00:00:00Z') / DAY;
    const fromDay = n => new Date(n * DAY).toISOString().slice(0, 10);
    const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
    const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDay(s)) && fromDay(toDay(s)) === s;

    const nights = c => toDay(c.end) - toDay(c.start);
    const status = c => toDay(c.start) > today() ? 'planned' : toDay(c.end) <= today() ? 'sailed' : 'sailing';
    const nightsSoFar = c => ({ planned: 0, sailed: nights(c), sailing: today() - toDay(c.start) })[status(c)];

    function samples() {
        const soon = today() + 75;
        return {
            cruises: [
                { id: 1, start: '2023-12-09', end: '2023-12-16', line: 'Royal Caribbean', ship: 'Symphony of the Seas', region: 'Caribbean', cabin: 'Balcony', cost: 2199, rating: 5, ports: ['Port of Miami', 'Nassau Cruise Port', 'Cozumel Pier', 'Port of Miami'], notes: 'Holiday cruise with a show every night.' },
                { id: 2, start: '2024-03-15', end: '2024-03-22', line: 'Norwegian Cruise Line', ship: 'Norwegian Escape', region: 'Bahamas', cabin: 'Ocean View', cost: 1499, rating: 4, ports: ['Port Canaveral', 'Nassau Cruise Port', 'Port Canaveral'], notes: 'The water slides were the highlight.' },
                { id: 3, start: '2024-09-07', end: '2024-09-14', line: 'Carnival Cruise Line', ship: 'Carnival Celebration', region: 'Caribbean', cabin: 'Balcony', cost: 1799, rating: 4, ports: ['Port of Miami', 'Cozumel Pier', 'Costa Maya', 'Port of Miami'], notes: 'Lots of places to eat.' },
                { id: 4, start: '2025-09-06', end: '2025-09-16', line: 'Celebrity Cruises', ship: 'Celebrity Edge', region: 'Mediterranean', cabin: 'Balcony', cost: 3850, rating: 5, ports: ['Barcelona Cruise Port', 'Civitavecchia Port', 'Naples Cruise Terminal', 'Santorini Cruise Anchorage', 'Piraeus Cruise Terminal'], notes: 'Barcelona to Athens, one way.' },
                { id: 5, start: '2026-06-07', end: '2026-06-14', line: 'Norwegian Cruise Line', ship: 'Norwegian Bliss', region: 'Alaska', cabin: 'Ocean View', cost: 2480, rating: 5, ports: ['Port of Seattle', 'Juneau Cruise Terminal', 'Skagway Cruise Terminal', 'Ketchikan Cruise Terminal', 'Port of Seattle'], notes: 'Whales on the second morning.' },
                { id: 6, start: fromDay(soon), end: fromDay(soon + 7), line: 'Norwegian Cruise Line', ship: 'Norwegian Viva', region: 'Caribbean', cabin: 'Balcony', cost: 2100, rating: null, ports: ['San Juan Cruise Terminal', 'Philipsburg Cruise Terminal', 'Castries Cruise Terminal', 'Bridgetown Cruise Terminal', 'San Juan Cruise Terminal'], notes: '' }
            ],
            budgets: { 2026: 3000 },
            posts: [
                { id: 1, who: 'Cruise Explorer', text: 'Seven nights on Symphony of the Seas and I am already planning the next one. The surf simulator was a highlight.', share: 'Symphony of the Seas, Caribbean, 7 nights', counts: { '❤️': 4, '😍': 2, '🤩': 1 }, mine: null, comments: [{ who: 'Ocean Wanderer', text: 'Symphony is on my list! How was the food?' }] },
                { id: 2, who: 'Ocean Wanderer', text: 'The Mediterranean on Celebrity Edge was on another level. The rooftop garden is unreal.', share: 'Celebrity Edge, Mediterranean, 13 nights', counts: { '❤️': 6, '😮': 3 }, mine: null, comments: [] }
            ]
        };
    }

    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; } };

    async function init() {
        ref = await (await fetch('data/reference.json')).json();
        try { data = JSON.parse(localStorage.getItem(KEY)); } catch { data = null; }
        if (!data || !Array.isArray(data.cruises) || !Array.isArray(data.posts)) data = samples();
        // Drop anything a hand-edited or damaged save could have broken.
        data.cruises = data.cruises.filter(c => c && !check(c).length);
        data.budgets = data.budgets || {};
    }

    const reset = () => { data = samples(); save(); };
    const port = name => { const p = ref.ports.find(x => x[0] === name); return p && { name: p[0], city: p[1], country: p[2], lat: p[3], lon: p[4] }; };

    /** The same limits as the Python app, plus round trips keep their return port. */
    function check(c) {
        const e = [];
        if (!isDate(c.start) || !isDate(c.end)) e.push('Enter a start date and an end date.');
        else {
            const n = nights(c);
            if (n < 1) e.push('The end date must be after the start date.');
            if (n > 180) e.push('A cruise can be up to 180 nights.');
            if (toDay(c.start) > today() + 730) e.push('The start date can be up to 2 years from now.');
            if (c.start < '1950-01-01') e.push('The start date is too far in the past.');
        }
        if (!ref.lines.includes(c.line)) e.push('Choose a cruise line.');
        else if (!(ref.ships[c.line] || []).includes(c.ship)) e.push(`Choose a ship that belongs to ${c.line}.`);
        if (!ref.regions.includes(c.region)) e.push('Choose a region.');
        if (c.cabin && !CABINS.includes(c.cabin)) e.push('Choose a cabin type from the list.');
        if (c.cost !== null && !(typeof c.cost === 'number' && c.cost >= 0 && c.cost <= 100000)) e.push('The cost must be between $0 and $100,000.');
        if (c.rating !== null && ![1, 2, 3, 4, 5].includes(c.rating)) e.push('The rating must be from 1 to 5.');
        if (typeof c.notes !== 'string' || c.notes.length > 5000) e.push('Notes can be up to 5,000 characters.');
        if (!Array.isArray(c.ports) || c.ports.length > 40 || c.ports.some(p => !port(p))) e.push('Choose ports from the list.');
        else if (c.ports.some((p, i) => i && p === c.ports[i - 1])) e.push('The same port is listed twice in a row.');
        return e;
    }

    const all = () => data.cruises.slice().sort((a, b) => b.start.localeCompare(a.start));
    const get = id => data.cruises.find(c => c.id === id);
    const nextId = list => list.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    function put(c) {
        const i = data.cruises.findIndex(x => x.id === c.id);
        if (i < 0) { c.id = nextId(data.cruises); data.cruises.push(c); } else data.cruises[i] = c;
        save();
        return c.id;
    }
    const remove = id => { data.cruises = data.cruises.filter(c => c.id !== id); save(); };

    /** Planned cruises never count toward what has been sailed or spent. */
    function stats() {
        const done = all().filter(c => status(c) !== 'planned');
        const sum = (list, f) => list.reduce((t, c) => t + f(c), 0);
        const priced = done.filter(c => c.cost !== null);
        const group = (list, key, f) => {
            const m = new Map();
            list.forEach(c => m.set(key(c), (m.get(key(c)) || []).concat(c)));
            return [...m].map(([k, v]) => [k, f(v)]);
        };
        const perNight = list => sum(list, c => c.cost) / sum(list, nights);
        return {
            done, priced,
            nights: sum(done, nightsSoFar),
            spent: sum(priced, c => c.cost),
            perNight: priced.length ? perNight(priced) : null,
            ports: new Set(done.flatMap(c => c.ports)).size,
            ships: new Set(done.map(c => c.ship)).size,
            regions: new Set(done.map(c => c.region)).size,
            longest: Math.max(0, ...done.map(nightsSoFar)),
            byYear: group(priced, c => c.start.slice(0, 4), v => sum(v, c => c.cost)).sort((a, b) => a[0].localeCompare(b[0])),
            byLine: group(priced, c => c.line, perNight).sort((a, b) => b[1] - a[1]),
            byRegion: group(done, c => c.region, v => sum(v, nightsSoFar)).sort((a, b) => b[1] - a[1]),
            byCabin: group(priced.filter(c => c.cabin), c => c.cabin, perNight).sort((a, b) => b[1] - a[1])
        };
    }

    function badges() {
        const s = stats();
        return [
            ['First Voyage', 'Complete a cruise', s.done.length, 1], ['Sea Legs', 'Complete 5 cruises', s.done.length, 5],
            ['Admiral', 'Complete 15 cruises', s.done.length, 15], ['Week at Sea', 'Sail for 7 nights in a row', s.longest, 7],
            ['Month at Sea', 'Spend 30 nights at sea', s.nights, 30], ['Century Sailor', 'Spend 100 nights at sea', s.nights, 100],
            ['Ship Hopper', 'Sail on 3 ships', s.ships, 3], ['Globe Trotter', 'Visit 3 regions', s.regions, 3],
            ['World Explorer', 'Visit 5 regions', s.regions, 5]
        ].map(([name, how, have, need]) => ({ name, how, have, need, earned: have >= need }));
    }

    /** Estimates from the most similar past cruises, widening the match until there is one. */
    function estimate(region, cabin, n) {
        const p = stats().priced;
        const tries = [
            ['the same region and cabin type', p.filter(c => c.region === region && c.cabin === cabin)],
            ['the same region', p.filter(c => c.region === region)],
            ['the same cabin type', p.filter(c => c.cabin === cabin)],
            ['any region and cabin type', p]
        ];
        const [basis, list] = tries.find(t => t[1].length) || [];
        if (!list) return null;
        const rates = list.map(c => c.cost / nights(c));
        const total = list.reduce((t, c) => t + c.cost, 0) / list.reduce((t, c) => t + nights(c), 0);
        return { basis, list, mid: total * n, low: Math.min(...rates) * n, high: Math.max(...rates) * n };
    }

    // ---- Spreadsheet files (CSV) ----
    const COLS = ['start', 'end', 'line', 'ship', 'region', 'cabin', 'cost', 'rating', 'ports', 'notes'];
    function toCsv() {
        const cell = v => {
            let s = v === null || v === undefined ? '' : String(v);
            if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stops a spreadsheet from running notes as a formula
            return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        };
        return [COLS.join(',')].concat(all().map(c => COLS.map(k => cell(k === 'ports' ? c.ports.join(' > ') : c[k])).join(','))).join('\r\n');
    }
    function parseCsv(text) {
        const rows = [[]]; let s = '', q = false;
        text = text.replace(/^\uFEFF/, '');
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (q) { if (ch === '"') { if (text[i + 1] === '"') { s += '"'; i++; } else q = false; } else s += ch; }
            else if (ch === '"') q = true;
            else if (ch === ',') { rows[rows.length - 1].push(s); s = ''; }
            else if (ch === '\n') { rows[rows.length - 1].push(s); s = ''; rows.push([]); }
            else if (ch !== '\r') s += ch;
        }
        rows[rows.length - 1].push(s);
        return rows.filter(r => r.some(v => v.trim()));
    }
    /** Accepts 2024-03-15 and 3/15/2024, the way Excel often saves dates. */
    function readDate(s) {
        const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : s;
    }
    function fromCsv(text) {
        const rows = parseCsv(text), head = (rows.shift() || []).map(h => h.trim().toLowerCase());
        const missing = ['start', 'end', 'line', 'ship', 'region'].filter(k => !head.includes(k));
        if (missing.length) return { added: 0, skipped: 0, problems: [`The file needs these columns: ${missing.join(', ')}. Export your cruises to see an example.`] };
        const out = { added: 0, skipped: 0, problems: [] };
        rows.slice(0, 500).forEach((r, i) => {
            const v = k => (r[head.indexOf(k)] || '').trim();
            const num = k => v(k) === '' ? null : Number(v(k).replace(/[$,]/g, ''));
            const c = {
                id: 0, start: readDate(v('start')), end: readDate(v('end')), line: v('line'), ship: v('ship'), region: v('region'), cabin: v('cabin'),
                cost: num('cost'), rating: num('rating'), notes: v('notes').replace(/^'(?=[=+\-@])/, ''),
                ports: v('ports') ? v('ports').split('>').map(p => p.trim()).filter(Boolean) : []
            };
            const e = check(c);
            if (e.length) out.problems.push(`Row ${i + 2}: ${e[0]}`);
            else if (data.cruises.some(x => x.start === c.start && x.ship === c.ship)) out.skipped++;
            else { c.id = nextId(data.cruises); data.cruises.push(c); out.added++; }
        });
        if (rows.length > 500) out.problems.push('Only the first 500 rows were read.');
        save();
        return out;
    }

    return {
        init, reset, save, check, all, get, put, remove, stats, badges, estimate, toCsv, fromCsv, port, nights, status, nightsSoFar, nextId, toDay, today, CABINS,
        get ref() { return ref; }, get budgets() { return data.budgets; }, get posts() { return data.posts; }
    };
})();

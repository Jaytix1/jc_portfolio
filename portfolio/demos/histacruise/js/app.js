/** Pages of the Histacruise browser demo. */
(() => {
    'use strict';

    const main = document.getElementById('main'), $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const money = n => '$' + Math.round(n).toLocaleString('en-US');
    const miles = km => (Math.round(km * .5399568 / 10) * 10).toLocaleString('en-US');
    const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
    const fmt = (iso, o = { month: 'short', day: 'numeric', year: 'numeric' }) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
    const options = (list, chosen, first) => (first ? `<option value="">${esc(first)}</option>` : '') + list.map(v => `<option${v === chosen ? ' selected' : ''}>${esc(v)}</option>`).join('');
    const stars = n => n ? `<span class="stars" role="img" aria-label="${n} out of 5 stars">${'★'.repeat(n)}</span>` : '';
    const reactions = [['❤️', 'Heart'], ['😍', 'Love'], ['😂', 'Funny'], ['😮', 'Wow'], ['🤩', 'Jealous']];

    let toastTimer, map = null, draft = null;
    function toast(text) {
        clearTimeout(toastTimer);
        $('#toast').textContent = text;
        toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 4500);
    }
    const page = (title, lead, body) => { main.innerHTML = `<div class="page"><div class="wrap"><h1>${esc(title)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}${body}</div></div>`; };

    // ---- The ship: one lit window for each night ----
    function ship(done) {
        const total = done.reduce((t, c) => t + Store.nightsSoFar(c), 0), per = Math.max(1, Math.ceil(total / 60));
        const lit = [];
        done.slice().reverse().forEach((c, n) => { for (let i = 0; i < Store.nightsSoFar(c); i++) lit.push([c, n]); });
        const seats = [
            ...Array.from({ length: 22 }, (_, i) => [78 + i * 35, 156]), ...Array.from({ length: 20 }, (_, i) => [112 + i * 32, 102]), ...Array.from({ length: 18 }, (_, i) => [146 + i * 28, 48])];
        const windows = seats.map(([x, y], i) => {
            const night = lit[i * per], tone = night && (night[1] % 2 ? '#FF7A1A' : '#FFB21A');
            return `<rect${night ? ` class="lit" style="animation-delay:${i * 22}ms"` : ''} x="${x}" y="${y}" width="20" height="22" rx="5" fill="${tone || '#24427F'}">${night ? `<title>${esc(night[0].ship)}, ${esc(fmt(night[0].start, { month: 'short', year: 'numeric' }))}</title>` : ''}</rect>`;
        }).join('');
        return { per, svg: `<svg class="ship" viewBox="-10 -60 1090 470" role="img" aria-label="A cruise ship with ${plural(Math.ceil(total / per), 'lit window')}">
            <path d="M250 38h84l-14-88h-54z" fill="#F56A0A"/><path d="M261-18h65l-6-32h-54z" fill="#0A2A66"/><path d="M400 38h84l-14-88h-54z" fill="#F56A0A"/><path d="M411-18h65l-6-32h-54z" fill="#0A2A66"/>
            <path d="M120 36H660q46 0 74 48H100z" fill="#fff"/><path d="M84 90H770q44 0 72 48H64z" fill="#fff"/><path d="M40 144H866q44 0 76 48H20z" fill="#fff"/>
            <path d="M-10 198H1070Q1010 330 900 410H40Q-6 320-10 198z" fill="#0A2A66"/><path d="M-10 198H1070q-8 18-17 34H-8z" fill="#F56A0A"/>
            ${Array.from({ length: 14 }, (_, i) => `<circle cx="${60 + i * 62}" cy="264" r="9" fill="#7FA6EE"/>`).join('')}${windows}</svg>` };
    }
    const waves = '<svg class="waves" viewBox="0 0 1440 76" preserveAspectRatio="none" aria-hidden="true"><path fill="#1B74E8" d="M0 22q90-26 180 0t180 0 180 0 180 0 180 0 180 0 180 0 180 0v54H0z"/><path fill="#fff" d="M0 52q120 22 240 0t240 0 240 0 240 0 240 0 240 0v24H0z"/></svg>';

    // ---- My cruises ----
    const card = c => {
        const s = Store.status(c), when = s === 'planned' ? `Sails in ${plural(Store.toDay(c.start) - Store.today(), 'day')}` : s === 'sailing' ? 'Sailing now' : '';
        return `<li><a class="card ${s === 'planned' ? 'planned' : ''}" href="#/cruise/${c.id}"><h3>${esc(c.ship)}</h3><p>${esc(c.line)}, ${esc(c.region)}</p>
            <div class="row"><span>${fmt(c.start, { month: 'short', year: 'numeric' })}, ${plural(Store.nights(c), 'night')}</span><span>${c.cost === null ? '' : money(c.cost)}</span></div><div class="foot">${when || stars(c.rating) || 'Not rated yet'}</div></a></li>`;
    };
    function cruises() {
        const list = Store.all(), s = Store.stats(), hull = ship(s.done);
        const next = list.filter(c => Store.status(c) === 'planned').pop();
        main.innerHTML = `<div class="sky"><div class="wrap"><div class="copy"><h1>${plural(s.nights, 'night')} <br>on board</h1>
            <p>${s.nights ? hull.per === 1 ? 'One lit window for every night at sea.' : `One lit window for every ${hull.per} nights at sea.` : 'Add a cruise and the windows light up.'}</p>
            ${next ? `<a class="next" href="#/cruise/${next.id}">${esc(next.ship)} sails in ${plural(Store.toDay(next.start) - Store.today(), 'day')}</a>` : ''}</div></div>${hull.svg}${waves}</div>
            <div class="page" style="padding-top:20px"><div class="wrap"><h2>My cruises</h2>
            <div class="bar"><label class="grow">Search <input type="search" id="q" placeholder="Ship, port or note"></label><label>Region <select id="region">${options([...new Set(list.map(c => c.region))].sort(), '', 'All regions')}</select></label>
            <label>Sort by <select id="sort"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="cost">Highest cost</option><option value="rate">Best rated</option></select></label>
            <div class="end"><button class="btn plain" id="import">Import a file</button><button class="btn plain" id="export">Export to a file</button><input type="file" id="file" accept=".csv,text/csv" hidden></div></div>
            <div id="report"></div><ul class="cards" id="list"></ul></div></div>`;
        const draw = () => {
            const q = $('#q').value.trim().toLowerCase(), r = $('#region').value, by = $('#sort').value;
            const hit = list.filter(c => (!r || c.region === r) && (!q || [c.ship, c.line, c.region, c.notes, ...c.ports.map(p => { const x = Store.port(p); return `${x.name} ${x.city} ${x.country}`; })].join(' ').toLowerCase().includes(q)));
            if (by === 'old') hit.reverse();
            if (by === 'cost') hit.sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1));
            if (by === 'rate') hit.sort((a, b) => (b.rating || 0) - (a.rating || 0));
            $('#list').innerHTML = hit.map(card).join('') || `<li class="empty">${list.length ? 'No cruises match. Try another search or region.' : 'No cruises yet. <a href="#/add">Add your first one</a>.'}</li>`;
        };
        ['#q', '#region', '#sort'].forEach(id => $(id).addEventListener('input', draw));
        $('#export').onclick = () => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob(['\uFEFF' + Store.toCsv()], { type: 'text/csv' }));
            a.download = 'histacruise-cruises.csv'; a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            toast('Saved histacruise-cruises.csv. It opens in Excel or Google Sheets.');
        };
        $('#import').onclick = () => $('#file').click();
        $('#file').onchange = async e => {
            const f = e.target.files[0]; if (!f) return;
            const r = f.size > 1e6 ? { added: 0, skipped: 0, problems: ['That file is larger than 1 MB.'] } : Store.fromCsv(await f.text());
            cruises();
            if (r.problems.length) $('#report').innerHTML = `<div class="errors" role="alert"><p>${plural(r.added, 'cruise')} added. ${plural(r.problems.length, 'problem')} found:</p><ul>${r.problems.slice(0, 8).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
            else toast(`${plural(r.added, 'cruise')} added${r.skipped ? `, ${r.skipped} already in your list` : ''}.`);
        };
        draw();
    }

    // ---- Maps ----
    function closeMap() { if (map) { map.remove(); map = null; } }
    /** A canvas that ignores redraws left waiting after its map is closed. */
    const MapCanvas = L.Canvas.extend({ _redraw() { if (this._ctx) L.Canvas.prototype._redraw.call(this); } });
    async function drawMap(box, list, small) {
        let m;
        try {
            await SeaRoute.load();
            if (!box.isConnected) return null;
            m = map = L.map(box, { renderer: new MapCanvas(), attributionControl: false, minZoom: 1, maxZoom: 9, zoomSnap: .5, scrollWheelZoom: !small }).setView([25, -40], 2);
        } catch (e) { box.className = 'empty'; box.textContent = "The map couldn't load. Check your connection and refresh the page."; return null; }
        L.control.attribution({ prefix: false }).addAttribution('Land: Natural Earth. Routes are estimates.').addTo(m);
        [-360, 0, 360].forEach(d => L.geoJSON(SeaRoute.land, { interactive: false, coordsToLatLng: c => L.latLng(c[1], c[0] + d), style: { stroke: true, color: '#9DB6DE', weight: 1, fillColor: '#fff', fillOpacity: 1 } }).addTo(m));
        const seen = new Map(), bounds = L.latLngBounds([]), info = new Map();
        for (const c of list) {
            const r = SeaRoute.route(c.ports.map(Store.port)); info.set(c.id, r);
            const planned = Store.status(c) === 'planned';
            if (r.points.length) L.polyline(r.points, { color: planned ? '#0A2A66' : '#B84300', weight: 3.5, dashArray: planned ? '2 9' : null, lineCap: 'round', lineJoin: 'round', smoothFactor: .5 })
                .bindPopup(`<strong>${esc(c.ship)}</strong><br>${fmt(c.start)}, ${plural(Store.nights(c), 'night')}<br><a href="#/cruise/${c.id}">Open this cruise</a>`).addTo(m);
            r.points.forEach(p => bounds.extend(p));
            r.stops.forEach(s => { bounds.extend(s.at); const k = s.port.name + '|' + Math.round(s.at[1]); seen.set(k, { ...s, on: new Set([...(seen.get(k)?.on || []), c]) }); });
        }
        seen.forEach(s => {
            const dot = L.circleMarker(s.at, { radius: 7, color: '#fff', weight: 2.5, fillColor: '#0E4FC4', fillOpacity: 1 }).addTo(m)
                .bindPopup(`<strong>${esc(s.port.city || s.port.name)}</strong>, ${esc(s.port.country)}<br>${[...s.on].map(c => `<a href="#/cruise/${c.id}">${esc(c.ship)}, ${fmt(c.start, { month: 'short', year: 'numeric' })}</a>`).join('<br>')}`);
            if (small) dot.bindTooltip(esc(s.port.city || s.port.name), { permanent: true, direction: 'right', offset: [6, 0], className: 'port-label' });
        });
        if (bounds.isValid()) m.fitBounds(bounds, { padding: [44, 44], maxZoom: 7, animate: false });
        return { m, info };
    }
    async function mapPage() {
        const all = Store.all().filter(c => c.ports.length);
        page('Everywhere you have sailed', 'Routes follow the sea. Ports far up a river or fjord join with a straight line.', all.length ? `<div class="bar"><label>Show <select id="which"><option value="">All cruises</option>${all.map(c => `<option value="${c.id}">${esc(c.ship)}, ${fmt(c.start, { month: 'short', year: 'numeric' })}</option>`).join('')}</select></label></div>
            <div class="map" id="map"></div><p class="key"><span><i></i>Sailed</span><span><i class="dash"></i>Planned</span><span id="dist" class="soft"></span></p>` : '<div class="empty" style="margin-top:28px"><p>Add ports to a cruise to see it on the map.</p><a class="btn" href="#/add">Add a cruise</a></div>');
        if (!all.length) return;
        const draw = async () => {
            closeMap();
            const id = Number($('#which').value), list = id ? all.filter(c => c.id === id) : all;
            const r = await drawMap($('#map'), list);
            if (r && $('#dist')) $('#dist').textContent = `About ${miles([...r.info.values()].reduce((t, x) => t + x.km, 0))} nautical miles`;
        };
        $('#which').onchange = draw;
        await draw();
    }

    // ---- One cruise ----
    async function detail(id) {
        const c = Store.get(id);
        if (!c) return page('Cruise not found', '', '<p style="margin-top:20px"><a href="#/cruises">Back to my cruises</a></p>');
        const rows = [['Dates', `${fmt(c.start)} to ${fmt(c.end)}`], ['Length', plural(Store.nights(c), 'night')], ['Region', c.region], ['Cabin', c.cabin], ['Cost', c.cost === null ? '' : money(c.cost)], ['Per night', c.cost === null ? '' : money(c.cost / Store.nights(c))]].filter(r => r[1]);
        page(c.ship, c.line, `<div class="two" style="margin-top:28px"><div>${c.ports.length ? '<div class="map small" id="map"></div>' : '<div class="empty">No ports added yet.</div>'}</div>
            <div><dl class="facts">${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}${c.rating ? `<dt>Rating</dt><dd>${stars(c.rating)}</dd>` : ''}<dt hidden id="dt">Distance</dt><dd hidden id="dd"></dd></dl>
            ${c.notes ? `<p class="notes">${esc(c.notes)}</p>` : ''}<ol class="stops">${c.ports.map(p => { const x = Store.port(p); return `<li>${esc(x.city || x.name)}, <span class="soft">${esc(x.country)}</span></li>`; }).join('')}</ol>
            <div class="actions"><a class="btn plain" href="#/edit/${c.id}">Edit</a><button class="btn plain" id="share">Share to community</button><button class="btn danger" id="del">Delete</button></div></div></div>`);
        $('#share').onclick = () => {
            Store.posts.unshift({ id: Store.nextId(Store.posts), who: 'You', text: `Sharing my ${Store.nights(c)}-night cruise on ${c.ship}.`, share: `${c.ship}, ${c.region}, ${plural(Store.nights(c), 'night')}`, counts: {}, mine: null, comments: [] });
            Store.save(); location.hash = '#/community'; toast('Shared to the community page.');
        };
        $('#del').onclick = e => {
            if (e.target.dataset.sure) { Store.remove(c.id); location.hash = '#/cruises'; toast(`${c.ship} deleted.`); }
            else { e.target.dataset.sure = 1; e.target.textContent = 'Delete this cruise for good'; }
        };
        if (c.ports.length) {
            const r = await drawMap($('#map'), [c], true);
            if (r && c.ports.length > 1 && $('#dd')) { $('#dt').hidden = $('#dd').hidden = false; $('#dd').textContent = `About ${miles(r.info.get(c.id).km)} nautical miles`; }
        }
    }

    // ---- Add and edit ----
    function form(id) {
        const old = id ? Store.get(id) : null;
        if (id && !old) return detail(id);
        const c = old ? { ...old } : { start: '', end: '', line: '', ship: '', region: '', cabin: '', cost: null, rating: null, notes: '', ...draft };
        draft = null;
        let ports = (c.ports || []).slice();
        const label = p => `${p[1] && !p[0].includes(p[1]) ? p[1] + ', ' : ''}${p[0]}, ${p[2]}`, byLabel = new Map(Store.ref.ports.map(p => [label(p), p[0]]));
        page(old ? `Edit ${c.ship}` : 'Add a cruise', '', `<form class="big" novalidate><div id="errors"></div><div class="fields">
            <label>Start date <input type="date" name="start" value="${esc(c.start)}" required></label><label>End date <input type="date" name="end" value="${esc(c.end)}" required></label>
            <label>Cruise line <select name="line" required>${options(Store.ref.lines, c.line, 'Choose a line')}</select></label><label>Ship <select name="ship" required></select></label>
            <label>Region <select name="region" required>${options(Store.ref.regions, c.region, 'Choose a region')}</select></label><label>Cabin type (optional) <select name="cabin">${options(Store.CABINS, c.cabin, 'Not set')}</select></label>
            <label>Total cost in dollars (optional) <input type="number" name="cost" min="0" max="100000" step="0.01" inputmode="decimal" value="${c.cost ?? ''}"></label>
            <label>Rating (optional) <select name="rating"><option value="">Not rated</option>${[5, 4, 3, 2, 1].map(n => `<option value="${n}"${c.rating === n ? ' selected' : ''}>${plural(n, 'star')}</option>`).join('')}</select></label>
            <div class="full"><div class="picker"><label>Ports in order (optional) <input id="port" list="ports" placeholder="Start typing a city" autocomplete="off"></label><button type="button" class="btn plain" id="addport">Add port</button></div>
            <datalist id="ports">${[...byLabel.keys()].map(l => `<option value="${esc(l)}">`).join('')}</datalist><ol class="picked"></ol></div>
            <label class="full">Notes (optional) <textarea name="notes" rows="4" maxlength="5000">${esc(c.notes)}</textarea></label></div>
            <div class="actions"><button class="btn">${old ? 'Save changes' : 'Add this cruise'}</button><a class="btn plain" href="${old ? `#/cruise/${id}` : '#/cruises'}">Cancel</a></div></form>`);
        const f = $('form'), ships = () => { f.ship.innerHTML = options((Store.ref.ships[f.line.value] || []).slice().sort(), c.ship, f.line.value ? 'Choose a ship' : 'Choose a line first'); };
        const drawPorts = () => {
            $('.picked').innerHTML = ports.map((p, i) => { const x = Store.port(p); return `<li><span>${i + 1}. ${esc(x.city || x.name)}, ${esc(x.country)}</span><button type="button" data-i="${i}" data-d="-1" aria-label="Move ${esc(x.city)} up"${i ? '' : ' disabled'}>↑</button><button type="button" data-i="${i}" data-d="1" aria-label="Move ${esc(x.city)} down"${i < ports.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-i="${i}" aria-label="Remove ${esc(x.city)}">✕</button></li>`; }).join('');
        };
        const errors = list => { $('#errors').innerHTML = list.length ? `<ul class="errors" role="alert">${list.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''; if (list.length) $('#errors').scrollIntoView({ block: 'center' }); };
        const addPort = () => {
            const v = $('#port').value.trim(); if (!v) return;
            const low = v.toLowerCase(), hits = [...byLabel].filter(([l]) => l.toLowerCase().includes(low));
            const name = byLabel.get(v) || (hits.length === 1 ? hits[0][1] : null);
            if (!name) return toast(hits.length ? 'More than one port matches. Pick one from the list.' : 'No port matches that name.');
            if (ports[ports.length - 1] === name) return toast('That port is already the last stop.');
            ports.push(name); $('#port').value = ''; drawPorts(); $('#port').focus();
        };
        f.line.onchange = () => { c.ship = ''; ships(); };
        $('#addport').onclick = addPort;
        $('#port').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addPort(); } };
        $('.picked').onclick = e => {
            const b = e.target.closest('button'); if (!b) return;
            const i = Number(b.dataset.i), d = Number(b.dataset.d);
            if (d) [ports[i], ports[i + d]] = [ports[i + d], ports[i]]; else ports.splice(i, 1);
            drawPorts();
        };
        f.onsubmit = e => {
            e.preventDefault();
            const v = { id: old ? id : 0, start: f.start.value, end: f.end.value, line: f.line.value, ship: f.ship.value, region: f.region.value, cabin: f.cabin.value, cost: f.cost.value === '' ? null : Number(f.cost.value), rating: f.rating.value ? Number(f.rating.value) : null, notes: f.notes.value.trim(), ports };
            const bad = Store.check(v);
            if (f.cost.validity.badInput) bad.push('The cost must be a number.');
            if (bad.length) return errors(bad);
            const n = Store.put(v);
            location.hash = `#/cruise/${n}`;
            toast(old ? 'Changes saved.' : Store.status(v) === 'planned' ? 'Cruise added. The countdown has started.' : `Cruise added. ${plural(Store.nightsSoFar(v), 'more window')} lit.`);
        };
        ships(); drawPorts();
    }

    // ---- Statistics ----
    const bars = (rows, show) => { const max = Math.max(...rows.map(r => r[1])) || 1; return `<ul class="bars">${rows.map(([k, v]) => `<li><span>${esc(k)}</span><span class="track"><span class="fill" style="width:${(v / max * 70).toFixed(1)}%"></span><b>${show(v)}</b></span></li>`).join('')}</ul>`; };
    function statistics() {
        const s = Store.stats(), list = Store.all();
        if (!s.done.length) return page('Statistics', '', '<div class="empty" style="margin-top:28px"><p>Finish a cruise to see your numbers.</p><a class="btn" href="#/add">Add a cruise</a></div>');
        const skipped = s.done.length - s.priced.length, now = String(new Date().getFullYear());
        const years = [...new Set([now, ...list.map(c => c.start.slice(0, 4)), ...Object.keys(Store.budgets)])].sort().reverse();
        const opts = sel => list.map((c, i) => `<option value="${c.id}"${i === sel ? ' selected' : ''}>${esc(c.ship)}, ${fmt(c.start, { month: 'short', year: 'numeric' })}</option>`).join('');
        page('Statistics', `From ${plural(s.done.length, 'cruise')} you have sailed. Planned cruises aren't counted.`, `
            <div class="tiles"><div><b>${s.nights}</b><span>Nights at sea</span></div><div><b>${money(s.spent)}</b><span>Total spent</span></div>${s.perNight ? `<div><b>${money(s.perNight)}</b><span>Cost per night</span></div>` : ''}<div><b>${s.ships}</b><span>Ships</span></div><div><b>${s.ports}</b><span>Ports</span></div><div><b>${s.regions}</b><span>Regions</span></div></div>
            ${skipped ? `<p class="soft" style="margin-top:14px">${plural(skipped, 'cruise has', 'cruises have')} no cost, so spending leaves ${skipped === 1 ? 'it' : 'them'} out.</p>` : ''}
            <section class="charts">${s.priced.length ? `<section><h2>Spending by year</h2>${bars(s.byYear, money)}</section><section><h2>Cost per night by cruise line</h2>${bars(s.byLine, money)}</section>` : ''}<section><h2>Nights by region</h2>${bars(s.byRegion, String)}</section>${s.byCabin.length ? `<section><h2>Cost per night by cabin</h2>${bars(s.byCabin, money)}</section>` : ''}</section>
            ${list.length > 1 ? `<section><h2>Compare two cruises</h2><div class="pair"><label>First <select id="a">${opts(0)}</select></label><label>Second <select id="b">${opts(1)}</select></label></div><div class="scroll" id="versus"></div></section>` : ''}
            <section class="budget"><h2>Yearly budget</h2><form><label>Year <select id="year">${options(years, now)}</select></label><label>Budget in dollars <input type="number" id="amount" min="0" max="500000" step="1"></label><button class="btn plain">Save budget</button></form><div id="meter"></div></section>
            <section><h2>Badges</h2><ul class="badges">${Store.badges().map(b => `<li class="${b.earned ? '' : 'off'}"><svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="21" fill="${b.earned ? '#0E4FC4' : '#EAF1FD'}" stroke="${b.earned ? '#F56A0A' : '#C6D5EF'}" stroke-width="4"/><path d="M23 11v24M16 17h14M12 27q2 9 11 9t11-9" fill="none" stroke="${b.earned ? '#fff' : '#8FACDE'}" stroke-width="3" stroke-linecap="round"/></svg><div><strong>${b.name}</strong><br>${b.earned ? 'Earned' : `${b.how} (${b.have} of ${b.need})`}</div></li>`).join('')}</ul></section>`);
        const versus = () => {
            const [a, b] = [Store.get(Number($('#a').value)), Store.get(Number($('#b').value))], rate = c => c.cost === null ? null : c.cost / Store.nights(c);
            const rows = [['Nights', Store.nights, String, 0], ['Total cost', c => c.cost, money, -1], ['Cost per night', rate, money, -1], ['Ports', c => c.ports.length, String, 0], ['Rating', c => c.rating, n => plural(n, 'star'), 1]];
            $('#versus').innerHTML = `<table class="compare"><thead><tr><th></th><th>${esc(a.ship)}</th><th>${esc(b.ship)}</th></tr></thead><tbody>${rows.map(([k, get, show, better]) => { const x = get(a), y = get(b), win = better && x !== null && y !== null && x !== y ? ((x - y) * better > 0 ? 0 : 1) : -1; return `<tr><th>${k}</th>${[x, y].map((v, i) => `<td class="${win === i ? 'best' : ''}">${v === null ? 'Not set' : show(v)}${win === i ? (better < 0 ? ' (lower)' : ' (higher)') : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
        };
        if ($('#a')) { $('#a').onchange = $('#b').onchange = versus; versus(); }
        const meter = () => {
            const y = $('#year').value, b = Store.budgets[y], used = list.filter(c => c.start.startsWith(y)).reduce((t, c) => t + (c.cost || 0), 0);
            $('#amount').value = b ?? '';
            $('#meter').innerHTML = b ? `<div class="meter" role="img" aria-label="${Math.round(used / b * 100)}% of the budget used"><div class="${used > b ? 'over' : ''}" style="width:${Math.min(100, used / b * 100)}%"></div></div><p><strong>${money(used)}</strong> of ${money(b)}, ${used > b ? `${money(used - b)} over` : `${money(b - used)} left`}. This includes planned cruises.</p>` : `<p style="margin-top:14px">${money(used)} in cruises for ${esc(y)}. Set a budget to track it.</p>`;
        };
        $('#year').onchange = meter;
        $('.budget form').onsubmit = e => {
            e.preventDefault();
            const v = $('#amount').value, n = Number(v);
            if (v === '' || n === 0) delete Store.budgets[$('#year').value];
            else if (!(n > 0 && n <= 500000)) return toast('Enter a budget between $1 and $500,000.');
            else Store.budgets[$('#year').value] = n;
            Store.save(); meter(); toast('Budget saved.');
        };
        meter();
    }

    // ---- Plan ----
    function plan() {
        page('Plan the next cruise', 'See what it might cost, based on what you paid before.', `<div class="two" style="margin-top:28px"><form class="fields" onsubmit="return false"><label>Region <select id="r">${options(Store.ref.regions, 'Caribbean')}</select></label><label>Cabin type <select id="c">${options(Store.CABINS, 'Balcony')}</select></label><label class="full">Nights <input type="number" id="n" min="1" max="180" value="7"></label></form><div class="answer" aria-live="polite"></div></div><section id="based"></section>`);
        const draw = () => {
            const n = Math.round(Number($('#n').value)), box = $('.answer'), r = $('#r').value, c = $('#c').value;
            if (!(n >= 1 && n <= 180)) { box.innerHTML = '<p>Enter from 1 to 180 nights.</p>'; $('#based').innerHTML = ''; return; }
            const e = Store.estimate(r, c, n);
            if (!e) { box.innerHTML = '<p>Add a finished cruise with a cost to get an estimate.</p>'; $('#based').innerHTML = ''; return; }
            box.innerHTML = `<strong>About ${money(Math.round(e.mid / 10) * 10)}</strong><p>${e.list.length > 1 ? `Your past prices would put it between ${money(e.low)} and ${money(e.high)}.` : 'This uses only one past cruise, so treat it as a rough guess.'}</p><button class="btn">Add it as a planned cruise</button>`;
            $('.btn', box).onclick = () => { draft = { region: r, cabin: c, cost: Math.round(e.mid / 10) * 10 }; location.hash = '#/add'; };
            $('#based').innerHTML = `<h2>Based on ${plural(e.list.length, 'cruise')} with ${e.basis}</h2><div class="scroll"><table><thead><tr><th>Ship</th><th>Region</th><th>Cabin</th><th>Per night</th></tr></thead><tbody>${e.list.map(x => `<tr><td><a href="#/cruise/${x.id}">${esc(x.ship)}</a></td><td>${esc(x.region)}</td><td>${esc(x.cabin || 'Not set')}</td><td>${money(x.cost / Store.nights(x))}</td></tr>`).join('')}</tbody></table></div>`;
        };
        ['#r', '#c', '#n'].forEach(i => $(i).addEventListener('input', draw)); draw();
    }

    // ---- Community ----
    function community() {
        const post = p => `<article class="post" data-id="${p.id}"><div class="who">${esc(p.who)}</div><p>${esc(p.text)}</p>${p.share ? `<div class="share">${esc(p.share)}</div>` : ''}
            <div class="react">${reactions.map(([e, n]) => { const k = (p.counts[e] || 0) + (p.mine === e ? 1 : 0); return `<button type="button" data-e="${e}" aria-pressed="${p.mine === e}" aria-label="${n}, ${k}">${e} ${k || ''}</button>`; }).join('')}</div>
            ${p.comments.length ? `<ul class="comments">${p.comments.map(c => `<li><strong>${esc(c.who)}</strong> ${esc(c.text)}</li>`).join('')}</ul>` : ''}<form class="say"><label>Comment <input maxlength="1000" required></label><button class="btn plain">Send</button></form>${p.who === 'You' ? '<button type="button" class="link" data-del>Delete my post</button>' : ''}</article>`;
        page('Community', 'This feed is a sample. Your posts, reactions and comments stay in this browser.', `<div class="feed"><form id="new" style="margin-top:24px"><label>Share something <textarea rows="3" maxlength="2000" required></textarea></label><div class="actions" style="margin-top:12px"><button class="btn">Post</button></div></form>${Store.posts.map(post).join('')}</div>`);
        const keep = () => { const y = scrollY; Store.save(); community(); scrollTo(0, y); };
        $('#new').onsubmit = e => { e.preventDefault(); const t = $('textarea').value.trim(); if (!t) return; Store.posts.unshift({ id: Store.nextId(Store.posts), who: 'You', text: t, share: '', counts: {}, mine: null, comments: [] }); keep(); toast('Posted.'); };
        $$('.post').forEach(el => {
            const p = Store.posts.find(x => x.id === Number(el.dataset.id));
            $('.react', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; p.mine = p.mine === b.dataset.e ? null : b.dataset.e; keep(); $(`.post[data-id="${p.id}"] [data-e="${b.dataset.e}"]`).focus({ preventScroll: true }); };
            $('.say', el).onsubmit = e => { e.preventDefault(); const t = $('input', e.target).value.trim(); if (t) { p.comments.push({ who: 'You', text: t }); keep(); } };
            const d = $('[data-del]', el); if (d) d.onclick = () => { Store.posts.splice(Store.posts.indexOf(p), 1); keep(); };
        });
    }

    // ---- Industry ----
    const inks = { CCL: '#0E4FC4', RCL: '#D85A00', NCLH: '#008573' };
    async function industry() {
        page('Cruise industry', '', '<p style="margin-top:20px">Loading.</p>');
        const d = await (await fetch('data/industry.json')).json();
        if (!location.hash.startsWith('#/industry')) return;
        const days = d.stocks[0].prices.map(p => p[0]), W = 1000, H = 340, pad = { l: 56, r: 150, t: 14, b: 34 };
        const series = d.stocks.map(s => ({ ...s, pct: s.prices.map(p => (p[1] / s.prices[0][1] - 1) * 100) }));
        const flat = series.flatMap(s => s.pct), step = 10, lo = Math.floor(Math.min(0, ...flat) / step) * step, hi = Math.ceil(Math.max(0, ...flat) / step) * step;
        const x = i => pad.l + i / (days.length - 1) * (W - pad.l - pad.r), y = v => pad.t + (hi - v) / (hi - lo) * (H - pad.t - pad.b);
        const sign = v => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
        const ends = series.map(s => ({ s, y: y(s.pct[s.pct.length - 1]) })).sort((a, b) => a.y - b.y);
        ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + 22); });
        const ticks = []; for (let v = lo; v <= hi; v += step) ticks.push(v);
        page('Cruise industry', `Real prices and headlines, saved ${fmt(d.saved, { month: 'long', day: 'numeric', year: 'numeric' })}. This page doesn't update.`, `
            <div class="tiles">${series.map(s => { const n = s.prices.length; return `<div><b>$${s.prices[n - 1][1].toFixed(2)}</b><span>${s.name} (${s.symbol})</span></div>`; }).join('')}</div>
            <section><h2>Share price change since ${fmt(days[0], { month: 'long', day: 'numeric' })}</h2><p class="key">${series.map(s => `<span><span class="swatch" style="background:${inks[s.symbol]}"></span>${s.name}</span>`).join('')}</p>
            <div class="chart"><div class="scroll"><svg viewBox="0 0 ${W} ${H}" style="min-width:560px" role="img" aria-label="Line chart. ${series.map(s => `${s.name} ${sign(s.pct[s.pct.length - 1])}`).join(', ')}" font-size="15">
            ${ticks.map(v => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#DDE7F7' : '#8FA6CC'}"/><text x="${pad.l - 10}" y="${y(v) + 5}" text-anchor="end" fill="#3F5887">${v}%</text>`).join('')}
            ${[0, Math.floor(days.length / 2), days.length - 1].map((i, k) => `<text x="${x(i)}" y="${H - 8}" text-anchor="${['start', 'middle', 'end'][k]}" fill="#3F5887">${fmt(days[i], { month: 'short', day: 'numeric' })}</text>`).join('')}
            ${series.map(s => `<path d="M${s.pct.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}" fill="none" stroke="${inks[s.symbol]}" stroke-width="2.5" stroke-linejoin="round"/>`).join('')}
            ${ends.map(e => `<circle cx="${W - pad.r}" cy="${y(e.s.pct[e.s.pct.length - 1])}" r="4.5" fill="${inks[e.s.symbol]}" stroke="#fff" stroke-width="2"/><text x="${W - pad.r + 12}" y="${e.y + 5}" fill="#0A2A66" font-weight="600">${e.s.symbol} ${sign(e.s.pct[e.s.pct.length - 1])}</text>`).join('')}<line id="hair" y1="${pad.t}" y2="${H - pad.b}" stroke="#0A2A66" visibility="hidden"/></svg></div><div class="tip" hidden></div></div>
            <details><summary>See the prices as a table</summary><div class="scroll"><table><thead><tr><th>Date</th>${series.map(s => `<th>${s.symbol}</th>`).join('')}</tr></thead><tbody>${days.map((day, i) => `<tr><td>${fmt(day)}</td>${series.map(s => `<td>$${s.prices[i][1].toFixed(2)}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div></details></section>
            <section><h2>Headlines</h2><ul class="news">${d.news.map(n => `<li><a href="${esc(/^https:\/\//.test(n.url) ? n.url : '#')}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a><br><span class="soft">${esc(n.source)}${n.date ? `, ${fmt(n.date)}` : ''}</span></li>`).join('')}</ul></section>`);
        const svg = $('.chart svg'), tip = $('.tip'), hair = $('#hair');
        svg.onpointermove = e => {
            const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(days.length - 1, Math.round(((e.clientX - b.left) / b.width * W - pad.l) / (W - pad.l - pad.r) * (days.length - 1))));
            hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i)); hair.setAttribute('visibility', 'visible');
            tip.hidden = false;
            tip.innerHTML = `<strong>${fmt(days[i])}</strong>${series.map(s => `<br><span class="swatch" style="background:${inks[s.symbol]}"></span>${s.name} $${s.prices[i][1].toFixed(2)} (${sign(s.pct[i])})`).join('')}`;
            const box = $('.chart').getBoundingClientRect(), left = e.clientX - box.left;
            tip.style.left = `${Math.max(0, left + tip.offsetWidth + 20 > box.width ? left - tip.offsetWidth - 16 : left + 16)}px`;
        };
        svg.onpointerleave = () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); };
    }

    // ---- Routes ----
    const routes = { cruises, map: mapPage, statistics, plan, community, industry, add: () => form(), cruise: detail, edit: form };
    async function go(first) {
        const [, name = 'cruises', id] = location.hash.split('/'), key = Object.hasOwn(routes, name) ? name : 'cruises';
        closeMap();
        const tab = ['cruise', 'edit', 'add'].includes(key) ? 'cruises' : key;
        $$('.top nav a').forEach(a => a.getAttribute('href') === `#/${tab}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
        scrollTo(0, 0);
        try { await routes[key](Number(id)); } catch (e) { console.error(e); page('Something went wrong', 'This page could not load. Refresh to try again.', ''); }
        const h = $('h1', main); document.title = `${h ? h.textContent.replace(/\s+/g, ' ').trim() : 'Demo'} | Histacruise Demo`;
        if (first !== true) main.focus({ preventScroll: true });
    }
    $('#reset').onclick = e => {
        if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Erase my changes and reset'; return; }
        delete e.target.dataset.sure; e.target.textContent = 'Reset the demo';
        Store.reset(); if (location.hash === '#/cruises') go(); else location.hash = '#/cruises'; toast('The demo is back to its sample cruises.');
    };
    Store.init().then(() => { addEventListener('hashchange', go); go(true); }).catch(e => { console.error(e); page('Something went wrong', 'The demo could not load. Refresh to try again.', ''); });
})();

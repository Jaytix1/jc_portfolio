// FlakkOps browser demo: data layer.
// Mirrors FlakkOps/models.py, using localStorage in place of SQLite.
(function () {
    'use strict';

    var KEY = 'flakkops_demo_v2';
    var DAY = 86400000;
    var PRIORITY = { urgent: 0, high: 1, medium: 2, low: 3 };
    var STATUS = { pending: 0, in_progress: 1, completed: 2 };
    var db = null;
    var persistent = true;

    // ── Dates (plain YYYY-MM-DD strings, local time) ─────────────
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function parse(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2], 12); }
    function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
    function today() { return iso(new Date()); }
    function weekStart(s) { return addDays(s, -((parse(s).getDay() + 6) % 7)); }

    // Next Monday/Wednesday after the manifest date; same weekday means a week later.
    function arrivalFor(manifestDate, day) {
        var target = day === 'Monday' ? 1 : 3;
        var ahead = (target - parse(manifestDate).getDay() + 7) % 7;
        return addDays(manifestDate, ahead || 7);
    }

    // ── Sample data (made-up products) ──────────────────────
    var BASE = [
        ['FL-8750-BLK', 'Shift Grip Work Shoe - Black', 'Work'],
        ['FL-8751-NVY', 'Shift Grip Work Shoe - Navy', 'Work'],
        ['FL-2330-WHT', 'Ridgeline Trainer - White', 'Athletic'],
        ['FL-2331-GRY', 'Ridgeline Trainer - Grey', 'Athletic'],
        ['FL-4040-PNK', "Retro Bounce - Pink", 'Lifestyle'],
        ['FL-4041-PRP', "Retro Bounce - Purple", 'Lifestyle'],
        ['FL-6600-TAN', 'Easy Day Loafer - Tan', 'Comfort'],
        ['FL-6601-BRN', 'Easy Day Loafer - Brown', 'Comfort'],
        ['FL-9010-BLK', 'Tempo Runner - Black', 'Running'],
        ['FL-9011-BLU', 'Tempo Runner - Blue', 'Running'],
        ['FL-5500-GRN', 'Long Mile Runner - Green', 'Running']
    ];
    var ARRIVING = [
        ['FL-1200-MUL', 'Studio Flex Trainer', 'Athletic'],
        ['FL-3300-RED', 'Court Rally - Red', 'Sport'],
        ['FL-SPNG-WHT', 'Spring Stride Pro - White', 'Running'],
        ['FL-SPNG-BLU', 'Spring Stride Pro - Blue', 'Running']
    ];
    var PACK = { 'FL-2330-WHT': 12, 'FL-2331-GRY': 12, 'FL-1200-MUL': 12, 'FL-SPNG-WHT': 12, 'FL-SPNG-BLU': 12 };

    // Oldest first: [Monday quantities, Wednesday quantities] for each week.
    var WEEKS = [
        [{ '8750-BLK': 42, '8751-NVY': 36, '9010-BLK': 36, '6600-TAN': 48, '2330-WHT': 48, '4040-PNK': 30 },
         { '2331-GRY': 36, '9011-BLU': 30, '4041-PRP': 24 }],
        [{ '8750-BLK': 48, '8751-NVY': 42, '2330-WHT': 60, '2331-GRY': 48, '4040-PNK': 42, '6600-TAN': 36, '5500-GRN': 18 },
         { '4041-PRP': 36, '6601-BRN': 30, '9011-BLU': 42 }],
        [{ '8750-BLK': 36, '2330-WHT': 48, '9010-BLK': 42, '6600-TAN': 30, '4040-PNK': 36, '5500-GRN': 36 },
         { '2331-GRY': 36, '9011-BLU': 30, '6601-BRN': 42 }],
        [{ '8750-BLK': 42, '8751-NVY': 30, '2330-WHT': 60, '9010-BLK': 30, '6600-TAN': 36 },
         { '4041-PRP': 30, '5500-GRN': 48, '9011-BLU': 36 }],
        [{ '8750-BLK': 48, '8751-NVY': 36, '2330-WHT': 60, '2331-GRY': 48, '4040-PNK': 36, '6600-TAN': 42 },
         { '9011-BLU': 36, '6601-BRN': 24, '5500-GRN': 30 }],
        [{ '8750-BLK': 54, '2330-WHT': 72, '9010-BLK': 36, '4040-PNK': 24, '6600-TAN': 30 },
         { '4041-PRP': 30, '6601-BRN': 24, '9011-BLU': 36, '1200-MUL': 48, '3300-RED': 42, '8750-BLK': 24 }]
    ];
    var NEXT_MONDAY = { '5500-GRN': 36, '9010-BLK': 48, '2330-WHT': 60, '8750-BLK': 36, '4040-PNK': 24, '6600-TAN': 30, 'SPNG-WHT': 48, 'SPNG-BLU': 48 };
    var NEXT_WEDNESDAY = { '9010-BLK': 36, '9011-BLU': 36, '2330-WHT': 48, '5500-GRN': 36, '1200-MUL': 36 };
    var PRIOR_YEAR = [255, 330, 290, 268, 345, 352, 405, 298, 310, 322];

    function seed() {
        var now = today();
        db = { seededOn: now, seq: 0, manifests: [], items: [], products: [], tasks: [], priorYear: {} };
        BASE.forEach(function (p) {
            db.products.push({ sku: p[0], name: p[1], category: p[2], firstSeen: addDays(now, -240) });
        });

        var names = {};
        BASE.concat(ARRIVING).forEach(function (p) { names[p[0]] = p; });
        function toItems(q) {
            return Object.keys(q).map(function (k) {
                var sku = 'FL-' + k;
                return { sku: sku, description: names[sku][1], quantity: q[k], casePack: PACK[sku] || 6, category: names[sku][2] };
            });
        }
        function load(arrival, day, q, notes, uploaded) {
            return addManifest({ filename: 'sample_' + arrival + '.pdf', manifestDate: uploaded, arrivalDate: arrival,
                arrivalDay: day, notes: notes, uploaded: uploaded, items: toItems(q), sample: true });
        }

        // Upcoming trucks are the next Monday and Wednesday, counting today if it is one.
        var nextMon = arrivalFor(addDays(now, -1), 'Monday');
        var nextWed = arrivalFor(addDays(now, -1), 'Wednesday');
        WEEKS.forEach(function (w, i) {
            var back = 7 * (WEEKS.length - i);
            var mon = addDays(nextMon, -back), wed = addDays(nextWed, -back);
            var pair = [
                [mon, 'Monday', w[0], 'Weekly replenishment.'],
                [wed, 'Wednesday', w[1], w[1]['1200-MUL'] ? 'Mid-week shipment. 2 new SKUs flagged for review.' : 'Mid-week top-up.']
            ].sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
            pair.forEach(function (p) { load(p[0], p[1], p[2], p[3], addDays(p[0], -6)); });
        });
        var monday = load(nextMon, 'Monday', NEXT_MONDAY, 'Spring collection items expected.', now);
        var wednesday = load(nextWed, 'Wednesday', NEXT_WEDNESDAY, 'Running and athletic replenishment.', now);

        // Same weeks last year, keyed by this year's week so the comparison lines up.
        var first = weekStart(addDays(nextMon, -7 * WEEKS.length));
        PRIOR_YEAR.forEach(function (u, i) { db.priorYear[addDays(first, 7 * i)] = u; });

        db.tasks = [];
        [
            [monday.id, 'Receive Monday truck shipment', 'Unload and verify all items against the manifest. Check for damage.', 'high', 'pending', nextMon],
            [monday.id, 'Set up locations for 2 new spring SKUs', 'Check FL-SPNG-WHT and FL-SPNG-BLU against the catalog and assign display space.', 'high', 'pending', addDays(nextMon, -1)],
            [monday.id, 'Update inventory counts after arrival', 'Enter received quantities and flag discrepancies.', 'medium', 'pending', nextMon],
            [wednesday.id, 'Prepare for Wednesday mid-week truck', 'Clear floor space for running and athletic replenishment.', 'medium', 'pending', nextWed],
            [null, 'Review new SKUs from last shipment', 'Confirm FL-3300-RED and FL-1200-MUL are on the floor.', 'low', 'in_progress', addDays(now, 1)],
            [null, 'Archive last month\'s manifests', 'Move processed manifests to the archive folder.', 'low', 'completed', addDays(now, -7)]
        ].forEach(function (t) {
            addTask({ manifestId: t[0], title: t[1], description: t[2], priority: t[3], status: t[4], dueDate: t[5] });
        });
        save();
    }

    // ── Storage ──────────────────────────────────────────────────
    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(db)); persistent = true; }
        catch (e) { persistent = false; }
    }
    function init() {
        try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
        // Sample dates are relative to today, so start fresh each new week.
        if (!db || !db.seededOn || !db.manifests || weekStart(db.seededOn) !== weekStart(today())) seed();
    }

    // ── Writes ───────────────────────────────────────────────────
    function addManifest(m) {
        var id = ++db.seq;
        // Combine repeated SKUs so totals count each product once.
        var merged = [], bySku = {};
        m.items.forEach(function (it) {
            if (bySku[it.sku]) { bySku[it.sku].quantity += it.quantity; return; }
            bySku[it.sku] = { sku: it.sku, description: it.description, quantity: it.quantity, casePack: it.casePack, category: it.category };
            merged.push(bySku[it.sku]);
        });
        var fresh = 0;
        merged.forEach(function (it) {
            var known = db.products.some(function (p) { return p.sku === it.sku; });
            if (!known) {
                fresh++;
                db.products.push({ sku: it.sku, name: it.description, category: it.category || 'Other', firstSeen: m.uploaded || today() });
            }
            db.items.push({ manifestId: id, sku: it.sku, description: it.description, quantity: it.quantity, casePack: it.casePack || null, isNew: !known });
        });
        var rec = {
            id: id, filename: m.filename, manifestDate: m.manifestDate,
            arrivalDate: m.arrivalDate || arrivalFor(m.manifestDate, m.arrivalDay), arrivalDay: m.arrivalDay,
            notes: m.notes || '', uploaded: m.uploaded || today(), sample: !!m.sample, newCount: fresh,
            totalSkus: merged.length,
            totalUnits: merged.reduce(function (s, it) { return s + it.quantity; }, 0)
        };
        db.manifests.push(rec);
        if (fresh && !m.sample) {
            addTask({ manifestId: id, title: 'Review ' + fresh + ' new product' + (fresh === 1 ? '' : 's') + ' from ' + m.arrivalDay + ' truck',
                description: 'New SKUs detected in the manifest. Review and set up locations.', priority: 'high', dueDate: rec.arrivalDate });
        }
        return rec;
    }
    function addTask(t) {
        var task = { id: ++db.seq, manifestId: t.manifestId || null, title: t.title, description: t.description || '',
            priority: t.priority in PRIORITY ? t.priority : 'medium', status: t.status || 'pending', dueDate: t.dueDate || null, created: today() };
        db.tasks.push(task);
        return task;
    }

    // ── Reads ────────────────────────────────────────────────────
    function byArrival(a, b) { return a.arrivalDate < b.arrivalDate ? -1 : a.arrivalDate > b.arrivalDate ? 1 : a.id - b.id; }
    function manifest(id) { return db.manifests.filter(function (m) { return m.id === id; })[0] || null; }
    function upcoming() {
        var now = today(), end = addDays(now, 7);
        return db.manifests.filter(function (m) { return m.arrivalDate >= now && m.arrivalDate <= end; }).sort(byArrival);
    }
    function itemsOf(id) {
        return db.items.filter(function (i) { return i.manifestId === id; }).sort(function (a, b) { return b.quantity - a.quantity; });
    }
    function tasks(status) {
        return db.tasks.filter(function (t) { return !status || t.status === status; }).sort(function (a, b) {
            return STATUS[a.status] - STATUS[b.status] ||
                (a.dueDate || '9999').localeCompare(b.dueDate || '9999') ||
                PRIORITY[a.priority] - PRIORITY[b.priority] || a.id - b.id;
        });
    }
    function topProducts(days, limit) {
        var since = addDays(today(), -days), totals = {};
        db.manifests.forEach(function (m) {
            if (m.manifestDate < since) return;
            itemsOf(m.id).forEach(function (i) {
                var t = totals[i.sku] || (totals[i.sku] = { sku: i.sku, description: i.description, total: 0 });
                t.total += i.quantity;
            });
        });
        return Object.keys(totals).map(function (k) { return totals[k]; })
            .sort(function (a, b) { return b.total - a.total; }).slice(0, limit);
    }
    function newProducts() {
        var since = addDays(today(), -30);
        return db.products.filter(function (p) { return p.firstSeen >= since; })
            .sort(function (a, b) { return b.firstSeen.localeCompare(a.firstSeen); });
    }
    function products() {
        var last = {};
        db.manifests.slice().sort(byArrival).forEach(function (m) {
            itemsOf(m.id).forEach(function (i) { last[i.sku] = m.arrivalDate; });
        });
        return db.products.map(function (p) {
            return { sku: p.sku, name: p.name, category: p.category, firstSeen: p.firstSeen, lastArrival: last[p.sku] || null };
        }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    }
    // Eight weeks ending with the latest upcoming truck, totalled from the manifests themselves.
    function weekly() {
        var up = upcoming();
        var end = weekStart(up.length ? up[up.length - 1].arrivalDate : today());
        var rows = [];
        for (var i = 7; i >= 0; i--) {
            var w = addDays(end, -7 * i);
            var units = db.manifests.reduce(function (s, m) { return s + (weekStart(m.arrivalDate) === w ? m.totalUnits : 0); }, 0);
            rows.push({ week: w, current: units, prior: db.priorYear[w] || 0 });
        }
        while (rows.length > 1 && !(rows[0].current && rows[0].prior)) rows.shift(); // start at the first full week
        return rows;
    }
    function categories() {
        var c = {};
        db.products.forEach(function (p) { c[p.category] = (c[p.category] || 0) + 1; });
        return Object.keys(c).map(function (k) { return { category: k, count: c[k] }; }).sort(function (a, b) { return b.count - a.count; });
    }
    function sparkline(sku) {
        return db.manifests.slice().sort(byArrival).reduce(function (out, m) {
            itemsOf(m.id).forEach(function (i) { if (i.sku === sku) out.push(i.quantity); });
            return out;
        }, []);
    }

    window.Store = {
        init: init, reset: seed, today: today, addDays: addDays, parseDate: parse, arrivalFor: arrivalFor,
        isPersistent: function () { return persistent; },
        manifest: manifest, upcoming: upcoming, itemsOf: itemsOf, tasks: tasks, topProducts: topProducts,
        newProducts: newProducts, products: products, weekly: weekly, categories: categories, sparkline: sparkline,
        manifests: function () { return db.manifests.slice().sort(byArrival); },
        addManifest: function (m) { var r = addManifest(m); save(); return r; },
        addTask: function (t) { var r = addTask(t); save(); return r; },
        setTaskStatus: function (id, s) { db.tasks.forEach(function (t) { if (t.id === id) t.status = s; }); save(); },
        deleteTask: function (id) { db.tasks = db.tasks.filter(function (t) { return t.id !== id; }); save(); },
        stats: function () {
            var up = upcoming();
            return {
                arrivals: up.length, pending: tasks('pending').length, skus: db.products.length,
                units: up.reduce(function (s, m) { return s + m.totalUnits; }, 0)
            };
        }
    };
})();

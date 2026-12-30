// FlakkOps browser demo: screens and interaction.
(function () {
    'use strict';
    var S = window.Store;
    var view = document.getElementById('view');
    var charts = [];
    var afterRender = [];

    // ── Helpers ──────────────────────────────────────────────────
    function esc(v) {
        return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function num(v) { return Number(v).toLocaleString('en-US'); }
    function date(s) { return s ? S.parseDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'; }
    function shortDate(s) { return S.parseDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
    function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
    function label(status) { return { pending: 'Pending', in_progress: 'In progress', completed: 'Completed' }[status]; }

    var PATHS = {
        dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
        manifests: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
        tasks: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        analytics: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
        assistant: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
        truck: '<rect x="1" y="3" width="15" height="13" rx="2"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
        box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22" x2="12" y2="12"/>',
        list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
        upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
        check: '<polyline points="20 6 9 17 4 12"/>', next: '<polyline points="9 18 15 12 9 6"/>', back: '<polyline points="15 18 9 12 15 6"/>',
        close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
        play: '<polygon points="6 4 20 12 6 20 6 4"/>', search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
        send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>'
    };
    function icon(name, size) {
        size = size || 20;
        return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' + PATHS[name] + '</svg>';
    }
    // Fills the flowing header at the top of the page; it stays in place between screens.
    function header(title, sub, lead) {
        document.getElementById('hero').className = 'hero' + (lead ? ' tall' : '');
        document.getElementById('hero-text').innerHTML = (lead ? '<p class="eyebrow">' + esc(lead) + '</p>' : '') + '<h1>' + esc(title) + '</h1><p class="sub">' + esc(sub) + '</p>';
        return '';
    }
    function card(title, body, opts) {
        opts = opts || {};
        return '<section class="card ' + (opts.cls || '') + '"><div class="card-header"><h2>' + title + '</h2>' + (opts.side || '') +
            '</div><div class="card-content ' + (opts.content || '') + '"' + (opts.style ? ' style="' + opts.style + '"' : '') + '>' + body + '</div></section>';
    }
    function empty(text, extra) { return '<div class="empty-state"><p>' + esc(text) + '</p>' + (extra || '') + '</div>'; }
    function badge(day) { return '<span class="day-badge ' + (day === 'Monday' ? 'monday' : 'wednesday') + '">' + esc(day.slice(0, 3)) + '</span>'; }
    function table(heads, rows, id) {
        return '<div class="table-wrapper"><table class="data-table"' + (id ? ' id="' + id + '"' : '') + '><thead><tr>' +
            heads.map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
            rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    }
    function itemRows(items) {
        return items.map(function (i) {
            return ['<code>' + esc(i.sku) + '</code>' + (i.isNew ? ' <span class="new-badge">NEW</span>' : ''), esc(i.description), '<strong>' + num(i.quantity) + '</strong>', i.casePack || '—'];
        });
    }
    function search(id, target, text) {
        return '<div class="search-box">' + icon('search', 16) + '<input type="search" id="' + id + '" data-filter="' + target + '" placeholder="' + text + '" aria-label="' + text + '"></div>';
    }
    function blocks(list) {
        return list.map(function (b) {
            return Array.isArray(b) ? '<ul>' + b.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p>' + esc(b) + '</p>';
        }).join('').replace(/\b\d{4}-\d\d-\d\d\b/g, date);
    }

    // ── Charts ───────────────────────────────────────────────────
    function chart(id, config) {
        afterRender.push(function () {
            var el = document.getElementById(id);
            if (!el) return;
            if (!window.Chart) { el.parentNode.innerHTML = empty('Charts could not be loaded.'); return; }
            charts.push(new window.Chart(el, config()));
        });
    }
    function canvas(id, text) { return '<canvas id="' + id + '" role="img" aria-label="' + esc(text) + '"></canvas>'; }
    function axes(flip) {
        var tick = { color: css('--text-secondary'), font: { size: 13 } };
        var value = { beginAtZero: true, grid: { color: 'rgba(195,211,219,0.13)' }, ticks: tick };
        var names = { grid: { display: false }, ticks: tick };
        return flip ? { x: value, y: names } : { x: names, y: value };
    }
    function options(extra) { return Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 300 } }, extra); }
    function legend(position) { return { legend: { display: true, position: position, labels: { color: css('--text-secondary'), font: { size: 13 }, boxWidth: 12, padding: 12 } } }; }
    function palette() { return ['--accent-blue', '--accent-yellow', '--accent-green', '--accent-red', '--accent-cyan', '--accent-blue-dark', '--text-muted'].map(css); }
    function donut(labels, values, colors) {
        return function () {
            return { type: 'doughnut', data: { labels: labels, datasets: [{ data: values, backgroundColor: colors(), borderWidth: 2, borderColor: css('--border-color') }] },
                options: options({ cutout: '62%', plugins: legend('bottom') }) };
        };
    }

    // ── Dashboard ────────────────────────────────────────────────
    function stat(color, kind, ic, value, text) {
        return '<div class="stat-card stat-card--' + color + '"><div class="stat-icon ' + kind + '">' + icon(ic, 24) + '</div><div class="stat-info"><span class="stat-value">' +
            num(value) + '</span><span class="stat-label">' + text + '</span></div></div>';
    }
    function dashboard() {
        var st = S.stats(), up = S.upcoming(), pending = S.tasks('pending').slice(0, 5), top = S.topProducts(30, 5);
        var weeks = S.weekly(), cats = S.categories(), trucks = S.manifests(), now = S.today();
        var counts = ['pending', 'in_progress', 'completed'].map(function (s) { return S.tasks(s).length; });

        var arrivals = up.length ? '<div class="arrivals-list">' + up.map(function (m) {
            var d = m.arrivalDay === 'Monday' ? 'monday' : 'wednesday';
            return '<a href="#/manifest/' + m.id + '" class="arrival-item ' + d + '-item"><div class="arrival-day ' + d + '">' + esc(m.arrivalDay.slice(0, 3)) + '</div><div class="arrival-info"><span class="arrival-date">' +
                esc(m.arrivalDay) + ' · ' + date(m.arrivalDate) + '</span><span class="arrival-stats">' + num(m.totalSkus) + ' SKUs · ' + num(m.totalUnits) + ' units</span>' +
                (m.notes ? '<span class="arrival-notes">' + esc(m.notes.slice(0, 100)) + '</span>' : '') + '</div>' + icon('next', 16) + '</a>';
        }).join('') + '</div>' : empty('No trucks due in the next 7 days', '<a href="#/manifests" class="btn btn-primary btn-sm">Add a manifest</a>');

        var todo = pending.length ? '<div class="tasks-list">' + pending.map(function (t) {
            return '<div class="task-item" data-priority="' + t.priority + '"><button class="task-check" data-action="complete" data-id="' + t.id + '" aria-label="Complete: ' + esc(t.title) + '">' + icon('check', 16) +
                '</button><div class="task-info"><span class="task-title">' + esc(t.title) + '</span><span class="task-desc">' + esc(t.description) + '</span>' +
                (t.dueDate ? '<span class="task-due">Due ' + date(t.dueDate) + '</span>' : '') + '</div><span class="task-priority priority-' + t.priority + '">' + t.priority + '</span></div>';
        }).join('') + '</div>' : empty('No pending tasks');

        var ranked = top.length ? '<div class="products-list">' + top.map(function (p, i) {
            return '<div class="product-item"><div class="product-rank">#' + (i + 1) + '</div><div class="product-info"><span class="product-sku">' + esc(p.sku) + '</span><span class="product-desc">' + esc(p.description) +
                '</span><div class="product-vol-bar"><div class="product-vol-fill" style="width:' + Math.round(p.total / (top[0].total || 1) * 100) + '%"></div></div></div><div class="product-qty">' + num(p.total) + ' <small>units</small></div></div>';
        }).join('') + '</div>' : empty('No product data yet');

        chart('yoy', function () {
            return { type: 'bar', data: { labels: weeks.map(function (w) { return shortDate(w.week); }), datasets: [
                { label: 'This year', data: weeks.map(function (w) { return w.current; }), backgroundColor: css('--accent-blue'), borderRadius: 4 },
                { label: 'Same week last year', data: weeks.map(function (w) { return w.prior; }), backgroundColor: css('--accent-blue') + '55', borderRadius: 4 }] },
                options: options({ plugins: legend('top'), scales: axes() }) };
        });
        chart('cats', donut(cats.map(function (c) { return c.category; }), cats.map(function (c) { return c.count; }), palette));
        chart('status', donut(['Pending', 'In progress', 'Completed'], counts, function () { return [css('--accent-yellow'), css('--accent-blue'), css('--accent-green')]; }));
        chart('timeline', function () {
            var later = trucks.map(function (m) { return m.arrivalDate >= now; });
            return { type: 'line', data: { labels: trucks.map(function (m) { return shortDate(m.arrivalDate); }), datasets: [{ label: 'Units', data: trucks.map(function (m) { return m.totalUnits; }),
                borderColor: css('--accent-blue'), backgroundColor: css('--accent-blue') + '18', fill: true, tension: 0.3, borderWidth: 2, pointRadius: 5,
                pointBackgroundColor: later.map(function (l) { return css(l ? '--accent-yellow' : '--accent-blue'); }),
                segment: { borderColor: function (c) { return css(later[c.p1DataIndex] ? '--accent-yellow' : '--accent-blue'); }, borderDash: function (c) { return later[c.p1DataIndex] ? [6, 4] : []; } } }] },
                options: options({ plugins: { legend: { display: false } }, scales: axes() }) };
        });

        var all = function (href) { return '<a href="' + href + '" class="view-all">View all</a>'; };
        var next = up[0];
        return (next ? header(num(next.totalUnits) + ' units, ' + num(next.totalSkus) + ' SKUs', next.notes, 'Next truck, ' + next.arrivalDay + ' ' + shortDate(next.arrivalDate)) :
            header('No trucks due', 'Add a manifest to see what is coming.', 'Next 7 days')) +
            '<div class="stats-grid">' + stat('blue', 'upcoming', 'truck', st.arrivals, 'Trucks due') + stat('cyan', 'tasks', 'tasks', st.pending, 'Pending tasks') +
            stat('green', 'units', 'box', st.units, 'Units due') + stat('yellow', 'skus', 'list', st.skus, 'SKUs tracked') + '</div>' +
            '<div class="dashboard-grid">' + card('Upcoming Arrivals', arrivals, { side: all('#/manifests') }) + card('Pending Tasks', todo, { side: all('#/tasks') }) + '</div>' +
            (up.length ? card('Next Truck: ' + esc(up[0].arrivalDay) + ' ' + date(up[0].arrivalDate), table(['SKU', 'Description', 'Qty', 'Case pack'], itemRows(S.itemsOf(up[0].id))), { side: badge(up[0].arrivalDay), cls: 'incoming-manifest-card' }) : '') +
            '<div class="charts-row">' + card('Units vs Last Year', canvas('yoy', 'Units per week, this year and last year'), { cls: 'chart-card-wide', content: 'chart-canvas-card' }) +
            card('SKU Categories', canvas('cats', 'Products by category'), { cls: 'chart-card-narrow', content: 'chart-canvas-card' }) +
            card('Task Status', canvas('status', 'Tasks by status'), { cls: 'chart-card-narrow', content: 'chart-canvas-card' }) + '</div>' +
            card('Shipment Timeline', canvas('timeline', 'Units per truck by arrival date'), { cls: 'manifest-timeline-card', content: 'chart-canvas-card', side: '<span class="hint">Dashed = upcoming</span>' }) +
            card('Top Products (30 Days)', ranked, { cls: 'top-products-section', side: '<a href="#/analytics" class="view-all">Analytics</a>' });
    }

    // ── Manifests ────────────────────────────────────────────────
    function statusBadge(m) { var up = m.arrivalDate >= S.today(); return '<span class="status-badge status-' + (up ? 'upcoming' : 'received') + '">' + (up ? 'Upcoming' : 'Received') + '</span>'; }
    function manifests() {
        var rows = S.manifests().reverse().map(function (m) {
            return ['<div class="arrival-cell">' + badge(m.arrivalDay) + ' ' + date(m.arrivalDate) + '</div>', date(m.uploaded), num(m.totalSkus), num(m.totalUnits), statusBadge(m),
                '<a href="#/manifest/' + m.id + '" class="btn btn-sm btn-ghost" aria-label="View ' + esc(m.arrivalDay) + ' ' + date(m.arrivalDate) + '">View</a>'];
        });
        var form = '<form id="upload-form" class="upload-form"><div class="form-row"><div class="form-group"><label for="file">Manifest file (PDF or CSV)</label><div class="file-input-wrapper"><input type="file" id="file" accept=".pdf,.csv">' +
            '<div class="file-input-display">' + icon('upload', 24) + '<span id="file-name">Choose file or drag here</span></div></div></div>' +
            '<div class="form-group"><label for="day">Arrival day</label><select id="day"><option>Monday</option><option>Wednesday</option></select></div>' +
            '<div class="form-group"><label for="mdate">Manifest date</label><input type="date" id="mdate" value="' + S.today() + '" required></div></div>' +
            '<div class="form-group"><label for="notes">Notes (optional)</label><textarea id="notes" rows="2" maxlength="300" placeholder="Any special notes about this shipment"></textarea></div>' +
            '<div class="upload-actions"><button type="submit" class="btn btn-primary">' + icon('upload') + ' Read manifest</button>' +
            '<button type="button" class="btn btn-ghost" data-action="sample" data-file="sample_manifest.pdf">Try a sample PDF</button>' +
            '<button type="button" class="btn btn-ghost" data-action="sample" data-file="sample_manifest.csv">Try a sample CSV</button>' +
            '<span class="hint">Files are read on your device and never uploaded.</span></div></form><div id="upload-status" class="upload-status hidden" role="status"></div>';
        return header('Manifests', 'Add and review shipment manifests') + card('Add a Manifest', form, { cls: 'upload-section' }) +
            card('All Manifests', table(['Arrival', 'Added', 'SKUs', 'Units', 'Status', '<span class="hint">Details</span>'], rows), { cls: 'manifests-list-section' });
    }
    function readManifest(file) {
        var box = document.getElementById('upload-status');
        var info = { manifestDate: document.getElementById('mdate').value, arrivalDay: document.getElementById('day').value, notes: document.getElementById('notes').value.trim() };
        function show(kind, html) { box.className = 'upload-status ' + kind; box.innerHTML = html; }
        if (!info.manifestDate) { show('error', 'Please choose a manifest date.'); return; }
        var buttons = document.querySelectorAll('#upload-form button');
        buttons.forEach(function (b) { b.disabled = true; });
        show('loading', '<div class="spinner"></div> Reading manifest...');
        Promise.resolve(file).then(window.ManifestParser.parseFile).then(function (r) {
            var m = S.addManifest(Object.assign(info, { filename: 'manifest', items: r.items }));
            if (!box.isConnected) return;
            show('success', '<div><strong>Done.</strong> Found ' + num(m.totalSkus) + ' SKUs and ' + num(m.totalUnits) + ' units' + (r.pages > 1 ? ' across ' + r.pages + ' pages' : '') + ', including ' + num(m.newCount) + ' new. Arrives ' +
                esc(m.arrivalDay) + ' ' + date(m.arrivalDate) + '.' + (r.skipped.length ? '<br>' + num(r.skipped.length) + ' row(s) had no readable quantity and were left out: ' + esc(r.skipped.slice(0, 8).join(', ')) : '') +
                '<br><a href="#/manifest/' + m.id + '" class="btn btn-primary btn-sm">View manifest</a></div>');
        }).catch(function (e) { if (box.isConnected) show('error', '<div><strong>Could not read it.</strong> ' + esc(e.message) + '</div>'); })
            .then(function () { buttons.forEach(function (b) { b.disabled = false; }); });
    }
    function detail(id) {
        var m = S.manifest(id);
        if (!m) return header('Manifest not found', 'It may have been cleared by a reset') + '<a href="#/manifests" class="btn btn-primary">Back to manifests</a>';
        var items = S.itemsOf(id), fresh = items.filter(function (i) { return i.isNew; }), heads = ['SKU', 'Description', 'Quantity', 'Case pack'];
        var small = function (v, t, c) { return '<div class="stat-card compact ' + (c || '') + '"><span class="stat-value">' + num(v) + '</span><span class="stat-label">' + t + '</span></div>'; };
        return '<div class="header-with-back"><a href="#/manifests" class="back-link">' + icon('back') + ' Back to Manifests</a></div>' +
            header(m.arrivalDay + ' Manifest: ' + date(m.arrivalDate), 'Added ' + date(m.uploaded) + (m.notes ? '. ' + m.notes : '')) +
            '<div class="manifest-overview">' + small(m.totalSkus, 'Total SKUs') + small(m.totalUnits, 'Total units') + small(fresh.length, 'New products', 'highlight') +
            '<button class="btn btn-primary" data-action="analyze" data-id="' + id + '">' + icon('analytics') + ' Analyze shipment</button></div><div id="analysis" role="status"></div>' +
            (fresh.length ? card('New Products Detected', table(heads, itemRows(fresh)), { side: '<span class="badge">' + fresh.length + ' new</span>' }) : '') +
            card('All Items', table(heads, itemRows(items), 'items'), { side: search('item-search', 'items', 'Search items') });
    }

    // ── Tasks ────────────────────────────────────────────────────
    function tasks(status) {
        var list = S.tasks(status);
        var tabs = [['', 'All'], ['pending', 'Pending'], ['in_progress', 'In progress'], ['completed', 'Completed']].map(function (t) {
            var on = (status || '') === t[0];
            return '<a href="#/tasks' + (t[0] ? '/' + t[0] : '') + '" class="filter-tab ' + (on ? 'active' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + t[1] + '</a>';
        }).join('');
        function act(a, t, ic, text) { return '<button class="btn btn-sm btn-ghost ' + (a === 'delete' ? 'danger' : '') + '" data-action="' + a + '" data-id="' + t.id + '" title="' + text + '" aria-label="' + text + ': ' + esc(t.title) + '">' + icon(ic, 16) + '</button>'; }
        var body = list.length ? '<div class="tasks-full-list">' + list.map(function (t) {
            return '<div class="task-item-full"><div class="task-status-indicator status-' + t.status + '"></div><div class="task-main"><div class="task-header"><h3 class="task-title">' + esc(t.title) + '</h3><span class="task-priority priority-' + t.priority + '">' + t.priority + '</span></div>' +
                (t.description ? '<p class="task-description">' + esc(t.description) + '</p>' : '') + '<div class="task-meta"><span>' + label(t.status) + '</span>' + (t.dueDate ? '<span class="task-due">Due ' + date(t.dueDate) + '</span>' : '') + '<span class="task-created">Created ' + date(t.created) + '</span></div></div>' +
                '<div class="task-actions">' + (t.status === 'pending' ? act('start', t, 'play', 'Start') : '') + (t.status !== 'completed' ? act('complete', t, 'check', 'Complete') : '') + act('delete', t, 'trash', 'Delete') + '</div></div>';
        }).join('') + '</div>' : empty('No tasks here');
        return header('Tasks', 'Manage your shipment and inventory tasks') + '<div class="tasks-controls"><div class="filter-tabs">' + tabs + '</div><button class="btn btn-primary" data-action="new-task">' + icon('plus') + ' New task</button></div>' +
            '<section class="card"><div class="card-content">' + body + '</div></section>' +
            '<div id="modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-overlay" data-action="close-modal"></div><div class="modal-content"><div class="modal-header"><h2 id="modal-title">New Task</h2><button class="btn btn-ghost" data-action="close-modal" aria-label="Close">' + icon('close') + '</button></div>' +
            '<form id="task-form"><div class="form-group"><label for="t-title">Title</label><input type="text" id="t-title" required maxlength="120" placeholder="What needs to be done?"></div><div class="form-group"><label for="t-desc">Description</label><textarea id="t-desc" rows="3" maxlength="500"></textarea></div>' +
            '<div class="form-row"><div class="form-group"><label for="t-pri">Priority</label><select id="t-pri"><option value="low">Low</option><option value="medium" selected>Medium</option><option value="high">High</option></select></div><div class="form-group"><label for="t-due">Due date</label><input type="date" id="t-due"></div></div>' +
            '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button><button type="submit" class="btn btn-primary">Create task</button></div></form></div></div>';
    }
    function closeModal() {
        var m = document.getElementById('modal');
        if (!m || m.classList.contains('hidden')) return;
        m.classList.add('hidden'); document.getElementById('task-form').reset();
        document.querySelector('[data-action="new-task"]').focus();
    }

    // ── Analytics ────────────────────────────────────────────────
    function analytics() {
        var weeks = S.weekly(), top = S.topProducts(90, 10), fresh = S.newProducts();
        var max = Math.max.apply(null, weeks.reduce(function (a, w) { return a.concat(w.current, w.prior); }, [1]));
        function heat(name, key) {
            return '<div class="heat-map-row"><span class="heat-map-year-label">' + name + '</span>' + weeks.map(function (w) {
                return '<div class="heat-map-cell" style="--intensity:' + (w[key] / max).toFixed(2) + '" title="Week of ' + shortDate(w.week) + ': ' + num(w[key]) + ' units">' + num(w[key]) + '</div>';
            }).join('') + '</div>';
        }
        chart('top', function () {
            return { type: 'bar', data: { labels: top.map(function (p) { return p.sku; }), datasets: [{ label: 'Total units', data: top.map(function (p) { return p.total; }), backgroundColor: css('--accent-blue'), borderRadius: 4 }] },
                options: options({ indexAxis: 'y', plugins: { legend: { display: false } }, scales: axes(true) }) };
        });
        var velocity = top.map(function (p) { return { sku: p.sku, q: S.sparkline(p.sku) }; }).map(function (r) {
            var a = r.q[0], b = r.q[r.q.length - 1], lo = Math.min.apply(null, r.q), hi = Math.max.apply(null, r.q), dir = b > a ? 'up' : b < a ? 'down' : 'flat';
            var pts = r.q.map(function (v, i) { return (r.q.length > 1 ? i / (r.q.length - 1) * 76 + 2 : 40).toFixed(1) + ',' + (25 - (v - lo) / ((hi - lo) || 1) * 22).toFixed(1); }).join(' ');
            return '<div class="velocity-row"><span class="velocity-sku">' + esc(r.sku) + '</span><svg class="trend-' + dir + '" width="80" height="28" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>' +
                '<span class="trend-' + dir + '" aria-label="' + dir + '">' + { up: '↑', down: '↓', flat: '→' }[dir] + '</span><span class="hint">' + lo + '–' + hi + ' units</span></div>';
        }).join('');
        return header('Analytics', 'Product insights and inventory trends') +
            card('Weekly Volume', '<div class="heat-map-grid"><div class="heat-map-row"><span class="heat-map-year-label">Week of</span>' + weeks.map(function (w) { return '<span class="heat-map-head">' + shortDate(w.week) + '</span>'; }).join('') + '</div>' + heat('This year', 'current') + heat('Last year', 'prior') + '</div>', { cls: 'heat-map-section', side: '<span class="hint">Units per week. Stronger color = more units</span>' }) +
            '<div class="analytics-grid">' + card('Top Products (90 Days)', top.length ? canvas('top', 'Top products by units') : empty('No product data yet'), { content: 'chart-canvas-card', style: 'height:380px' }) +
            card('New Products (30 Days)', fresh.length ? '<div class="new-products-list">' + fresh.slice(0, 15).map(function (p) { return '<div class="new-product-item"><code>' + esc(p.sku) + '</code><span>' + esc(p.name) + '</span><span class="first-seen">' + date(p.firstSeen) + '</span></div>'; }).join('') + '</div>' : empty('No new products in the last 30 days'), { side: '<span class="badge">' + fresh.length + '</span>' }) +
            card('Product Velocity', '<div class="velocity-grid">' + velocity + '</div>', { cls: 'full-width', side: '<span class="hint">Units per shipment</span>' }) +
            card('All Products', table(['SKU', 'Description', 'Category', 'First seen', 'Latest arrival'], S.products().map(function (p) { return ['<code>' + esc(p.sku) + '</code>', esc(p.name), esc(p.category), date(p.firstSeen), date(p.lastArrival)]; }), 'products'), { cls: 'full-width', side: search('product-search', 'products', 'Search products') }) + '</div>';
    }

    // ── Assistant ────────────────────────────────────────────────
    function bubble(who, html) { return '<div class="message ' + who + '"><div class="message-avatar">' + (who === 'user' ? 'You' : icon('assistant')) + '</div><div class="message-content">' + html + '</div></div>'; }
    function assistant() {
        var chips = [['What should I prioritize for the next arrival?', 'What to prioritize?'], ['Are there any concerning trends in recent shipments?', 'Any trends?'], ['Which products have the highest volume lately?', 'Highest volume products'], ['What new products should I prepare space for?', 'New products incoming']];
        return header('Assistant', 'Answers worked out from the data in this demo') + '<div class="assistant-container"><div class="chat-window card"><div class="chat-messages" id="chat" aria-live="polite">' +
            bubble('assistant', '<p>Ask me about priorities, incoming trucks, new products, trends, top products or a specific SKU.</p><p class="answer-note">This demo uses built-in rules, not AI. The original Python app sends the same data to Claude.</p>') +
            '</div><form class="chat-input-form" id="chat-form"><input type="text" id="chat-input" maxlength="300" placeholder="Ask about shipments, products or tasks" aria-label="Your question" autocomplete="off"><button type="submit" class="btn btn-primary" aria-label="Send">' + icon('send') + '</button></form></div>' +
            '<div class="assistant-suggestions"><h3>Quick Questions</h3><div class="suggestion-chips">' + chips.map(function (c) { return '<button class="suggestion-chip" data-action="ask" data-q="' + esc(c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div></div></div>';
    }
    function ask(q) {
        q = q.trim(); if (!q) return;
        var box = document.getElementById('chat');
        box.insertAdjacentHTML('beforeend', bubble('user', esc(q)) + bubble('assistant', blocks(window.Assistant.reply(q))));
        box.scrollTop = box.scrollHeight;
    }

    // ── Routing ──────────────────────────────────────────────────
    var NAV = [['dashboard', 'Dashboard'], ['manifests', 'Manifests'], ['tasks', 'Tasks'], ['analytics', 'Analytics'], ['assistant', 'Assistant']];
    function render(moved) {
        var parts = location.hash.replace(/^#\/?/, '').split('/'), page = parts[0] || 'dashboard', html;
        charts.forEach(function (c) { c.destroy(); }); charts = []; afterRender = [];
        if (page === 'manifests') html = manifests();
        else if (page === 'manifest') html = detail(+parts[1]);
        else if (page === 'tasks') html = tasks(['pending', 'in_progress', 'completed'].indexOf(parts[1]) >= 0 ? parts[1] : null);
        else if (page === 'analytics') html = analytics();
        else if (page === 'assistant') html = assistant();
        else { page = 'dashboard'; html = dashboard(); }
        view.innerHTML = html;
        var current = page === 'manifest' ? 'manifests' : page;
        document.getElementById('nav').innerHTML = NAV.map(function (n) {
            return '<a href="#/' + n[0] + '" class="nav-item ' + (n[0] === current ? 'active' : '') + '"' + (n[0] === current ? ' aria-current="page"' : '') + ' aria-label="' + n[1] + '">' + icon(n[0]) + '<span>' + n[1] + '</span></a>';
        }).join('');
        document.title = 'FlakkOps Demo: ' + NAV.filter(function (n) { return n[0] === current; })[0][1];
        if (!S.isPersistent()) document.getElementById('demo-note').textContent = 'Demo with sample data. This browser is blocking storage, so changes last until you close the page.';
        afterRender.forEach(function (f) { f(); });
        if (moved) { window.scrollTo(0, 0); document.getElementById('main').focus({ preventScroll: true }); }
    }

    // ── Events ───────────────────────────────────────────────────
    document.addEventListener('click', function (e) {
        var el = e.target.closest('[data-action]'); if (!el) return;
        var id = +el.dataset.id, a = el.dataset.action;
        if (a === 'complete') { S.setTaskStatus(id, 'completed'); render(); }
        else if (a === 'start') { S.setTaskStatus(id, 'in_progress'); render(); }
        else if (a === 'delete') { if (confirm('Delete this task?')) { S.deleteTask(id); render(); } }
        else if (a === 'new-task') { document.getElementById('modal').classList.remove('hidden'); document.getElementById('t-title').focus(); }
        else if (a === 'close-modal') closeModal();
        else if (a === 'ask') ask(el.dataset.q);
        else if (a === 'reset') { if (confirm('Reset the demo? Anything you added will be cleared.')) { S.reset(); location.hash = '#/dashboard'; render(true); } }
        else if (a === 'analyze') {
            document.getElementById('analysis').innerHTML = card('Shipment Analysis', blocks(window.Assistant.analyze(S.manifest(id))) + '<p class="answer-note">Worked out by built-in rules in this demo. The original Python app sends the manifest to Claude.</p>', { cls: 'analysis-card', content: 'analysis-content' });
        } else if (a === 'sample') {
            readManifest(fetch('samples/' + el.dataset.file).then(function (r) { if (!r.ok) throw new Error('The sample file could not be loaded.'); return r.blob(); })
                .then(function (b) { return new File([b], el.dataset.file); }));
        }
    });
    document.addEventListener('submit', function (e) {
        e.preventDefault();
        if (e.target.id === 'upload-form') {
            var f = document.getElementById('file').files[0], box = document.getElementById('upload-status');
            if (f) readManifest(f); else { box.className = 'upload-status error'; box.textContent = 'Choose a file first, or try one of the samples.'; }
        } else if (e.target.id === 'chat-form') { var i = document.getElementById('chat-input'); ask(i.value); i.value = ''; }
        else if (e.target.id === 'task-form') {
            var title = document.getElementById('t-title').value.trim(); if (!title) return;
            S.addTask({ title: title, description: document.getElementById('t-desc').value.trim(), priority: document.getElementById('t-pri').value, dueDate: document.getElementById('t-due').value || null });
            render();
        }
    });
    document.addEventListener('change', function (e) {
        if (e.target.id === 'file') document.getElementById('file-name').textContent = e.target.files[0] ? e.target.files[0].name : 'Choose file or drag here';
    });
    document.addEventListener('input', function (e) {
        if (!e.target.dataset.filter) return;
        var q = e.target.value.toLowerCase();
        document.querySelectorAll('#' + e.target.dataset.filter + ' tbody tr').forEach(function (r) { r.style.display = r.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    window.addEventListener('hashchange', function () { render(true); });

    if (window.Chart) window.Chart.defaults.font.family = css('--font');
    S.init();
    render();
})();

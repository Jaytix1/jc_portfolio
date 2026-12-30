// FlakkOps browser demo: answers worked out from the data on screen.
// The Python app sends this data to Claude. A public page can't hold an API key,
// so the demo uses fixed rules instead and says so in the interface.
(function () {
    'use strict';
    var S = window.Store;

    function n(v) { return Number(v).toLocaleString('en-US'); }
    function units(v) { return n(v) + ' unit' + (v === 1 ? '' : 's'); }
    function truck(m) { return m.arrivalDay + ' ' + m.arrivalDate + ': ' + n(m.totalSkus) + ' SKUs, ' + units(m.totalUnits); }

    // Answers are arrays of blocks: a string is a paragraph, an array is a list.
    function priorities() {
        var open = S.tasks('pending').concat(S.tasks('in_progress'));
        var rank = { urgent: 0, high: 1, medium: 2, low: 3 };
        open.sort(function (a, b) { return rank[a.priority] - rank[b.priority] || (a.dueDate || '9').localeCompare(b.dueDate || '9'); });
        if (!open.length) return ['You have no open tasks.'].concat(volume());
        return ['Your open tasks, highest priority first:', open.slice(0, 5).map(function (t) {
            return t.title + ' (' + t.priority + (t.dueDate ? ', due ' + t.dueDate : '') + ')';
        })];
    }
    function volume() {
        var up = S.upcoming();
        if (!up.length) return ['No trucks are due in the next 7 days.'];
        return [units(S.stats().units) + ' are due in the next 7 days:', up.map(truck)];
    }
    function incomingNew() {
        var rows = [];
        S.upcoming().forEach(function (m) {
            S.itemsOf(m.id).forEach(function (i) {
                if (i.isNew) rows.push(i.sku + ', ' + i.description + ': ' + units(i.quantity) + ' on ' + m.arrivalDay + ' ' + m.arrivalDate);
            });
        });
        if (!rows.length) return ['No new products are on the trucks due in the next 7 days.'];
        return [rows.length + ' new product' + (rows.length === 1 ? ' is' : 's are') + ' on the way:', rows, 'Assign display space before the truck arrives.'];
    }
    function trends() {
        var w = S.weekly().filter(function (r) { return r.current && r.prior; });
        if (!w.length) return ['There is not enough history to compare yet.'];
        var now = 0, before = 0, high = w[0];
        w.forEach(function (r) { now += r.current; before += r.prior; if (r.current > high.current) high = r; });
        var pct = Math.round((now / before - 1) * 100);
        return ['Over the ' + w.length + ' weeks shown:', [
            units(now) + ', ' + (pct === 0 ? 'level with' : Math.abs(pct) + '% ' + (pct > 0 ? 'above' : 'below')) + ' the same weeks last year (' + n(before) + ')',
            'Average week: ' + units(Math.round(now / w.length)),
            'Largest week: ' + units(high.current) + ', starting ' + high.week
        ]];
    }
    function top() {
        var p = S.topProducts(30, 5);
        if (!p.length) return ['No manifests in the last 30 days.'];
        return ['Highest volume in manifests from the last 30 days:', p.map(function (x) { return x.sku + ', ' + x.description + ': ' + units(x.total); })];
    }
    function sku(code) {
        var p = S.products().filter(function (x) { return x.sku === code; })[0];
        var q = S.sparkline(code);
        return [p.sku + ' is ' + p.name + ' (' + p.category + ').', [
            'On ' + q.length + ' shipment' + (q.length === 1 ? '' : 's') + ', ' + units(q.reduce(function (a, b) { return a + b; }, 0)) + ' in total',
            'Latest arrival: ' + (p.lastArrival || 'none yet'), 'First seen: ' + p.firstSeen]];
    }

    window.Assistant = {
        reply: function (text) {
            var msg = text.toLowerCase();
            var code = S.products().filter(function (p) { return msg.indexOf(p.sku.toLowerCase()) !== -1; })[0];
            if (code) return sku(code.sku);
            if (/priorit|focus|should i do|first|important|task|to.?do/.test(msg)) return priorities();
            if (/new (product|sku|item)|space|display|floor/.test(msg)) return incomingNew();
            if (/trend|pattern|concern|compar|last year|average/.test(msg)) return trends();
            if (/top|highest|best|most|popular|volume/.test(msg)) return top();
            if (/how many|total|unit|truck|arriv|expect|shipment|incoming|next/.test(msg)) return volume();
            return ["I can't answer that one in the demo. Try asking about priorities, incoming trucks, new products, trends, top products or a specific SKU."];
        },
        analyze: function (m) {
            var items = S.itemsOf(m.id), fresh = items.filter(function (i) { return i.isNew; });
            var others = S.manifests().filter(function (x) { return x.id !== m.id && x.arrivalDay === m.arrivalDay; });
            var avg = others.length ? others.reduce(function (s, x) { return s + x.totalUnits; }, 0) / others.length : 0;
            var out = [truck(m)];
            if (avg) {
                var pct = Math.round((m.totalUnits / avg - 1) * 100);
                out.push('That is ' + (Math.abs(pct) < 5 ? 'in line with' : Math.abs(pct) + '% ' + (pct > 0 ? 'above' : 'below')) +
                    ' the average ' + m.arrivalDay + ' truck (' + units(Math.round(avg)) + ').');
            }
            out.push('Largest quantities:', items.slice(0, 5).map(function (i) { return i.sku + ', ' + i.description + ': ' + units(i.quantity); }));
            if (fresh.length) out.push('New products to place:', fresh.slice(0, 10).map(function (i) { return i.sku + ', ' + i.description + ': ' + units(i.quantity); }));
            // Quantities that don't divide into full cases are worth checking on arrival.
            var odd = items.filter(function (i) { return i.casePack && i.quantity % i.casePack; });
            if (odd.length) out.push('Quantities that are not full cases, worth checking on arrival:', odd.slice(0, 10).map(function (i) {
                return i.sku + ': ' + units(i.quantity) + ' in cases of ' + i.casePack;
            }));
            return out;
        }
    };
})();

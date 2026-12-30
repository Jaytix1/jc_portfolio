// FlakkOps browser demo: manifest reading.
// Same job as FlakkOps/pdf_parser.py, done in the browser with pdf.js.
// Files are read on the visitor's own device and are never uploaded.
(function () {
    'use strict';

    var PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
    var MAX_BYTES = 16 * 1024 * 1024;

    // Most specific names first. Order matters: "case qty" must be claimed before "qty".
    var FIELDS = [
        ['casePack', ['case pack', 'casepack', 'case qty', 'per case', 'pack']],
        ['description', ['description', 'desc', 'product name', 'item name', 'name']],
        ['sku', ['sku', 'style', 'item number', 'item no', 'item #', 'product code', 'upc', 'code', 'item']],
        ['quantity', ['quantity', 'qty', 'units', 'count', 'pcs', 'cases']]
    ];

    // Returns {sku: colIndex, ...} when the cells look like a header row, else null.
    function matchHeader(cells) {
        var names = cells.map(function (c) { return String(c).toLowerCase().trim(); });
        var used = {}, map = {};
        FIELDS.forEach(function (f) {
            f[1].some(function (pattern) {
                for (var i = 0; i < names.length; i++) {
                    if (!used[i] && names[i].length < 30 && names[i].indexOf(pattern) !== -1) {
                        used[i] = true; map[f[0]] = i; return true;
                    }
                }
                return false;
            });
        });
        return map.sku !== undefined && map.quantity !== undefined ? map : null;
    }

    function number(v) {
        var s = String(v == null ? '' : v).replace(/[,\s]/g, '').replace(/(units?|pcs?|cases?|ea)$/i, '');
        return /^\d+(\.\d+)?$/.test(s) ? Math.floor(parseFloat(s)) : null;
    }
    function looksLikeSku(s) { return /^[A-Z0-9][A-Z0-9._\/-]{2,24}$/i.test(s) && /\d|-/.test(s); }
    function isTotal(s) { return /^(sub|grand)?\s*-?total/i.test(s); }

    // Turns one table row into an item, or counts it as skipped.
    function readRow(cells, map, out) {
        var sku = String(cells[map.sku] || '').trim();
        if (!sku || isTotal(sku)) return;
        var qty = number(cells[map.quantity]);
        if (!looksLikeSku(sku) || qty === null) {
            if (looksLikeSku(sku)) out.skipped.push(sku);
            return;
        }
        out.items.push({
            sku: sku.toUpperCase(),
            description: String(map.description === undefined ? '' : cells[map.description] || '').trim().slice(0, 100) || sku,
            quantity: qty,
            casePack: map.casePack === undefined ? null : number(cells[map.casePack])
        });
    }

    // ── CSV ──────────────────────────────────────────────────────
    function csvRows(text) {
        var rows = [], row = [], cell = '', quoted = false;
        text = text.replace(/^\uFEFF/, '');
        for (var i = 0; i < text.length; i++) {
            var c = text[i];
            if (quoted) {
                if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
                else if (c === '"') quoted = false;
                else cell += c;
            } else if (c === '"') quoted = true;
            else if (c === ',') { row.push(cell); cell = ''; }
            else if (c === '\n' || c === '\r') {
                if (c === '\r' && text[i + 1] === '\n') i++;
                row.push(cell); rows.push(row); row = []; cell = '';
            } else cell += c;
        }
        if (cell || row.length) { row.push(cell); rows.push(row); }
        return rows;
    }
    function parseCsv(text) {
        var out = { items: [], skipped: [], pages: 0 }, map = null;
        csvRows(text).forEach(function (cells) {
            var header = matchHeader(cells);
            if (header) map = header;
            else if (map) readRow(cells, map, out);
        });
        return out;
    }

    // ── PDF ──────────────────────────────────────────────────────
    // Groups positioned text into lines, and lines into cells split at wide gaps.
    function pageLines(content) {
        var bits = content.items.filter(function (t) { return t.str && t.str.trim(); }).map(function (t) {
            return { x: t.transform[4], y: t.transform[5], w: t.width, h: Math.abs(t.transform[3]) || t.height || 10, s: t.str };
        }).sort(function (a, b) { return b.y - a.y || a.x - b.x; });

        var lines = [];
        bits.forEach(function (b) {
            var line = lines[lines.length - 1];
            if (line && Math.abs(line.y - b.y) <= Math.max(2, b.h * 0.35)) line.bits.push(b);
            else lines.push({ y: b.y, bits: [b] });
        });
        lines.forEach(function (line) {
            line.cells = [];
            line.bits.sort(function (a, b) { return a.x - b.x; }).forEach(function (b) {
                var cell = line.cells[line.cells.length - 1];
                var gap = cell ? b.x - cell.x2 : Infinity;
                if (cell && gap < b.h * 0.6) {
                    cell.s += (gap > b.h * 0.12 && !/\s$/.test(cell.s) ? ' ' : '') + b.s;
                    cell.x2 = Math.max(cell.x2, b.x + b.w);
                } else line.cells.push({ x1: b.x, x2: b.x + b.w, s: b.s });
            });
            line.text = line.cells.map(function (c) { return c.s.trim(); }).join(' ');
        });
        return lines;
    }

    // Puts each cell under the nearest header column.
    function alignCells(cells, columns) {
        var row = columns.map(function () { return ''; });
        cells.forEach(function (c) {
            var best = 0, bestDist = Infinity;
            columns.forEach(function (col, i) {
                var dist = Math.max(0, col.x1 - c.x2, c.x1 - col.x2);
                if (!dist) dist = -Math.min(col.x2, c.x2) + Math.max(col.x1, c.x1);
                if (dist < bestDist) { bestDist = dist; best = i; }
            });
            row[best] = (row[best] + ' ' + c.s.trim()).trim();
        });
        return row;
    }

    function parsePages(pages) {
        var out = { items: [], skipped: [], pages: pages.length }, map = null, columns = null;
        pages.forEach(function (lines) {
            // The header is remembered across pages, so later pages don't need to repeat it.
            var lastY = null;
            lines.forEach(function (line) {
                var header = matchHeader(line.cells.map(function (c) { return c.s; }));
                if (header) { map = header; columns = line.cells; lastY = null; return; }
                if (!map) return;
                var row = alignCells(line.cells, columns);
                var before = out.items.length;
                readRow(row, map, out);
                if (out.items.length > before) { lastY = line.y; return; }
                // A line with only description text is the previous description wrapping.
                var item = out.items[out.items.length - 1];
                if (item && lastY !== null && lastY - line.y < 16 && line.cells.length === 1 &&
                    map.description !== undefined && row[map.description] && !isTotal(line.text)) {
                    item.description = (item.description + ' ' + row[map.description]).slice(0, 100);
                    lastY = line.y;
                }
            });
        });

        // No table header anywhere: look for "SKU description quantity" lines instead.
        if (!map) {
            pages.forEach(function (lines) {
                lines.forEach(function (line) {
                    var m = line.text.match(/^([A-Z0-9][A-Z0-9-]{3,19})\s+(.+?)\s+(\d[\d,]*)\s*(?:units?|pcs?|cases?)?$/i);
                    if (m && looksLikeSku(m[1]) && !isTotal(m[1])) {
                        out.items.push({ sku: m[1].toUpperCase(), description: m[2].slice(0, 100), quantity: number(m[3]) || 0, casePack: null });
                    }
                });
            });
        }
        return out;
    }

    function parsePdf(buffer) {
        return import(PDFJS + 'pdf.min.mjs').catch(function () {
            throw new Error('The PDF reader could not be loaded. Check your connection and try again.');
        }).then(function (pdfjs) {
            pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
            return pdfjs.getDocument({ data: buffer, isEvalSupported: false }).promise;
        }).then(function (doc) {
            var pages = [], chain = Promise.resolve();
            function read(n) {
                return function () {
                    return doc.getPage(n).then(function (p) { return p.getTextContent(); }).then(function (c) { pages.push(pageLines(c)); });
                };
            }
            for (var i = 1; i <= doc.numPages; i++) chain = chain.then(read(i));
            return chain.then(function () { return parsePages(pages); });
        }).catch(function (e) {
            if (e && e.name === 'PasswordException') throw new Error('This PDF is password protected.');
            if (e && e.name === 'InvalidPDFException') throw new Error('This file is not a readable PDF.');
            throw e;
        });
    }

    window.ManifestParser = {
        parseCsv: parseCsv,
        parseFile: function (file) {
            var ext = (file.name.split('.').pop() || '').toLowerCase();
            if (ext !== 'pdf' && ext !== 'csv') return Promise.reject(new Error('Please choose a PDF or CSV file.'));
            if (file.size > MAX_BYTES) return Promise.reject(new Error('That file is over the 16 MB limit.'));
            var job = ext === 'csv' ? file.text().then(parseCsv) : file.arrayBuffer().then(parsePdf);
            return job.then(function (r) {
                if (!r.items.length) {
                    throw new Error('No items found. The file needs a table with SKU and Quantity columns, and scanned images can\'t be read.');
                }
                return r;
            });
        }
    };
})();

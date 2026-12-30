/**
 * Finds a sea route between two ports.
 * The world's land is drawn onto a grid of quarter-degree cells, then an A* search
 * looks for the shortest path that stays on water.
 */
const SeaRoute = (() => {
    'use strict';

    const W = 1440, H = 720, STEP = 0.25;
    // Canals and straits narrower than a grid cell, opened by hand.
    const CHANNELS = [
        [[-7, 35.9], [-5.6, 35.95], [-4, 36]],                                   // Gibraltar
        [[32.3, 31.6], [32.4, 30.5], [32.6, 29.8], [33.4, 28.2]],                // Suez
        [[42.6, 13.6], [43.4, 12.6], [44.6, 12]],                                // Bab el-Mandeb
        [[-79.95, 9.6], [-79.8, 9.1], [-79.5, 8.6]],                             // Panama
        [[25.6, 40], [26.4, 40.2], [27.2, 40.6], [28.8, 40.8], [29.1, 41.4]],    // Dardanelles and Bosporus
        [[11.2, 57.4], [12.4, 56.3], [12.7, 55.8], [12.7, 55.2], [14, 54.9]],    // Oresund
        [[0.6, 50.5], [1.5, 51], [2.3, 51.7]],                                   // Dover
        [[15.4, 38.6], [15.65, 38.2], [15.6, 37.6]],                             // Messina
        [[102.8, 1.6], [103.6, 1.15], [104.6, 1.3]],                             // Singapore
        [[-125, 48.5], [-123.2, 48.25], [-122.6, 47.95], [-122.45, 47.6]],       // Seattle
        [[-123.2, 48.25], [-123.2, 48.8], [-123.35, 49.3]],                      // Vancouver
        [[-134.6, 56], [-134.7, 57.2], [-134.9, 58.2], [-135.3, 59.4]],          // Inside Passage
        [[-134.9, 58.2], [-134.4, 58.25]]                                        // Juneau
    ];
    const cache = new Map();
    let sea = null, landShape = null, loading = null;

    const col = lon => ((Math.floor((lon + 180) / STEP) % W) + W) % W;
    const row = lat => Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / STEP)));
    const lonOf = c => -180 + (c + 0.5) * STEP, latOf = r => 90 - (r + 0.5) * STEP;

    function km(lat1, lon1, lat2, lon2) {
        const r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
        return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    /** Loads the land once and marks every cell connected to the open ocean. */
    function load() {
        loading = loading || (async () => {
            const res = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json');
            if (!res.ok) throw new Error('The map could not be loaded.');
            const topo = await res.json();
            landShape = topojson.feature(topo, topo.objects.land);
            // Some shapes cross the 180 degree line. Let their longitudes run on so no edge jumps across the map.
            const shapes = (landShape.features || [landShape]).map(f => f.geometry);
            for (const g of shapes) for (const ring of (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat()) {
                for (let i = 1; i < ring.length; i++) ring[i][0] += 360 * Math.round((ring[i - 1][0] - ring[i][0]) / 360);
            }
            const canvas = document.createElement('canvas');
            canvas.width = W; canvas.height = H;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.beginPath();
            for (const g of shapes) for (const ring of (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat()) for (const turn of [-W, 0, W]) {
                ring.forEach(([lon, lat], i) => ctx[i ? 'lineTo' : 'moveTo']((lon + 180) / STEP + turn, (90 - lat) / STEP));
            }
            ctx.fill('evenodd');
            const px = ctx.getImageData(0, 0, W, H).data, open = new Uint8Array(W * H);
            for (let i = 0; i < open.length; i++) open[i] = px[i * 4 + 3] < 110 ? 1 : 0;
            for (const line of CHANNELS) for (let i = 1; i < line.length; i++) {
                const [a, b] = [line[i - 1], line[i]], n = Math.ceil(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) / 0.05);
                for (let k = 0; k <= n; k++) open[row(a[1] + (b[1] - a[1]) * k / n) * W + col(a[0] + (b[0] - a[0]) * k / n)] = 1;
            }
            sea = new Uint8Array(W * H);
            const start = row(30) * W + col(-40), stack = [start];
            sea[start] = 1;
            while (stack.length) {
                const i = stack.pop(), r = Math.floor(i / W), c = i % W;
                for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
                    const rr = r + dr; if (rr < 0 || rr >= H) continue;
                    const j = rr * W + (c + dc + W) % W;
                    if (open[j] && !sea[j]) { sea[j] = 1; stack.push(j); }
                }
            }
        })().catch(e => { loading = null; throw e; });
        return loading;
    }

    /** The nearest open-water cell to a port. Ports on rivers can be a long way from one. */
    function harbor(p) {
        const r0 = row(p.lat), c0 = col(p.lon);
        let best = -1, dist = Infinity;
        for (let R = 0; R <= 60 && (best < 0 || R * STEP * 45 < dist); R++) {
            for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) {
                if (Math.max(Math.abs(dr), Math.abs(dc)) !== R || r0 + dr < 0 || r0 + dr >= H) continue;
                const i = (r0 + dr) * W + (c0 + dc + W) % W;
                if (!sea[i]) continue;
                const d = km(p.lat, p.lon, latOf(r0 + dr), lonOf(i % W));
                if (d < dist) { dist = d; best = i; }
            }
        }
        return best;
    }

    function search(from, to) {
        const cost = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
        const heap = [], keys = [], tr = latOf(Math.floor(to / W)), tc = lonOf(to % W);
        const push = (i, k) => {
            let n = heap.length; heap.push(i); keys.push(k);
            while (n) { const p = (n - 1) >> 1; if (keys[p] <= k) break; heap[n] = heap[p]; keys[n] = keys[p]; n = p; }
            heap[n] = i; keys[n] = k;
        };
        const pop = () => {
            const top = heap[0], i = heap.pop(), k = keys.pop(), len = heap.length;
            if (len) { let n = 0; for (;;) { let c = 2 * n + 1; if (c >= len) break; if (c + 1 < len && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; heap[n] = heap[c]; keys[n] = keys[c]; n = c; } heap[n] = i; keys[n] = k; }
            return top;
        };
        cost[from] = 0; push(from, 0);
        while (heap.length) {
            const i = pop();
            if (i === to) break;
            if (done[i]) continue;
            done[i] = 1;
            const r = Math.floor(i / W), c = i % W, y = STEP * 111.2, x = y * Math.cos(latOf(r) * Math.PI / 180);
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
                if ((!dr && !dc) || r + dr < 0 || r + dr >= H) continue;
                const j = (r + dr) * W + (c + dc + W) % W;
                if (!sea[j] || done[j]) continue;
                const g = cost[i] + Math.hypot(dr * y, dc * x);
                if (g < cost[j]) { cost[j] = g; prev[j] = i; push(j, g + km(latOf(r + dr), lonOf(j % W), tr, tc) * 0.99); }
            }
        }
        if (prev[to] < 0 && to !== from) return null;
        const path = [];
        for (let i = to; i >= 0; i = prev[i]) path.push([latOf(Math.floor(i / W)), lonOf(i % W)]);
        return path.reverse();
    }

    const clear = (a, b) => {
        const n = Math.ceil(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) / (STEP / 3));
        for (let k = 0; k <= n; k++) if (!sea[row(a[0] + (b[0] - a[0]) * k / n) * W + col(a[1] + (b[1] - a[1]) * k / n)]) return false;
        return true;
    };

    /** Points from one port to the next as [lat, lon]. Longitudes keep counting past 180. */
    function leg(a, b) {
        const id = [a.lat, a.lon, b.lat, b.lon].join();
        if (cache.has(id)) return cache.get(id);
        const from = harbor(a), to = harbor(b);
        const inland = (p, i) => km(p.lat, p.lon, latOf(Math.floor(i / W)), lonOf(i % W));
        // Two river ports that are closer to each other than to the sea don't need a trip to the sea.
        const direct = from < 0 || to < 0 || km(a.lat, a.lon, b.lat, b.lon) < inland(a, from) + inland(b, to);
        const cells = direct ? null : search(from, to);
        const nearLon = (lon, base) => lon + 360 * Math.round((base - lon) / 360);
        const pts = [[a.lat, a.lon]];
        if (cells) {
            let last = a.lon;
            const line = cells.map(([lat, lon]) => { last = nearLon(lon, last); return [lat, last]; });
            // Keep only the turns: skip ahead to the farthest point in plain sight.
            let i = 0; pts.push(line[0]);
            while (i < line.length - 1) { let j = Math.min(line.length - 1, i + 400); while (j > i + 1 && !clear(line[i], line[j])) j--; pts.push(line[j]); i = j; }
        }
        pts.push([b.lat, nearLon(b.lon, pts[pts.length - 1][1])]);
        const out = { points: pts, km: pts.reduce((t, p, i) => i ? t + km(pts[i - 1][0], pts[i - 1][1], p[0], p[1]) : 0, 0), found: !!cells };
        cache.set(id, out);
        return out;
    }

    /** The full route for a list of ports. */
    function route(ports) {
        const points = [], stops = []; let total = 0, shift = 0;
        ports.forEach((p, i) => {
            if (i) {
                const l = leg(ports[i - 1], p);
                l.points.forEach(([lat, lon]) => points.push([lat, lon + shift]));
                shift += l.points[l.points.length - 1][1] - p.lon;
                total += l.km;
            }
            stops.push({ port: p, at: [p.lat, p.lon + shift] });
        });
        return { points, stops, km: total };
    }

    return { load, route, leg, isSea: (lat, lon) => !!sea[row(lat) * W + col(lon)], get land() { return landShape; } };
})();

// FlakkAi browser demo: shows example code with a saved review of each.
// Reviews live in reviews/*.md. FlakkAi/capture_demo_reviews.ps1 replaces them with real ones.
(function () {
    'use strict';

    var view = document.getElementById('view');
    var examples = [], captured = {}, notes = {}, cache = {}, shown = {}, turn = 0;
    var ICONS = {
        code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
    };

    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function icon(n) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[n] + '</svg>'; }
    function load(path) {
        return cache[path] || (cache[path] = fetch(path).then(function (r) {
            if (!r.ok) throw new Error(path + ' ' + r.status);
            return r.text();
        }).catch(function (e) { delete cache[path]; throw e; }));
    }
    function header(title, sub, lead) {
        document.getElementById('hero').className = 'hero' + (lead ? ' tall' : '');
        document.getElementById('hero-text').innerHTML = (lead ? '<p class="eyebrow">' + esc(lead) + '</p>' : '') + '<h1>' + esc(title) + '</h1><p class="sub">' + esc(sub) + '</p>';
    }
    function card(title, body, side) {
        return '<section class="card"><div class="card-header"><h2>' + title + '</h2>' + (side || '') + '</div>' + body + '</section>';
    }
    function highlight(code, lang) {
        if (window.hljs && lang && window.hljs.getLanguage(lang)) return window.hljs.highlight(code, { language: lang }).value;
        return esc(code);
    }

    // Any raw HTML in a review is shown as text, never run.
    if (window.marked) window.marked.use({ renderer: {
        html: function (h) { return esc(h); },
        link: function (href, title, text) { return text; },
        image: function (href, title, text) { return esc(text); },
        code: function (code, lang) { return '<pre tabindex="0"><code>' + highlight(code, (lang || '').split(/\s/)[0]) + '</code></pre>'; }
    } });
    function prose(md) { return window.marked ? window.marked.parse(md) : '<pre>' + esc(md) + '</pre>'; }

    function sourceNote(id) {
        if (!captured.model) return '<p class="source-note placeholder">Placeholder text, not a real FlakkAi review yet.</p>';
        var d = new Date(captured.date + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        return '<p class="source-note">Saved FlakkAi review, written by ' + esc(captured.model.replace(/^claude-haiku-(\d)-(\d)-\d+$/, 'Claude Haiku $1.$2')) + ' on ' + d + '. The wording is unedited.' + (notes[id] ? ' See the fact check at the end.' : '') + '</p>';
    }

    function example(ex) {
        var mine = ++turn;
        header('Spot the bugs first', 'Read the code, decide what you would change, then compare with the review.', ex.label + ' example');
        var tabs = '<nav class="filter-tabs" aria-label="Examples">' + examples.map(function (e) {
            return '<a class="filter-tab' + (e === ex ? ' active' : '') + '"' + (e === ex ? ' aria-current="page"' : '') + ' href="#/' + e.id + '">' + esc(e.title) + '</a>';
        }).join('') + '</nav>';
        Promise.all([load('examples/' + ex.file), load('reviews/' + ex.id + '.md')]).then(function (r) {
            if (mine !== turn) return;
            var code = r[0].replace(/\s+$/, ''), count = code.split('\n').length, nums = '';
            for (var i = 1; i <= count; i++) nums += i + '\n';
            view.innerHTML = tabs + '<div class="review-grid">' +
                card('Code', '<div class="code" tabindex="0" role="region" aria-label="' + esc(ex.file) + '"><pre class="lines" aria-hidden="true">' + nums + '</pre><pre><code>' + highlight(code, ex.language) + '</code></pre></div>', '<span class="file-name">' + esc(ex.file) + '</span>') +
                card('Review', '<div id="review" aria-live="polite"></div>') + '</div>';
            var box = document.getElementById('review');
            function reveal() { shown[ex.id] = true; box.innerHTML = sourceNote(ex.id) + '<div class="prose">' + prose(r[1]) + '</div>' + (captured.model && notes[ex.id] ? '<aside class="fact-check"><h3>Fact check</h3><p>' + esc(notes[ex.id]) + '</p></aside>' : ''); }
            if (shown[ex.id]) { reveal(); return; }
            box.innerHTML = '<div class="review-start"><p>Found anything? Have a look before you check.</p><button type="button" class="btn btn-primary">Show the review</button></div>';
            box.querySelector('button').addEventListener('click', reveal);
        }).catch(function () {
            if (mine === turn) view.innerHTML = tabs + '<section class="card"><p>This example could not be loaded. Check your connection and refresh the page.</p></section>';
        });
    }

    function how() {
        turn++;
        header('How it works', 'What the full app does with your code');
        view.innerHTML = card('From code to review',
            '<ol class="steps"><li><strong>You add code</strong>Paste it in or upload one or more files. The app picks the language from the file name.</li>' +
            '<li><strong>Claude reviews it</strong>The Python server sends the code to Claude with instructions written for teaching.</li>' +
            '<li><strong>You get an explanation</strong>Each issue comes with what is wrong, why it matters and how to fix it.</li></ol>') +
            card('What it looks for', '<dl class="areas">' + [
                ['Bugs', 'Logic errors, crashes and off-by-one mistakes'],
                ['Security', 'SQL injection, cross-site scripting and passwords left in code'],
                ['Performance', 'Wasted work and slow patterns'],
                ['Best practices', 'Naming, repetition and common conventions'],
                ['Readability', 'Structure, comments and complexity']
            ].map(function (a) { return '<div><dt>' + a[0] + '</dt><dd>' + a[1] + '</dd></div>'; }).join('') + '</dl>') +
            card('Can I try my own code?', '<p>Not on this page. A live review needs a server and a private API key, so this demo shows saved reviews instead.</p>' +
                '<p>To review your own code, run the <a href="https://github.com/Jaytix1/jc_portfolio/tree/main/FlakkAi" target="_blank" rel="noopener noreferrer">original Python app</a> with your own key.</p>');
    }

    function render(first) {
        var id = location.hash.replace(/^#\/?/, '');
        var isHow = id === 'how';
        var ex = examples.filter(function (e) { return e.id === id; })[0] || examples[0];
        document.getElementById('nav').innerHTML = [['orders', 'Examples', 'code', !isHow], ['how', 'How it works', 'info', isHow]].map(function (n) {
            return '<a class="nav-item' + (n[3] ? ' active' : '') + '"' + (n[3] ? ' aria-current="page"' : '') + ' href="#/' + n[0] + '">' + icon(n[2]) + '<span>' + n[1] + '</span></a>';
        }).join('');
        document.title = 'FlakkAi Demo: ' + (isHow ? 'How it works' : ex.title);
        if (isHow) how(); else example(ex);
        if (first !== true && isHow) window.scrollTo(0, 0);
    }

    Promise.all([load('examples/examples.json'), load('reviews/captured.json'), load('reviews/notes.json')]).then(function (r) {
        examples = JSON.parse(r[0]); captured = JSON.parse(r[1]); notes = JSON.parse(r[2]);
        window.addEventListener('hashchange', render);
        render(true);
    }).catch(function () {
        header('FlakkAi', 'The examples could not be loaded. Check your connection and refresh the page.');
    });
})();

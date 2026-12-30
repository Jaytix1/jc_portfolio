/**
 * Flowing line background for the hero of every page,
 * plus the teal line that links the homepage projects.
 */
(function () {
    'use strict';

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- Hero lines ----
    const hero = document.querySelector('.hero, .project-hero, .case-study-hero');
    if (hero) {
        const canvas = document.createElement('canvas');
        canvas.className = 'flow';
        canvas.setAttribute('aria-hidden', 'true');
        hero.prepend(canvas);

        const ctx = canvas.getContext('2d');
        let w = 0, h = 0, time = 0, frame = 0, visible = true;
        let mx = 0.7, my = 0.5, targetX = 0.7, targetY = 0.5;

        const draw = () => {
            ctx.clearRect(0, 0, w, h);
            const count = w < 820 ? 22 : 38;
            for (let i = 0; i < count; i++) {
                const k = i / (count - 1);
                ctx.beginPath();
                for (let px = -10; px <= w + 20; px += 14) {
                    const u = px / w;
                    const spread = 0.1 + 0.34 * Math.pow(Math.sin(u * 2.4 + 0.35 + time * 0.12), 2);
                    let y = h * (0.6 - 0.2 * u)
                        + Math.sin(u * 4.6 + time * 0.5 + k * 1.5) * h * 0.1
                        + (k - 0.5) * h * spread * 1.5
                        + Math.sin(u * 9 - time * 0.35 + k * 3) * h * 0.012;
                    // Bend toward the pointer
                    y += Math.exp(-(u - mx) * (u - mx) * 22) * (my - 0.5) * h * 0.2 * (1 - Math.abs(k - 0.5));
                    if (px === -10) ctx.moveTo(px, y); else ctx.lineTo(px, y);
                }
                ctx.strokeStyle = `rgba(${Math.round(38 + k * 60)}, ${Math.round(120 + k * 95)}, ${Math.round(165 + k * 35)}, ${0.16 + 0.42 * Math.sin(k * Math.PI)})`;
                ctx.lineWidth = 1.3;
                ctx.stroke();
            }
        };

        const resize = () => {
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            w = canvas.clientWidth;
            h = canvas.clientHeight;
            canvas.width = w * ratio;
            canvas.height = h * ratio;
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            draw();
        };

        const loop = () => {
            frame = 0;
            time += 0.016;
            mx += (targetX - mx) * 0.04;
            my += (targetY - my) * 0.04;
            draw();
            start();
        };

        // Only runs while the hero is on screen
        const start = () => {
            if (!still && !frame && visible && !document.hidden) frame = requestAnimationFrame(loop);
        };

        new ResizeObserver(resize).observe(hero);
        new IntersectionObserver(entries => { visible = entries[0].isIntersecting; start(); }).observe(hero);
        document.addEventListener('visibilitychange', start);
        hero.addEventListener('pointermove', e => {
            const box = hero.getBoundingClientRect();
            targetX = (e.clientX - box.left) / box.width;
            targetY = (e.clientY - box.top) / box.height;
        });
        resize();
        start();
    }

    // ---- Line between projects ----
    const rows = document.querySelector('.project-rows');
    const thread = document.querySelector('.thread');
    if (rows && thread) {
        const path = thread.querySelector('path');

        const trace = () => {
            const base = rows.getBoundingClientRect();
            const pics = [...rows.querySelectorAll('.project-pic')].map(p => p.getBoundingClientRect());
            thread.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`);
            let d = '';
            for (let i = 0; i < pics.length - 1; i++) {
                const a = pics[i], b = pics[i + 1];
                const x1 = a.left + a.width / 2 - base.left, y1 = a.bottom - base.top - 4;
                const x2 = b.left + b.width / 2 - base.left, y2 = b.top - base.top + 4;
                const mid = (y1 + y2) / 2;
                d += `M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`;
            }
            path.setAttribute('d', d);
        };

        const reveal = () => {
            if (still) return;
            const box = rows.getBoundingClientRect();
            const shown = Math.max(0, Math.min(1, (window.innerHeight * 0.75 - box.top) / box.height));
            thread.style.clipPath = `inset(0 0 ${(1 - shown) * 100}% 0)`;
        };

        new ResizeObserver(() => { trace(); reveal(); }).observe(rows);
        window.addEventListener('scroll', reveal, { passive: true });
    }
})();

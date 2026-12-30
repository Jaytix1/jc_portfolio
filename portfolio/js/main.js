/**
 * Portfolio JavaScript
 * Navigation, contact form and footer year.
 * The flowing lines are in flow.js.
 */
(function () {
    'use strict';

    const FORMSPREE_URL = 'https://formspree.io/f/xojppaqv';

    const navbar = document.getElementById('navbar');
    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('nav-menu');
    const navLinks = document.querySelectorAll('.nav-link');
    const sections = document.querySelectorAll('section[id]');

    // ---- Navigation ----
    // Case study pages have no menu button, so the toggle can be missing
    function setMenu(open) {
        if (!toggle || !menu) return;
        toggle.classList.toggle('active', open);
        menu.classList.toggle('active', open);
        navbar.classList.toggle('menu-open', open);
        toggle.setAttribute('aria-expanded', String(open));
    }

    if (toggle && menu) {
        toggle.addEventListener('click', () => setMenu(!menu.classList.contains('active')));
        navLinks.forEach(link => link.addEventListener('click', () => setMenu(false)));
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && menu.classList.contains('active')) {
                setMenu(false);
                toggle.focus();
            }
        });
    }

    function onScroll() {
        if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 50);

        const position = window.scrollY + 140;
        let current = '';
        sections.forEach(section => {
            if (position >= section.offsetTop) current = section.id;
        });
        navLinks.forEach(link => {
            link.classList.toggle('active', current !== '' && link.getAttribute('href') === `#${current}`);
        });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // ---- Contact form ----
    const form = document.getElementById('contact-form');
    if (form) {
        form.addEventListener('submit', async e => {
            e.preventDefault();
            const button = form.querySelector('button[type="submit"]');
            const label = button.textContent;
            button.textContent = 'Sending...';
            button.disabled = true;

            let sent = false;
            try {
                const response = await fetch(FORMSPREE_URL, {
                    method: 'POST',
                    headers: { 'Accept': 'application/json' },
                    body: new FormData(form)
                });
                sent = response.ok;
            } catch (error) {
                sent = false;
            }

            button.textContent = sent ? 'Message sent!' : 'Could not send, please try again';
            button.style.background = sent ? 'var(--success)' : 'var(--error)';
            button.disabled = sent;
            if (sent) form.reset();

            setTimeout(() => {
                button.textContent = label;
                button.style.background = '';
                button.disabled = false;
            }, 4000);
        });
    }

    // ---- Footer year ----
    const year = document.getElementById('current-year');
    if (year) year.textContent = new Date().getFullYear();
})();

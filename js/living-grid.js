/* Living Grid: the field filter and the light in the header. No dependencies. */
(function () {
	'use strict';

	var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
	var words = JSON.parse(document.getElementById('words').textContent);
	var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

	/* ---- Field filter ---- */

	var picks = $$('[data-pick]');
	var items = $$('[data-fields]');
	var groups = $$('[data-group]');
	var grid = document.getElementById('work-grid');
	var status = document.getElementById('status');
	var everything = status.textContent;
	var result = document.getElementById('result');
	var all = result.textContent;
	var bar = document.getElementById('switch-bar');
	var voices = $$('[data-voice]');
	var empty = document.querySelector('.roles .empty');
	var order = [], names = {}, current = '';

	$$('#hero-switch .chip').forEach(function (chip) {
		var key = chip.getAttribute('data-pick');
		if (key) { order.push(key); names[key] = chip.textContent.trim(); }
	});

	function has(el, attr, field) {
		return !field || el.getAttribute(attr).split(' ').indexOf(field) > -1;
	}

	function list(names) {
		return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' ' + words.and + ' ' + names[names.length - 1];
	}

	function describe(field) {
		var cards = $$('.card', grid).filter(function (c) { return has(c, 'data-fields', field); });
		var touched = order.filter(function (key) {
			return key !== field && cards.some(function (c) { return has(c, 'data-fields', key); });
		}).map(function (key) { return names[key]; });
		return {
			count: (cards.length === 1 ? words.one : words.many).replace('{n}', cards.length).replace('{field}', names[field]),
			mixed: touched.length ? words.mixed.replace('{list}', list(touched)) : ''
		};
	}

	function apply(field) {
		current = field;
		picks.forEach(function (p) {
			var on = p.getAttribute('data-pick') === field;
			if (p.classList.contains('chip')) p.setAttribute('aria-pressed', on ? 'true' : 'false');
			else p.hidden = on;
		});
		items.forEach(function (el) { el.hidden = !has(el, 'data-fields', field); });
		groups.forEach(function (g) {
			g.hidden = !$$('[data-fields]', g).some(function (el) { return !el.hidden; });
		});
		empty.hidden = $$('.role').some(function (el) { return !el.hidden; });
		$$('[data-map]').forEach(function (el) { el.classList.toggle('dim', !has(el, 'data-map', field)); });
		$$('[data-cell]').forEach(function (el) { el.classList.toggle('dim', !!field && el.getAttribute('data-cell') !== field); });
		cells.forEach(function (c) { c.el.classList.toggle('dim', !!field && c.field !== field); });
		voices.forEach(function (v) { v.classList.toggle('off', v.getAttribute('data-voice') !== field); });
		document.body.classList.toggle('filtered', !!field);
		var said = field && describe(field);
		status.textContent = field ? said.count + said.mixed + '.' : everything;
		result.textContent = field ? words.see + ' ' + said.count : all;
		var chip = bar.querySelector('.chip[aria-pressed="true"]'), row = bar.querySelector('.chips');
		turn(0, 'instant');
		if (chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
	}

	function grow() {
		if (calm.matches) return;
		grid.classList.remove('grow');
		void grid.offsetWidth;
		grid.classList.add('grow');
	}

	/* The page gets shorter above the reader, so bring back the section they were in. */
	function choose(field, from) {
		var section = null, inBar = !!(from && bar.contains(from));
		var inFields = !!(from && from.classList.contains('only'));
		$$('main > section, #contact').forEach(function (s) {
			if (s.getBoundingClientRect().top <= window.innerHeight * 0.4) section = s;
		});
		var spot = from ? from.getBoundingClientRect().top : 0;
		apply(field);
		if (from && !inBar && !inFields && from.offsetParent) {
			/* A longer heading must not push the button away from the finger. */
			window.scrollBy({ top: from.getBoundingClientRect().top - spot, behavior: 'instant' });
		}
		grow();
		if (section && (inBar || inFields)) {
			section.scrollIntoView({ behavior: 'auto', block: 'start' });
			if (inFields) section.querySelector('h2').focus({ preventScroll: true });
		}

		var url = new URL(window.location.href);
		if (field) url.searchParams.set('field', field); else url.searchParams.delete('field');
		window.history.replaceState(null, '', url);
	}

	document.addEventListener('click', function (e) {
		var pick = e.target.closest('[data-pick]');
		var cell = e.target.closest('[data-cell], .can [data-f]');
		if (!pick && !cell) return;
		var field = pick ? pick.getAttribute('data-pick') : cell.getAttribute('data-cell') || order[+cell.getAttribute('data-f')];
		choose(field === current ? '' : field, pick);
	});

	/* ---- Order of the projects: the page is written in the coolest one ---- */

	var sorter = document.getElementById('order');
	var coolest = $$('.card', grid);
	var orders = {
		cool: function () { return 0; },
		recent: function (a, b) {
			var x = a.getAttribute('data-when'), y = b.getAttribute('data-when');
			return x === y ? 0 : x < y ? 1 : -1; /* no date sorts last */
		},
		kpi: function (a, b) { return a.getAttribute('data-kpi') - b.getAttribute('data-kpi'); }
	};

	function sortBy(key) {
		sorter.value = key;
		coolest.slice().sort(orders[key]).forEach(function (card) { grid.appendChild(card); });
	}

	sorter.addEventListener('change', function () {
		sortBy(sorter.value);
		grow();
		var url = new URL(window.location.href);
		if (sorter.value === 'cool') url.searchParams.delete('order'); else url.searchParams.set('order', sorter.value);
		window.history.replaceState(null, '', url);
	});

	document.getElementById('more').addEventListener('click', function () {
		var next = $$('.card', grid)[7];
		grid.classList.remove('short');
		if (next) { next.setAttribute('tabindex', '-1'); next.focus({ preventScroll: true }); }
	});

	/* ---- Testimonials ---- */

	var track = document.querySelector('.track');
	var quotes = $$('figure', track), dots = $$('.dots i');
	var prev = document.getElementById('quote-prev'), next = document.getElementById('quote-next');
	var at = 0;

	function shown() { return quotes.filter(function (q) { return !q.hidden; }); }

	/* Match the buttons, the dots and (on a phone) the height to what is on screen. */
	function settle() {
		var box = track.getBoundingClientRect(), open = shown();
		if (!open.length || !box.width) return;
		var seen = open.filter(function (q) {
			var r = q.getBoundingClientRect();
			return Math.min(r.right, box.right) - Math.max(r.left, box.left) > r.width * 0.6;
		});
		if (seen.length) at = open.indexOf(seen[0]);
		quotes.forEach(function (q, i) {
			dots[i].hidden = q.hidden;
			dots[i].classList.toggle('on', seen.indexOf(q) > -1);
		});
		prev.parentNode.hidden = track.scrollWidth <= track.clientWidth + 2;
		prev.disabled = track.scrollLeft < 2;
		next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 2;
		var single = open[at].offsetWidth > track.clientWidth - 2 && open.length > 1;
		track.style.height = single ? open[at].offsetHeight + 'px' : '';
	}

	function turn(to, how) {
		var open = shown();
		if (!open.length) return;
		to = Math.max(0, Math.min(open.length - 1, to));
		track.scrollTo({ left: open[to].offsetLeft - open[0].offsetLeft, behavior: how || (calm.matches ? 'instant' : 'smooth') });
		settle();
	}

	prev.addEventListener('click', function () { turn(at - 1); });
	next.addEventListener('click', function () { turn(at + 1); });
	track.addEventListener('scroll', settle, { passive: true });
	window.addEventListener('resize', settle);
	if (document.fonts) document.fonts.ready.then(settle);
	settle();

	/* ---- Numbers that grow by one every day (days turn over at midnight in Brazil) ---- */

	$$('[data-since]').forEach(function (el) {
		var today = Math.floor((Date.now() - 3 * 36e5) / 864e5);
		var days = today - Date.parse(el.getAttribute('data-since') + 'T00:00:00Z') / 864e5;
		if (days > 0) el.textContent = +el.textContent + days;
	});

	/* ---- Studies: one open at a time, also where <details name> is not known yet ---- */

	var studies = $$('.studies details');
	studies.forEach(function (d) {
		d.addEventListener('toggle', function () {
			if (d.open) studies.forEach(function (other) { if (other !== d) other.open = false; });
		});
	});

	/* ---- CV window ---- */

	var cv = document.getElementById('cv');
	document.getElementById('cv-open').addEventListener('click', function () { cv.showModal(); });
	document.getElementById('cv-close').addEventListener('click', function () { cv.close(); });
	cv.addEventListener('click', function (e) { if (e.target === cv) cv.close(); }); /* the backdrop */

	/* ---- Language ----
	   Each language is a page of its own. The choice is kept in this browser
	   only; the head of the English page reads it on the next visit. */

	function remember(lang) { try { localStorage.setItem('lang', lang); } catch (e) { /* private window */ } }
	function chosen() { try { return localStorage.getItem('lang'); } catch (e) { return null; } }

	/* The links lead to the same field and section in the other language. */
	$$('a[data-lang]').forEach(function (a) {
		var home = a.getAttribute('href').split('#')[0], hash = a.hash;
		a.addEventListener('click', function () {
			remember(a.getAttribute('data-lang'));
			a.href = home + window.location.search + (hash || window.location.hash);
		});
	});

	/* Portuguese among the browser's languages, or a clock set to Brazil.
	   The clock stands in for the location, so no address is looked up. */
	function maybePortuguese() {
		var spoken = navigator.languages || [navigator.language || ''], zone = '';
		try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* old browser */ }
		return spoken.some(function (l) { return /^pt\b/i.test(l); }) ||
			/^Brazil\/|^America\/(Araguaina|Bahia|Belem|Boa_Vista|Campo_Grande|Cuiaba|Eirunepe|Fortaleza|Maceio|Manaus|Noronha|Porto_Acre|Porto_Velho|Recife|Rio_Branco|Santarem|Sao_Paulo)$/.test(zone);
	}

	var ask = document.getElementById('ask');
	if (ask && !chosen() && maybePortuguese()) {
		document.getElementById('ask-no').addEventListener('click', function () { ask.close(); });
		ask.addEventListener('click', function (e) { if (e.target === ask) ask.close(); });
		ask.addEventListener('close', function () { if (!chosen()) remember('en'); }); /* Esc counts as an answer too */
		ask.showModal();
	}

	/* ---- The bar appears once the header's own switch is gone ---- */

	new IntersectionObserver(function (entries) {
		var e = entries[0];
		bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0);
	}).observe(document.getElementById('hero-switch'));

	/* ---- The pointer is the sun ---- */

	var art = document.querySelector('svg.can');
	var hero = document.querySelector('.hero');
	var cells = $$('g.cell', art).map(function (g) {
		var f = g.querySelector('[data-f]');
		return {
			x: +g.getAttribute('data-x'), y: +g.getAttribute('data-y'),
			el: g, inner: g.firstElementChild, field: f ? order[+f.getAttribute('data-f')] : null
		};
	});
	var sun = [600, -500], goal = [0, 0], held = 0, frame = 0, visible = true;

	hero.addEventListener('pointermove', function (e) {
		var m = art.getScreenCTM();
		if (!m) return;
		goal = [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d];
		held = Date.now();
	});

	function shine() {
		frame = requestAnimationFrame(shine);
		var now = Date.now();
		if (now - held > 2500) goal = [Math.cos(now / 2600) * 420, Math.sin(now / 2600 * 0.7) * 300];
		sun = [sun[0] + (goal[0] - sun[0]) * 0.07, sun[1] + (goal[1] - sun[1]) * 0.07];
		cells.forEach(function (c) {
			var dx = c.x - sun[0], dy = c.y - sun[1];
			var k = Math.exp(-(dx * dx + dy * dy) / 26000);
			if (Math.abs(k - (c.k || 0)) < 0.002) return;
			c.k = k;
			c.inner.setAttribute('transform', 'scale(' + (1 - k * 0.13).toFixed(3) + ')');
			c.el.style.setProperty('--glint', (0.14 + k * 0.76).toFixed(2));
		});
	}

	function run() {
		cancelAnimationFrame(frame);
		if (calm.matches) {
			cells.forEach(function (c) { c.k = 0; c.inner.removeAttribute('transform'); c.el.style.removeProperty('--glint'); });
		} else if (visible) shine();
	}

	new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; run(); }).observe(hero);
	if (calm.addEventListener) calm.addEventListener('change', run);

	/* ---- Start ---- */

	var map = document.querySelector('.map');
	map.scrollLeft = map.scrollWidth; /* on a phone, start at today */

	var query = new URLSearchParams(window.location.search);
	var asked = query.get('field'), sorted = query.get('order');
	if (orders.hasOwnProperty(sorted)) sortBy(sorted); else sorter.value = 'cool'; /* browsers restore the last choice on reload */
	if (asked && order.indexOf(asked) > -1) apply(asked);
})();

/* hi-panes: article list on the left, opened article on the right.
 * The article is never copied: it stays where it is in the page and CSS shows it
 * in the right pane, so every button and shortcut keeps working. */
(function () {
	'use strict';

	const STORAGE_KEY = 'hi-panes-width';
	const MIN_PCT = 15;
	const MAX_PCT = 80;

	let cfg = null;
	let stream = null;
	let split = null;
	let empty = null;
	let media = null;
	let pct = 38;
	let frame = 0;

	function root() {
		return document.documentElement;
	}

	function loadWidth() {
		try {
			const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
			if (saved && saved.base === cfg.listWidth && typeof saved.pct === 'number') {
				return Math.min(MAX_PCT, Math.max(MIN_PCT, saved.pct));
			}
		} catch {
			// ignore a broken value
		}
		return cfg.listWidth;
	}

	function saveWidth() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ base: cfg.listWidth, pct }));
		} catch {
			// private mode: the width is simply not remembered
		}
	}

	function isOn() {
		return document.body.classList.contains('hi-panes');
	}

	/** Top of the pane: below the article list's top edge and below any sticky toolbar. */
	function paneTop() {
		let top = Math.max(0, stream.getBoundingClientRect().top);
		const nav = document.querySelector('.nav_menu');
		if (nav) {
			const position = getComputedStyle(nav).position;
			if (position === 'sticky' || position === 'fixed') {
				top = Math.max(top, nav.getBoundingClientRect().bottom);
			}
		}
		return Math.round(top);
	}

	function layout() {
		frame = 0;
		if (!isOn()) return;
		const left = stream.getBoundingClientRect().left;
		const available = Math.max(200, window.innerWidth - left);
		const listWidth = Math.round(available * pct / 100);
		const style = root().style;
		style.setProperty('--hp-list', listWidth + 'px');
		style.setProperty('--hp-left', Math.round(left + listWidth) + 'px');
		style.setProperty('--hp-top', paneTop() + 'px');
		split.setAttribute('aria-valuenow', String(Math.round(pct)));
		document.body.classList.toggle('hi-panes-empty', !stream.querySelector('.flux.active'));
	}

	function schedule() {
		if (!frame) frame = requestAnimationFrame(layout);
	}

	function enable() {
		document.body.classList.add('hi-panes');
		layout();
	}

	function disable() {
		document.body.classList.remove('hi-panes', 'hi-panes-empty');
		['--hp-list', '--hp-left', '--hp-top'].forEach((name) => root().style.removeProperty(name));
	}

	function update() {
		if (media.matches) {
			enable();
		} else {
			disable();
		}
	}

	function startDrag(event) {
		if (event.button !== 0) return;
		event.preventDefault();
		split.setPointerCapture(event.pointerId);
		document.body.classList.add('hi-panes-dragging');
		const left = stream.getBoundingClientRect().left;
		const available = Math.max(200, window.innerWidth - left);
		const move = (e) => {
			pct = Math.min(MAX_PCT, Math.max(MIN_PCT, (e.clientX - left) / available * 100));
			schedule();
		};
		const stop = () => {
			split.removeEventListener('pointermove', move);
			split.removeEventListener('pointerup', stop);
			split.removeEventListener('pointercancel', stop);
			document.body.classList.remove('hi-panes-dragging');
			saveWidth();
		};
		split.addEventListener('pointermove', move);
		split.addEventListener('pointerup', stop);
		split.addEventListener('pointercancel', stop);
	}

	function keyResize(event) {
		const step = event.shiftKey ? 5 : 1;
		if (event.key === 'ArrowLeft') pct = Math.max(MIN_PCT, pct - step);
		else if (event.key === 'ArrowRight') pct = Math.min(MAX_PCT, pct + step);
		else return;
		event.preventDefault();
		saveWidth();
		schedule();
	}

	function init() {
		cfg = window.context?.extensions?.hi_panes;
		stream = document.querySelector('main#stream.normal');
		if (!cfg || !stream || window.context.current_view !== 'normal' || document.body.dataset.hiPanes) return;
		document.body.dataset.hiPanes = '1';
		pct = loadWidth();

		split = document.createElement('div');
		split.id = 'hi-panes-split';
		split.setAttribute('role', 'separator');
		split.setAttribute('aria-orientation', 'vertical');
		split.setAttribute('aria-valuemin', String(MIN_PCT));
		split.setAttribute('aria-valuemax', String(MAX_PCT));
		split.setAttribute('aria-label', cfg.i18n?.split_label || '');
		split.tabIndex = 0;
		split.title = cfg.i18n?.split_title || '';
		split.addEventListener('pointerdown', startDrag);
		split.addEventListener('keydown', keyResize);
		split.addEventListener('dblclick', () => {
			pct = cfg.listWidth;
			saveWidth();
			schedule();
		});

		empty = document.createElement('div');
		empty.id = 'hi-panes-empty';
		empty.textContent = cfg.i18n?.empty || '';
		document.body.append(split, empty);

		media = window.matchMedia(`(min-width: ${Number(cfg.minWidth) || 1000}px)`);
		media.addEventListener('change', update);
		window.addEventListener('resize', schedule, { passive: true });
		window.addEventListener('scroll', schedule, { passive: true });
		document.addEventListener('freshrss:openArticle', schedule);
		new MutationObserver(schedule).observe(stream, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
		if ('ResizeObserver' in window) {
			const observer = new ResizeObserver(schedule);
			observer.observe(document.body);
			const aside = document.getElementById('aside_feed');
			if (aside) observer.observe(aside);
		}
		update();
	}

	if (window.context?.extensions) {
		init();
	} else {
		document.addEventListener('freshrss:globalContextLoaded', init);
		document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
	}
}());

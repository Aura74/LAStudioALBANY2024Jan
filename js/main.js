/* Albany – sidans beteenden. Inga bibliotek.

   Innehåll:
     1. Hjälpare och lagring
     2. Besked (toast)
     3. Tema och effektnivå
     4. Sidhuvud, meny och dialoger
     5. Framtoning och markering av aktuell del
     6. Borgarna: spara och filtrera
     7. Borgbladet (#borg=id, Bakåt stänger)
     8. Kartan
     9. Ritningen av borgen
    10. Mätning av bildfrekvens

   Texterna om borgarna kommer från js/data.js, som tools/build.cjs skriver. */

(() => {
  'use strict';

  /* ---------- 1. Hjälpare och lagring ---------- */
  const root = document.documentElement;
  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];
  const { borgar = [], delar = [] } = window.ALBANY ?? {};
  const byId = new Map(borgar.map((borg) => [borg.id, borg]));

  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(`albany:${key}`);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        return fallback; // Lagringen är avstängd eller värdet är trasigt
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(`albany:${key}`, JSON.stringify(value));
      } catch {
        /* Lagringen är avstängd: valet gäller bara det här besöket */
      }
    },
  };

  // Tema och effektnivå läses av skriptet i <head>, som vill ha rena strängar
  const saveRaw = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Lagringen är avstängd */
    }
  };

  const perf = () => root.dataset.perf;
  const calm = () => perf() === 'essential' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const emit = (name, detail) => document.dispatchEvent(new CustomEvent(`albany:${name}`, { detail }));

  // Popover med reserv för äldre webbläsare (klassen .is-open)
  const hasPopover = 'popover' in HTMLElement.prototype;
  const pop = {
    isOpen: (el) => (hasPopover ? el.matches(':popover-open') : el.classList.contains('is-open')),
    show(el) {
      if (pop.isOpen(el)) return;
      if (hasPopover) el.showPopover();
      else {
        el.classList.add('is-open');
        el.dispatchEvent(new Event('toggle'));
      }
    },
    hide(el) {
      if (!pop.isOpen(el)) return;
      if (hasPopover) el.hidePopover();
      else {
        el.classList.remove('is-open');
        el.dispatchEvent(new Event('toggle'));
      }
    },
  };

  if (!hasPopover) {
    for (const button of $$('[popovertarget]')) {
      const target = document.getElementById(button.getAttribute('popovertarget'));
      button.addEventListener('click', () => {
        if (button.getAttribute('popovertargetaction') === 'hide' || pop.isOpen(target)) pop.hide(target);
        else pop.show(target);
      });
    }
    document.addEventListener('pointerdown', (event) => {
      const fx = $('#fx');
      if (pop.isOpen(fx) && !event.target.closest('#fx, #fx-open')) pop.hide(fx);
    });
  }

  /* ---------- 2. Besked ---------- */
  const toasts = $('#toasts');

  // Ett öppet dialogfönster ligger över allt annat: beskedet måste in i det för att synas
  const placeToasts = () => {
    const host = $$('dialog[open]').at(-1) ?? document.body;
    if (toasts.parentElement !== host) host.append(toasts);
  };

  const toast = (message, action) => {
    placeToasts();
    const item = document.createElement('div');
    item.className = 'toast';
    item.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = message;
    item.append(text);

    let timer = 0;
    const remove = () => {
      clearTimeout(timer);
      item.remove();
    };
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast__action';
      button.textContent = action.label;
      button.addEventListener('click', () => {
        remove();
        action.run();
      });
      item.append(button);
    }
    toasts.append(item);
    while (toasts.children.length > 2) toasts.firstElementChild.remove();
    timer = setTimeout(remove, action ? 12000 : 3200);
  };

  /* ---------- 3. Tema och effektnivå ---------- */
  const themeButton = $('#theme-toggle');
  const themeMeta = $('meta[name="theme-color"]');

  const paintTheme = () => {
    const dark = root.dataset.theme === 'dark';
    themeButton.setAttribute('aria-label', dark ? 'Byt till ljust läge' : 'Byt till mörkt läge');
    themeMeta.content = dark ? '#11161c' : '#f4f0e8';
  };

  themeButton.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    saveRaw('theme', root.dataset.theme);
    paintTheme();
    emit('theme', root.dataset.theme);
  });
  paintTheme();

  const fx = $('#fx');
  const PERF_NAMES = { essential: 'Essential', balanced: 'Balanced', cinematic: 'Cinematic' };

  const paintPerf = () => {
    for (const radio of $$('input[name="perf"]', fx)) radio.checked = radio.value === perf();
  };

  const setPerf = (mode, { quiet = false } = {}) => {
    if (!PERF_NAMES[mode]) return;
    root.dataset.perf = mode;
    delete root.dataset.perfAuto;
    saveRaw('albany:perf', mode);
    paintPerf();
    emit('perf', mode);
    if (!quiet) toast(`Effekter: ${PERF_NAMES[mode]}`);
  };

  fx.addEventListener('change', (event) => {
    if (event.target.name === 'perf') setPerf(event.target.value);
  });
  paintPerf();

  /* ---------- 4. Sidhuvud, meny och dialoger ---------- */
  const header = $('#site-header');
  const sentinel = $('#top-sentinel');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      const scrolled = !entries.at(-1).isIntersecting;
      header.classList.toggle('is-stuck', scrolled);
      root.classList.toggle('is-scrolled', scrolled); // de flytande knapparna visas
    }).observe(sentinel);
  } else {
    header.classList.add('is-stuck');
    root.classList.add('is-scrolled');
  }

  const menu = $('#menu');
  $('#menu-open').addEventListener('click', () => menu.showModal());
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) menu.close();
  });

  // Dialoger som koden stänger själv, utan att historiken ska röras
  const silent = new WeakSet();
  const closeSilently = (dialog) => {
    if (!dialog.open) return;
    silent.add(dialog);
    dialog.close();
  };

  for (const dialog of $$('dialog')) {
    let openedAt = 0;
    new MutationObserver(() => {
      if (dialog.open) openedAt = performance.now();
    }).observe(dialog, { attributes: true, attributeFilter: ['open'] });

    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) dialog.close();
      // Klick på den mörka ytan utanför. Det andra klicket i ett dubbelklick räknas inte.
      else if (event.target === dialog && performance.now() - openedAt > 400) dialog.close();
    });
    dialog.addEventListener('close', () => setTimeout(placeToasts));
  }

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open]');
    if (opener) document.getElementById(opener.dataset.open)?.showModal();
  });

  /* ---------- 5. Framtoning och markering av aktuell del ---------- */
  if ('IntersectionObserver' in window) {
    root.classList.add('reveal-on');
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          reveal.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    for (const element of $$('[data-reveal]')) reveal.observe(element);

    const links = new Map($$('.nav__link').map((link) => [link.getAttribute('href').slice(1), link]));
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          for (const [id, link] of links) {
            const current = id === entry.target.id;
            link.classList.toggle('is-current', current);
            if (current) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
          }
        }
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    // Hjälten bevakas också, annars sitter markeringen kvar när man rullar upp igen
    for (const section of $$('main > section[id]')) spy.observe(section);
  }

  /* ---------- 6. Borgarna: spara och filtrera ---------- */
  const saved = new Set(store.get('saved', []).filter((id) => byId.has(id)));
  const list = $('#castles');
  const cards = $$('.castle', list);
  const empty = $('#castles-empty');
  const countLine = $('#castle-count');
  const chips = $$('.chip[data-filter]');
  const FILTERS = { alla: 'alla', kunglig: 'kungliga', ruin: 'ruiner', prakt: 'praktslott', film: 'filmade', sparade: 'sparade' };
  let filter = 'alla';

  const matches = (card, name) =>
    name === 'alla' || (name === 'sparade' ? saved.has(card.dataset.id) : card.dataset.tags.split(' ').includes(name));

  const paintSaved = () => {
    for (const button of $$('[data-save]')) {
      const on = saved.has(button.dataset.save);
      const name = byId.get(button.dataset.save)?.namn ?? '';
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', on ? `Ta bort ${name} från sparade` : `Spara ${name}`);
    }
    for (const dot of $$('.map__dot')) dot.classList.toggle('is-saved', saved.has(dot.dataset.id));
    for (const chip of chips) {
      $('.chip__count', chip).textContent = cards.filter((card) => matches(card, chip.dataset.filter)).length;
    }
  };

  const paintFilter = ({ first = false } = {}) => {
    let shown = 0;
    for (const card of cards) {
      const show = matches(card, filter);
      card.hidden = !show;
      if (!show) continue;
      shown += 1;
      // Ett kort som filtreras fram ska inte vänta på att rullas in
      if (!first) card.classList.add('is-in');
    }
    for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.filter === filter));
    empty.hidden = shown > 0;
    countLine.textContent =
      filter === 'alla' ? `Visar alla ${cards.length} borgar` : `Visar ${shown} av ${cards.length} borgar: ${FILTERS[filter]}`;
  };

  const setFilter = (name) => {
    if (!FILTERS[name]) return;
    filter = name;
    if (document.startViewTransition && !calm()) {
      // Ett avbrutet byte (nytt klick mitt i) är inget fel
      const transition = document.startViewTransition(() => paintFilter());
      transition.ready.catch(() => {});
      transition.finished.catch(() => {});
    } else {
      paintFilter();
    }
  };

  const toggleSaved = (id, button) => {
    const borg = byId.get(id);
    if (!borg) return;
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    store.set('saved', [...saved]);
    paintSaved();
    if (filter === 'sparade') paintFilter();
    if (button && saved.has(id)) {
      button.classList.remove('is-pulse');
      requestAnimationFrame(() => button.classList.add('is-pulse'));
    }
    emit('saved', [...saved]);
    return saved.has(id);
  };

  for (const chip of chips) chip.addEventListener('click', () => setFilter(chip.dataset.filter));

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-save]');
    if (!button) return;
    const on = toggleSaved(button.dataset.save, button);
    toast(on ? `${byId.get(button.dataset.save).namn} är sparad` : 'Borttagen från sparade');
  });

  paintSaved();
  paintFilter({ first: true });

  /* ---------- 7. Borgbladet ---------- */
  const sheet = $('#sheet');
  const el = {
    img: $('#sheet-img'),
    credit: $('#sheet-credit'),
    meta: $('#sheet-meta'),
    title: $('#sheet-title'),
    tagline: $('#sheet-tagline'),
    text: $('#sheet-text'),
    facts: $('#sheet-facts'),
    save: $('#sheet-save'),
    wiki: $('#sheet-wiki'),
    note: $('#sheet-note'),
    prev: $('#sheet-prev'),
    next: $('#sheet-next'),
    body: $('#sheet-body'),
    panel: $('#sheet-panel'),
  };
  let current = null;
  let opener = null;
  let afterClose = null;
  let closing = false;

  const hashId = () => {
    const match = /^#borg=([\w-]+)$/.exec(location.hash);
    return match && byId.has(match[1]) ? match[1] : null;
  };

  const neighbour = (step) => {
    const index = borgar.indexOf(current);
    return borgar[(index + step + borgar.length) % borgar.length];
  };

  const paintSheetSave = () => {
    const on = saved.has(current.id);
    el.save.setAttribute('aria-pressed', String(on));
    $('span', el.save).textContent = on ? 'Sparad' : 'Spara';
  };

  const renderSheet = (borg) => {
    current = borg;
    const [width, height] = borg.bild.matt;
    el.img.width = width;
    el.img.height = height;
    el.img.style.objectPosition = borg.bild.fokus;
    el.img.alt = borg.bild.alt;
    el.img.src = borg.bild.src;
    el.credit.textContent = borg.bild.kredit;
    el.credit.href = borg.bild.sida;
    el.meta.textContent = `${borg.nr} · ${borg.trakt} · ${borg.tid}`;
    el.title.textContent = borg.namn;
    el.tagline.textContent = borg.rad;
    el.text.innerHTML = borg.text.map((paragraph) => `<p>${esc(paragraph)}</p>`).join('');
    el.facts.innerHTML = borg.fakta
      .map(([label, value]) => `<div class="facts__row"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
      .join('');
    el.wiki.href = borg.wiki;
    el.wiki.textContent = `${borg.namn} på engelska Wikipedia`;
    el.note.textContent = '';
    $('span', el.prev).textContent = neighbour(-1).namn;
    $('span', el.next).textContent = neighbour(1).namn;
    paintSheetSave();
    el.body.scrollTop = 0;
    el.panel.scrollTop = 0;
    document.title = `${borg.namn} – Albany`;
  };

  const showSheet = (id) => {
    const borg = byId.get(id);
    if (!borg) return;
    renderSheet(borg);
    if (sheet.open) return;
    opener = document.activeElement;
    for (const dialog of $$('dialog[open]')) closeSilently(dialog);
    sheet.showModal();
  };

  // Två sorters historikpost: 'nav' (öppnad med en länk: Stäng = Bakåt) och
  // 'root' (sidan laddades på borgens adress: Stäng tar bara bort ankaret).
  const syncSheet = () => {
    const id = hashId();
    if (id) {
      if (!history.state?.sheet) history.replaceState({ sheet: 'nav' }, '');
      showSheet(id);
    } else if (sheet.open) {
      // Bakåt-knappen eller en vanlig ankarlänk medan bladet är öppet
      closeSilently(sheet);
      finishClose();
    } else if (closing) {
      closing = false;
      finishClose();
    }
  };

  const finishClose = () => {
    document.title = 'Albany – Skottlands slott och borgar';
    const target = opener?.isConnected ? opener : $(`.castle[data-id="${current?.id}"] .castle__link`);
    const run = afterClose;
    afterClose = null;
    opener = null;
    if (run) setTimeout(run, 60);
    else if (target && !target.closest('[hidden]')) target.focus({ preventScroll: true });
  };

  sheet.addEventListener('close', () => {
    if (silent.delete(sheet)) return;
    if (history.state?.sheet === 'nav') {
      closing = true;
      history.back(); // hashchange gör resten
    } else {
      history.replaceState(null, '', location.pathname + location.search);
      finishClose();
    }
  });

  window.addEventListener('hashchange', syncSheet);

  const openSheet = (id) => {
    if (!byId.has(id)) return;
    if (hashId() === id) showSheet(id);
    else location.hash = `borg=${id}`;
  };

  const step = (direction) => {
    const borg = neighbour(direction);
    history.replaceState({ sheet: history.state?.sheet ?? 'nav' }, '', `#borg=${borg.id}`);
    renderSheet(borg);
  };

  el.prev.addEventListener('click', () => step(-1));
  el.next.addEventListener('click', () => step(1));
  sheet.addEventListener('keydown', (event) => {
    if (event.target.closest('input, textarea')) return;
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  });

  el.save.addEventListener('click', () => {
    toggleSaved(current.id);
    paintSheetSave();
    el.note.textContent = saved.has(current.id) ? 'Sparad.' : 'Borttagen från sparade.';
  });

  $('#sheet-share').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      el.note.textContent = 'Länken är kopierad.';
    } catch {
      el.note.textContent = `Kopiera adressen i adressfältet: ${location.href}`;
    }
  });

  /* ---------- 8. Kartan ---------- */
  const dots = new Map($$('.map__dot').map((dot) => [dot.dataset.id, dot]));
  const rows = new Map($$('.map__row').map((row) => [row.dataset.id, row]));

  // Punkten och raden för samma borg lyser tillsammans. Pekaren och fokus hålls isär:
  // en punkt som fått fokus ("Visa på kartan") ska inte slockna för att pekaren råkar
  // stå över en annan rad.
  const marked = { pointer: null, focus: null };
  const markOnMap = (source, id) => {
    marked[source] = id;
    for (const group of [dots, rows]) {
      for (const [key, element] of group) element.classList.toggle('is-active', key === marked.pointer || key === marked.focus);
    }
  };

  for (const group of [dots, rows]) {
    for (const [id, element] of group) {
      element.addEventListener('pointerenter', () => markOnMap('pointer', id));
      element.addEventListener('pointerleave', () => markOnMap('pointer', null));
      element.addEventListener('focus', () => markOnMap('focus', id));
      element.addEventListener('blur', () => markOnMap('focus', null));
      element.addEventListener('click', () => openSheet(id));
    }
  }

  const showOnMap = (id) => {
    const dot = dots.get(id);
    if (!dot) return;
    const go = () => {
      $('#map').scrollIntoView({ behavior: 'instant', block: 'center' });
      dot.focus({ preventScroll: true });
    };
    if (sheet.open) {
      afterClose = go;
      sheet.close();
    } else {
      go();
    }
  };

  $('#sheet-map').addEventListener('click', () => showOnMap(current.id));

  /* ---------- 9. Ritningen av borgen ---------- */
  const anatomy = $('#anatomy');
  const scroller = $('.anatomy__scroller', anatomy);
  const partText = { no: $('#part-no'), term: $('#part-term'), eng: $('#part-eng'), text: $('#part-text') };

  const selectPart = (id, { scroll = true } = {}) => {
    const index = delar.findIndex((del) => del.id === id);
    if (index < 0) return;
    const del = delar[index];
    for (const button of $$('[data-part]', anatomy)) {
      if (button.matches('button')) button.setAttribute('aria-pressed', String(button.dataset.part === id));
      else button.classList.toggle('is-active', button.dataset.part === id);
    }
    partText.no.textContent = `Del ${index + 1} av ${delar.length}`;
    partText.term.textContent = del.namn;
    partText.eng.textContent = del.eng;
    partText.text.textContent = del.text;

    // På smala skärmar är ritningen bredare än rutan: rulla fram den valda punkten
    const dot = $(`.anatomy__dot[data-part="${id}"]`, anatomy);
    if (scroll && dot && scroller.scrollWidth > scroller.clientWidth) {
      scroller.scrollTo({ left: dot.offsetLeft - scroller.clientWidth / 2, behavior: calm() ? 'instant' : 'smooth' });
    }
  };

  anatomy.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-part]');
    if (button) selectPart(button.dataset.part, { scroll: button.matches('.anatomy__pick') });
  });
  if (delar.length) selectPart(delar[0].id, { scroll: false });

  const showPart = (id) => {
    if (!delar.some((del) => del.id === id)) return;
    $('#anatomin').scrollIntoView({ behavior: 'instant', block: 'start' });
    selectPart(id);
  };

  /* ---------- 10. Mätning av bildfrekvens ---------- */
  // Frågar högst en gång per nivå. Ett eget val av Balanced eller Essential ifrågasätts aldrig.
  const probe = () => {
    const tier = perf();
    const auto = 'perfAuto' in root.dataset;
    const offer = tier === 'cinematic' ? 'balanced' : tier === 'balanced' && auto ? 'essential' : null;
    const limit = tier === 'cinematic' ? 45 : 30;
    if (!offer || store.get(`fpsAsked:${tier}`, false) || document.hidden) return;

    let frames = 0;
    let start = 0;
    const tick = (time) => {
      start ||= time;
      frames += 1;
      if (time - start < 2000) {
        requestAnimationFrame(tick);
        return;
      }
      const fps = (frames - 1) / ((time - start) / 1000);
      if (fps >= limit || document.hidden || perf() !== tier) return;
      store.set(`fpsAsked:${tier}`, true);
      toast('Sidan går lite trögt på den här datorn.', {
        label: `Byt till ${PERF_NAMES[offer]}`,
        run: () => setPerf(offer),
      });
    };
    requestAnimationFrame(tick);
  };
  window.addEventListener('load', () => setTimeout(probe, 1500), { once: true });

  /* ---------- Start ---------- */
  window.Albany = Object.freeze({
    esc,
    toast,
    pop,
    perf,
    openSheet,
    showOnMap,
    showPart,
    setFilter: (name) => {
      setFilter(name);
      $('#borgarna').scrollIntoView({ behavior: 'instant', block: 'start' });
    },
    saved: () => [...saved],
  });

  // Sidan kan ha laddats direkt på en borgs adress
  if (hashId()) {
    history.replaceState({ sheet: 'root' }, '');
    showSheet(hashId());
  }
})();

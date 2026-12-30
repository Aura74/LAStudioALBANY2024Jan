/* Albany – Borgvakten, sidans guide.

   Två lägen:
     - Med en nyckel i js/apikey.js (ligger inte i git) svarar Gemini, med sidans
       egna texter som underlag.
     - Utan nyckel, eller när tjänsten inte svarar, svarar en inbyggd reserv som
       letar i samma texter.

   Svaren kan sluta med knappar: [BORG:id], [KARTA:id], [DEL:id], [FILTER:namn].
   Ingenting på sidan ändras förrän besökaren trycker på en knapp. */

(() => {
  'use strict';

  const app = window.Albany;
  const data = window.ALBANY;
  const chat = document.getElementById('chat');
  if (!app || !data || !chat) return;

  const $ = (selector, context = document) => context.querySelector(selector);
  const log = $('#chat-log');
  const form = $('#chat-form');
  const input = $('#chat-input');
  const status = $('#chat-status');
  const { esc, pop } = app;

  const MODELS = ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
  const FILTERS = { kunglig: 'Kungliga borgar', ruin: 'Ruiner', prakt: 'Praktslott', film: 'Borgar på film', sparade: 'Dina sparade' };
  const TIPS = ['Vilken borg byggde hertigen av Albany?', 'Vilka borgar har varit med på film?', 'Vad är ett fällgaller?', 'Vad betyder Albany?'];

  const fold = (text) =>
    String(text)
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '');

  /* ---------- Samtalet sparas under besöket ---------- */
  let turns = [];
  try {
    turns = JSON.parse(sessionStorage.getItem('albany:chat') || '[]').filter((turn) => turn?.role && typeof turn.text === 'string');
  } catch {
    turns = []; // Lagringen är avstängd eller värdet är trasigt
  }
  const remember = () => {
    try {
      sessionStorage.setItem('albany:chat', JSON.stringify(turns.slice(-16)));
    } catch {
      /* Lagringen är avstängd: samtalet finns bara på skärmen */
    }
  };

  /* ---------- Knappar i svaren ---------- */
  const borg = (id) => data.borgar.find((item) => item.id === id);
  const del = (id) => data.delar.find((item) => item.id === id);

  const ACTIONS = {
    BORG: (id) => borg(id) && { label: `Öppna ${borg(id).namn}`, run: () => app.openSheet(id) },
    KARTA: (id) => borg(id) && { label: `Visa ${borg(id).kort} på kartan`, run: () => app.showOnMap(id) },
    DEL: (id) => del(id) && { label: `Visa ${del(id).namn.toLowerCase()} i ritningen`, run: () => app.showPart(id) },
    FILTER: (id) => FILTERS[id] && { label: FILTERS[id], run: () => app.setFilter(id) },
  };

  // Plockar ut giltiga knappar och tar bort allt annat inom hakparentes ur texten
  const parse = (raw) => {
    const actions = [];
    const seen = new Set();
    for (const [, kind, id] of raw.matchAll(/\[(BORG|KARTA|DEL|FILTER):\s*([\w-]+)\s*\]/gi)) {
      const key = `${kind.toUpperCase()}:${id.toLowerCase()}`;
      const action = ACTIONS[kind.toUpperCase()](id.toLowerCase());
      if (action && !seen.has(key) && actions.length < 3) {
        seen.add(key);
        actions.push({ ...action, key });
      }
    }
    const text = raw
      .replace(/\[[^\]\n]{0,40}\]/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return { text: text || 'Här är det jag hittade:', actions };
  };

  const format = (text) =>
    esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');

  /* ---------- Rita ---------- */
  const bubble = (role, html) => {
    const item = document.createElement('div');
    item.className = `chat__msg chat__msg--${role}`;
    item.innerHTML = html;
    log.append(item);
    return item;
  };

  const scrollToEnd = (item) => {
    // Ett långt svar ska börja läsas uppifrån, inte nedifrån
    if (item) log.scrollTop = Math.max(0, item.offsetTop - 12);
    else log.scrollTop = log.scrollHeight;
  };

  const showBot = (raw, previous) => {
    const { text, actions } = parse(raw);
    const item = bubble('bot', format(text));
    if (actions.length) {
      const row = document.createElement('div');
      row.className = 'chat__acts';
      for (const action of actions) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'chat__act';
        button.textContent = action.label;
        button.addEventListener('click', () => {
          // På en telefon täcker chatten hela skärmen: stäng den först
          if (matchMedia('(width <= 480px)').matches) pop.hide(chat);
          action.run();
        });
        row.append(button);
      }
      item.append(row);
    }
    scrollToEnd(previous);
  };

  const showTips = () => {
    const row = document.createElement('div');
    row.className = 'chat__tips';
    for (const tip of TIPS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chat__tip';
      button.textContent = tip;
      button.addEventListener('click', () => ask(tip));
      row.append(button);
    }
    log.append(row);
  };

  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    showBot('Hej! Jag är Borgvakten. Fråga mig om de tolv borgarna, om borgens delar eller om namnet Albany.');
    if (turns.length) {
      for (const turn of turns) {
        if (turn.role === 'user') bubble('user', esc(turn.text));
        else showBot(turn.text);
      }
      scrollToEnd();
    } else {
      showTips();
    }
  };

  /* ---------- Underlaget: samma texter som sidan visar ---------- */
  const pageText = (selector) =>
    [...document.querySelectorAll(selector)].map((node) => node.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);

  const knowledge = () => {
    const castles = data.borgar
      .map(
        (item) =>
          `${item.namn} (id: ${item.id}). ${item.trakt}, ${item.tid}. Grupper: ${item.taggar.join(', ')}. ${item.rad} ` +
          `${item.text.join(' ')} Fakta: ${item.fakta.map(([label, value]) => `${label}: ${value}`).join('; ')}.`,
      )
      .join('\n');
    const parts = data.delar.map((item) => `${item.namn} (id: ${item.id}, engelska: ${item.eng}). ${item.text}`).join('\n');
    const saved = app
      .saved()
      .map((id) => borg(id)?.namn)
      .filter(Boolean);
    return [
      'BORGARNA:',
      castles,
      'BORGENS DELAR:',
      parts,
      'NAMNET:',
      ...pageText('#namnet .name, #namnet .names-note__item'),
      'HERTIGARNA AV ALBANY:',
      ...pageText('#hertigarna .timeline__item'),
      'SÄGNER (inte belagd historia):',
      ...pageText('#sagner .legend__tag, #sagner .legend__title, #sagner .legend__text'),
      `BESÖKARENS SPARADE BORGAR: ${saved.length ? saved.join(', ') : 'inga än'}.`,
    ].join('\n');
  };

  const systemPrompt = () =>
    [
      'Du är Borgvakten, guiden på webbsidan Albany om Skottlands slott och borgar. Sidan är en designstudie, ingen turistbyrå.',
      'Svara på svenska, vänligt och kort: högst fyra meningar, utan rubriker och listor.',
      'Använd bara underlaget nedan. Står svaret inte där säger du det rakt ut och gissar inte. Öppettider, priser och biljetter vet du inget om: hänvisa till den som förvaltar borgen.',
      'Kalla sägner för sägner. Be aldrig om personuppgifter.',
      'När det passar avslutar du med högst två knappar på en egen rad, skrivna exakt så här: [BORG:id] öppnar borgens blad, [KARTA:id] visar borgen på kartan, [DEL:id] visar en del i ritningen, [FILTER:kunglig], [FILTER:ruin], [FILTER:prakt], [FILTER:film] eller [FILTER:sparade] filtrerar listan.',
      'Använd bara id som finns i underlaget. Skriv aldrig id eller hakparenteser i löptexten, och nämn borgar vid namn.',
      '',
      knowledge(),
    ].join('\n');

  /* ---------- Gemini ---------- */
  let keyReady = null;
  const loadKey = () => {
    keyReady ??= new Promise((resolve) => {
      if (window.GEMINI_API_KEY) return resolve();
      const script = document.createElement('script');
      script.src = 'js/apikey.js';
      // Filen saknas på en publicerad sida. Det är väntat: reserven svarar då.
      script.onload = script.onerror = () => resolve();
      document.head.append(script);
      return undefined;
    });
    return keyReady;
  };

  const askGemini = async () => {
    await loadKey();
    const key = window.GEMINI_API_KEY;
    if (!key) return null;

    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: turns.slice(-10).map((turn) => ({ role: turn.role === 'user' ? 'user' : 'model', parts: [{ text: turn.text }] })),
      generationConfig: { temperature: 0.4, maxOutputTokens: 400 },
    });

    for (const model of MODELS) {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-goog-api-key': key },
          body,
          signal: AbortSignal.timeout(12000),
        });
        // Fel på nyckeln: ingen annan modell hjälper
        if (response.status === 400 || response.status === 403) {
          console.warn(`Borgvakten: nyckeln godtogs inte (${response.status}). Reserven svarar.`);
          return null;
        }
        if (!response.ok) continue;
        const answer = await response.json();
        const text = (answer.candidates?.[0]?.content?.parts ?? [])
          .map((part) => part.text ?? '')
          .join('')
          .trim();
        if (text) return text;
      } catch (error) {
        console.warn(`Borgvakten: ${model} svarade inte (${error.name}).`);
      }
    }
    return null;
  };

  /* ---------- Reserven: svarar ur sidans egna texter ---------- */
  const names = (items) => new Intl.ListFormat('sv', { type: 'conjunction' }).format(items.map((item) => item.namn));
  const tagged = (tag) => data.borgar.filter((item) => item.taggar.includes(tag));

  const findCastle = (q) =>
    data.borgar.find((item) => {
      const words = [item.namn, item.kort, item.id.replace(/-/g, ' ')].map(fold);
      return words.some((word) => q.includes(word)) || q.includes(fold(item.namn).replace(/ (castle|palace)$/, ''));
    });

  const findPart = (q) =>
    data.delar.find((item) => new RegExp(`\\b${fold(item.namn).slice(0, -1)}|\\b${fold(item.eng)}`).test(q));

  const offline = (question) => {
    const q = fold(question);
    const castle = findCastle(q);
    const part = findPart(q);

    if (/\b(oppet|oppettid|biljett|pris|kostar|intrade|boka)/.test(q)) {
      return 'Öppettider, priser och biljetter har jag inte. Fråga den som förvaltar borgen: det står i faktarutan på varje borgs blad.';
    }
    if (/\bsparad|\bsparat|\bmina\b/.test(q)) {
      const saved = app.saved().map(borg).filter(Boolean);
      return saved.length
        ? `Du har sparat ${names(saved)}.\n[FILTER:sparade]`
        : 'Du har inte sparat någon borg än. Tryck på hjärtat på ett kort så hamnar den här.';
    }
    if (castle && /\b(var |ligger|karta|hitta)/.test(q)) {
      return `${castle.namn} ligger i ${castle.trakt}.\n[KARTA:${castle.id}] [BORG:${castle.id}]`;
    }
    if (castle) {
      return `**${castle.namn}** (${castle.trakt}, ${castle.tid}). ${castle.text[0]}\n[BORG:${castle.id}] [KARTA:${castle.id}]`;
    }
    if (part) return `**${part.namn}** (${part.eng}). ${part.text}\n[DEL:${part.id}]`;

    if (/\bfilm|\bserie|\btv\b|inspel|monty|outlander|thrones|highlander|bond/.test(q)) {
      return `På film och i tv-serier syns ${names(tagged('film'))}.\n[FILTER:film]`;
    }
    if (/\bruin/.test(q)) return `Ruinerna på sidan är ${names(tagged('ruin'))}.\n[FILTER:ruin]`;
    if (/\bkung|\bdrottning|\bkunglig|\bmaria stuart/.test(q)) {
      return `De kungliga borgarna är ${names(tagged('kunglig'))}.\n[FILTER:kunglig]`;
    }
    if (/\bprakt|\bslott\b|\bfinast|\bvackrast|\bsaga|\bsago/.test(q)) {
      return `Praktslotten med tinnar och torn är ${names(tagged('prakt'))}. Vilket som är vackrast får du avgöra själv.\n[FILTER:prakt]`;
    }
    if (/\bfable|\balbion/.test(q)) {
      return 'Albion är det äldsta kända namnet på ön Storbritannien, och så heter också sagolandet i spelserien Fable. Albany är ett besläktat ord: det kommer av Alba, det gaeliska namnet på Skottland.';
    }
    if (/\bhertig|\bduke|\brobert stewart|\bregent/.test(q)) {
      return 'Titeln hertig av Albany delades ut första gången 1398, till Robert Stewart, bror till kung Robert III. Han lät bygga Doune Castle i den form borgen har i dag. Hela raden av hertigar finns under rubriken Hertigarna.\n[BORG:doune]';
    }
    if (/\balbany|\balba\b|\bnamn|\bbetyder|\bnew york/.test(q)) {
      return 'Albany är den engelska formen av Alba, det gaeliska namnet på Skottland. Som hertigdöme betydde det landet norr om floden Forth. Staden Albany i New York har namnet från hertigen av York och Albany.';
    }
    if (/\bsagen|\bsagn|\bspok|\bdjavul|\blegend|\bkronika/.test(q)) {
      return 'Sidan berättar tre sägner: kortspelet med djävulen på Glamis, pojken som talade med fåglarna vid Eilean Donan och den svältande prinsen på Falkland. Ingen av dem går att belägga.\n[BORG:glamis] [BORG:eilean-donan] [BORG:falkland]';
    }
    if (/\btornhus|\b800\b/.test(q)) {
      return 'Tornhuset var den vanligaste borgtypen bland skotska adelsmän under senmedeltiden: omkring 800 byggdes. Craigievar är ett sent och praktfullt exempel.\n[BORG:craigievar]';
    }
    if (/\bhur manga|\balla borgar|\bvilka borgar|\blista/.test(q)) {
      return `Sidan har ${data.borgar.length} borgar: ${names(data.borgar)}.`;
    }
    if (/^(hej|hejsan|tja|hallo|god (dag|kvall|morgon))\b/.test(q)) {
      return 'Hej! Fråga mig om en borg, om en del av borgen eller om vad Albany betyder.';
    }
    if (/\btack\b/.test(q)) return 'Varsågod! Hojta om du undrar något mer.';
    return 'Det har jag inget bra svar på här. Jag kan svara om de tolv borgarna, borgens delar, hertigarna av Albany och namnets historia.';
  };

  /* ---------- Fråga ---------- */
  // Allt som liknar ett personnummer stoppas här och skickas aldrig vidare
  const PERSONAL = /\b(?:19|20)?\d{6}[-+ ]?\d{4}\b/;
  let busy = false;

  async function ask(raw) {
    const question = raw.trim().slice(0, 300);
    if (!question || busy) return;
    start();
    $('.chat__tips', log)?.remove();

    if (PERSONAL.test(question)) {
      bubble('user', '<em>(meddelandet visas inte)</em>');
      showBot('Det där såg ut som ett personnummer, så jag sparade det inte och skickade det ingenstans. Skriv inga personuppgifter här.');
      return;
    }

    busy = true;
    const mine = bubble('user', esc(question));
    turns.push({ role: 'user', text: question });
    const typing = bubble('bot chat__msg--typing', 'Borgvakten bläddrar i rullorna …');
    log.setAttribute('aria-busy', 'true');
    scrollToEnd();

    try {
      let answer = await askGemini();
      if (answer) {
        status.textContent = 'Svarar med Gemini';
      } else {
        answer = offline(question);
        status.textContent = 'Svarar ur sidans egna texter';
      }
      typing.remove();
      turns.push({ role: 'bot', text: answer });
      remember();
      showBot(answer, mine);
    } catch (error) {
      console.warn('Borgvakten:', error);
      typing.remove();
      showBot('Något gick fel hos mig. Försök gärna igen.', mine);
    } finally {
      busy = false;
      log.removeAttribute('aria-busy');
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = input.value;
    input.value = '';
    ask(question);
  });

  /* ---------- Öppna och stänga ---------- */
  chat.addEventListener('toggle', () => {
    if (!pop.isOpen(chat)) return;
    start();
    loadKey();
    // På pekskärm får tangentbordet vänta tills besökaren själv trycker i fältet
    if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !pop.isOpen(chat) || document.querySelector('dialog[open]')) return;
    pop.hide(chat);
    document.getElementById('chat-open').focus();
  });

  window.AlbanyChat = Object.freeze({ ask, offline, isOpen: () => pop.isOpen(chat) });
})();

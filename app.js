(() => {
  'use strict';

  const SEED = window.SEED;
  const KEY = 'bj-guide-data';
  const BJ = 'Asia/Shanghai'; // Beijing time, UTC+8 all year
  const APP_VERSION = '2.1.0';

  /* ================= Storage ================= */
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let state;

  function freshState() {
    return { seedVersion: SEED.version, trip: clone(SEED.trip), items: clone(SEED.items), deleted: [] };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? JSON.parse(raw) : freshState();
    } catch (e) {
      state = freshState();
    }
    state.items = state.items || [];
    state.deleted = state.deleted || [];
    state.trip = state.trip || clone(SEED.trip);
    // New guide content: add only items this phone has never seen.
    if ((state.seedVersion || 0) < SEED.version) {
      const have = new Set(state.items.map((i) => i.id));
      const gone = new Set(state.deleted);
      SEED.items.forEach((it) => { if (!have.has(it.id) && !gone.has(it.id)) state.items.push(clone(it)); });
      state.seedVersion = SEED.version;
    }
    save();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('Could not save. The phone may be out of storage.'); }
  }

  const byId = (id) => state.items.find((i) => i.id === id);
  const inSec = (sec) => state.items.filter((i) => i.sec === sec);
  const newId = () => 'u-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* Photos live in IndexedDB so they do not fill up the text storage. */
  const photoDb = {
    open() {
      if (this._db) return Promise.resolve(this._db);
      return new Promise((res, rej) => {
        const req = indexedDB.open('bj-guide', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('photos');
        req.onsuccess = () => { this._db = req.result; res(this._db); };
        req.onerror = () => rej(req.error);
      });
    },
    async run(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction('photos', mode);
        const out = fn(tx.objectStore('photos'));
        tx.oncomplete = () => res(out && out.result);
        tx.onerror = () => rej(tx.error);
      });
    },
    get(id) { return this.run('readonly', (s) => s.get(id)); },
    put(id, data) { return this.run('readwrite', (s) => s.put(data, id)); },
    del(id) { return this.run('readwrite', (s) => s.delete(id)); },
    async all() {
      const db = await this.open();
      return new Promise((res, rej) => {
        const out = {};
        const tx = db.transaction('photos', 'readonly');
        const req = tx.objectStore('photos').openCursor();
        req.onsuccess = () => { const c = req.result; if (c) { out[c.key] = c.value; c.continue(); } };
        tx.oncomplete = () => res(out);
        tx.onerror = () => rej(tx.error);
      });
    },
    async clear() { return this.run('readwrite', (s) => s.clear()); },
  };

  /* ================= Helpers ================= */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);

  function fmt(date, opts, tz) {
    return new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: tz }, opts)).format(date);
  }
  const bjToday = () => fmt(new Date(), { year: 'numeric', month: '2-digit', day: '2-digit' }, BJ).split('/').reverse().join('-');
  function dayDiff(a, b) { // b - a, both YYYY-MM-DD
    const [y1, m1, d1] = a.split('-').map(Number);
    const [y2, m2, d2] = b.split('-').map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
  }
  function prettyDate(ymd) {
    if (!ymd) return '';
    const [y, m, d] = ymd.split('-').map(Number);
    return fmt(new Date(Date.UTC(y, m - 1, d, 4)), { weekday: 'short', day: 'numeric', month: 'short' }, BJ);
  }

  /* When does booking open? Visit date minus N days, at a Beijing time. */
  function bookingOpens(it) {
    const n = parseInt(it.opensDays, 10);
    if (!it.date || isNaN(n)) return null;
    const [y, m, d] = it.date.split('-').map(Number);
    const [hh, mm] = (it.opensTime || '00:00').split(':').map(Number);
    const when = new Date(Date.UTC(y, m - 1, d - n, (hh || 0) - 8, mm || 0));
    return { when, hasTime: !!it.opensTime };
  }
  /* True when the visit date is a Monday and the ticket says the place closes on Mondays. */
  function isClosedThatDay(it) {
    const [y, m, d] = it.date.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const text = ((it.fields || []).map((f) => f.join(' ')).join(' ') + ' ' + (it.body || '')).toLowerCase();
    return weekday === 1 && /closed[^.]*monday/.test(text);
  }
  function describeOpens(o) {
    const day = fmt(o.when, { weekday: 'short', day: 'numeric', month: 'short' }, BJ);
    if (!o.hasTime) return { main: day, extra: 'Beijing date' };
    const t = fmt(o.when, { hour: '2-digit', minute: '2-digit' }, BJ);
    const home = fmt(o.when, { hour: '2-digit', minute: '2-digit', weekday: 'short' }, state.trip.homeTz);
    return { main: `${day}, ${t} Beijing time`, extra: `${home} in ${state.trip.homeName}` };
  }
  function relative(ms) {
    const abs = Math.abs(ms), h = abs / 3600000, d = Math.floor(h / 24);
    const s = d >= 2 ? `${d} days` : d === 1 ? '1 day' : h >= 1 ? `${Math.floor(h)} h` : `${Math.max(1, Math.round(abs / 60000))} min`;
    return ms > 0 ? `in ${s}` : `${s} ago`;
  }

  function renderValue(v) {
    v = String(v || '').trim();
    if (!v) return null;
    if (v.startsWith('tel:')) {
      const num = v.slice(4);
      return `<a href="tel:${esc(num)}">${esc(prettyPhone(num))}</a>`;
    }
    if (/^https?:\/\//.test(v)) return `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v.replace(/^https?:\/\//, ''))}</a>`;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
    return esc(v);
  }
  function prettyPhone(n) {
    if (/^\+86/.test(n)) {
      const rest = n.slice(3);
      if (rest.startsWith('1') && rest.length === 11) return `+86 ${rest.slice(0, 3)} ${rest.slice(3, 7)} ${rest.slice(7)}`;
      if (rest.startsWith('10')) return `+86 10 ${rest.slice(2, 6)} ${rest.slice(6)}`;
    }
    return n;
  }
  function renderBody(text) {
    if (!text) return '';
    return text.split(/\n{2,}/).map((block) => {
      const lines = block.split('\n');
      if (lines.every((l) => l.trim().startsWith('- '))) return '<ul>' + lines.map((l) => `<li>${esc(l.trim().slice(2))}</li>`).join('') + '</ul>';
      return `<p>${lines.map(esc).join('<br>')}</p>`;
    }).join('');
  }

  /* ================= Sections ================= */
  const SECTIONS = {
    flights: { title: 'Flights', add: 'Add a flight', back: 'trip' },
    hotel: { title: 'Hotel', add: 'Add a place to stay', back: 'trip' },
    tickets: { title: 'Tickets and bookings', add: 'Add a ticket', back: 'trip' },
    docs: { title: 'Documents', add: 'Add a document', back: 'trip' },
    pack: { title: 'Packing list', add: 'Add an item', back: 'trip' },
    notes: { title: 'Notes', add: 'Add a note', back: 'trip' },
    arrival: { title: 'Arrival day', add: 'Add a step', back: 'move', steps: true, noteKey: 'arrivalNote' },
    departure: { title: 'Departure day', add: 'Add a step', back: 'move', steps: true, noteKey: 'departureNote' },
    move: { title: 'Getting around', add: 'Add a tip', back: 'move' },
    phrases: { title: 'Taxi phrases', add: 'Add a phrase', back: 'move' },
    places: { title: 'Places', add: 'Add a place', back: 'explore' },  // Back returns to the last category
    sos: { title: 'Emergency numbers', add: 'Add a number', back: 'help' },
    embassy: { title: 'Embassy', add: 'Add a contact', back: 'help' },
    hospitals: { title: 'Hospitals', add: 'Add a hospital', back: 'help' },
    info: { title: 'Power and weather', add: 'Add a note', back: 'help' },
    prep: { title: 'Before you go', add: 'Add a to-do', back: 'trip' },
    know: { title: 'Good to know', add: 'Add a tip', back: 'help' },
    days: { title: 'Day by day', add: 'Add a day', back: 'move' },  // Loaded from your private itinerary file
  };
  const STATUS = { todo: 'To book', booked: 'Booked', done: 'Used' };
  const CATS = { sights: 'Sights', wall: 'Great Wall', night: 'Evenings', food: 'Food' };

  /* ================= Rows ================= */
  function itemRow(it, opts = {}) {
    const zh = it.zh && opts.zh !== false && it.zh.length <= 5 ? `<span class="zh-inline" translate="no">${esc(it.zh)}</span>` : '';
    let right = '<span class="chev" aria-hidden="true">›</span>';
    if (it.sec === 'tickets') right = `<span class="pill ${esc(it.status || 'todo')}">${STATUS[it.status || 'todo']}</span>`;
    let sub = it.sub || '';
    if (it.sec === 'tickets') sub = it.date ? `${prettyDate(it.date)}${it.time ? ', ' + it.time : ''}` : 'No date yet';
    const lead = opts.step ? `<span class="step" aria-hidden="true">${opts.step}</span>` : '';
    return `<li><a class="row" href="#/i/${esc(it.id)}">${lead}<span class="main"><span class="title">${esc(it.title || 'Untitled')}${zh}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span>${right}</a></li>`;
  }
  function addRow(sec, label, extra = '') {
    return `<li><button class="row add" data-add="${esc(sec)}" ${extra}>+ ${esc(label)}</button></li>`;
  }
  function listOf(sec, opts = {}) {
    const items = opts.items || inSec(sec);
    const rows = items.map((it, i) => itemRow(it, { step: SECTIONS[sec] && SECTIONS[sec].steps ? i + 1 : 0 })).join('');
    const add = opts.noAdd ? '' : addRow(sec, SECTIONS[sec].add, opts.addAttr || '');
    return `<ul class="list">${rows}${add}</ul>`;
  }
  function linkRow(href, title, sub, external) {
    return `<li><a class="row" href="${esc(href)}"${external ? ' target="_blank" rel="noopener"' : ''}><span class="main"><span class="title">${esc(title)}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span><span class="chev" aria-hidden="true">›</span></a></li>`;
  }

  /* ================= Screens ================= */
  let exploreCat = 'sights';
  let packEdit = false;

  function screenToday() {
    const now = new Date();
    const bjTime = fmt(now, { hour: '2-digit', minute: '2-digit' }, BJ);
    const bjDay = fmt(now, { weekday: 'long', day: 'numeric', month: 'long' }, BJ);
    const homeTime = fmt(now, { hour: '2-digit', minute: '2-digit' }, state.trip.homeTz);
    const today = bjToday();
    const { start, end } = state.trip;
    const hasDates = !!(start && end);
    const total = hasDates ? dayDiff(start, end) + 1 : 0;
    const toStart = hasDates ? dayDiff(today, start) : 0;
    const sinceStart = hasDates ? dayDiff(start, today) : 0;
    let status;
    if (!hasDates) status = 'Add your trip dates under Help, This app';
    else if (toStart > 1) status = `Beijing in ${toStart} days`;
    else if (toStart === 1) status = 'You land in Beijing tomorrow';
    else if (sinceStart < total) status = `Day ${sinceStart + 1} of ${total} in Beijing`;
    else status = 'Welcome home';

    const cards = [];
    if (hasDates && today === start) cards.push({ href: '#/s/arrival', title: 'Arrival day', sub: 'Airport Express and Line 2 to the hotel', cls: 'urgent', rank: 0 });
    if (hasDates && (today === end || dayDiff(today, end) === 1)) cards.push({ href: '#/s/departure', title: 'Departure day', sub: state.trip.departureCard || 'Hotel to airport', cls: 'urgent', rank: 0 });

    const undated = [];
    inSec('tickets').forEach((t) => {
      if ((t.status || 'todo') !== 'todo') return;
      if (t.date && dayDiff(today, t.date) < 0) return;
      const o = bookingOpens(t);
      if (!t.date) { undated.push(t.title); return; }
      if (o && o.when > now) {
        const d = describeOpens(o);
        const soon = o.when - now < 2 * 86400000;
        cards.push({ href: `#/i/${t.id}`, title: `${t.title}: booking opens ${relative(o.when - now)}`, sub: `${d.main} (${d.extra})`, cls: soon ? 'urgent' : '', rank: soon ? 1 : 2, at: +o.when });
      } else {
        cards.push({ href: `#/i/${t.id}`, title: `${t.title}: book now`, sub: `Visit ${prettyDate(t.date)}`, cls: 'urgent', rank: 1 });
      }
    });
    if (undated.length) cards.push({ href: '#/s/tickets', title: undated.length === 1 ? `Choose a date for ${undated[0]}` : `Choose dates for ${undated.length} tickets`, sub: `${undated.join(', ')}. The app then shows when booking opens.`, cls: '', rank: 3 });
    const pack = inSec('pack');
    const left = pack.filter((p) => !p.done).length;
    if ((!hasDates || toStart > 0) && pack.length) cards.push({ href: '#/s/pack', title: left ? `${left} things left to pack` : 'Everything is packed', sub: `${pack.length - left} of ${pack.length} done`, cls: left ? '' : 'ok', rank: 4 });
    cards.sort((a, b) => a.rank - b.rank || (a.at || 0) - (b.at || 0));

    const hotel = inSec('hotel')[0];
    const pdays = planDays(state.trip.planVer);
    let pi = pdays.findIndex((d) => d.date === today);
    const isToday = pi >= 0;
    if (!isToday) pi = pdays.findIndex((d) => d.date > today);
    const pd = pdays[pi];
    const planCard = pd ? `<section class="plan-card" aria-labelledby="plan-h">
        <h2 id="plan-h" class="group-title" style="margin:0 0 4px">${isToday ? 'Today' : 'Next: ' + esc(prettyDate(pd.date))}</h2>
        <p class="sub">${esc(pd.title)}</p>
        ${pd.stops.length ? `<ol class="timeline">${pd.stops.map((st) => `<li><span class="t">${esc(st.t || '·')}</span><span>${esc(st.title)}</span></li>`).join('')}</ol>` : ''}
        <a class="btn primary" href="#/plan/${esc(pd.ver)}-${pi + 1}">Open the day map</a>
      </section>` : '';
    const tiles = `<div class="tiles">
        <a class="tile" href="#/places"><strong>Map</strong><span>Every place</span></a>
        <a class="tile" href="#/guide"><strong>Guide</strong><span>Areas and food</span></a>
        <a class="tile" href="#/s/phrases"><strong>Phrases</strong><span>Show to a driver</span></a>
        <a class="tile sos" href="#/help"><strong>Emergency</strong><span>110 · 120</span></a>
      </div>`;
    return `
      <h1 class="vh">Today</h1>
      <div class="clock-block">
        <div class="now">${esc(bjTime)}<small>in Beijing</small></div>
        <div class="home">${esc(bjDay)}. ${esc(homeTime)} in ${esc(state.trip.homeName)}.</div>
        <div class="status">${esc(status)}</div>
      </div>
      ${hotel && !hotel.zh ? `<ul class="list">${linkRow('#/i/' + hotel.id, 'Add the hotel address in Chinese', 'So you can show it to drivers')}</ul>` : ''}
      ${hotel && hotel.zh ? `<button class="driver-button" data-show="${esc(hotel.id)}">
        <span class="seal" aria-hidden="true">宿</span>
        <span><span class="big" lang="zh-CN" translate="no">${esc((hotel.zh || hotel.title).split('\n')[0])}</span><span class="small">Show the hotel address to a driver</span></span>
      </button>` : ''}
      ${hotel ? '' : `<ul class="list"><li><button class="row add" data-add="hotel">+ Add your hotel address for drivers</button></li></ul>`}
      ${planCard}
      ${tiles}
      <h2 class="group-title">Next up</h2>
      ${cards.length ? cards.map((c) => `<a class="next-card ${c.cls}" href="${c.href}"><span class="title">${esc(c.title)}</span><span class="sub">${esc(c.sub)}</span></a>`).join('') : '<div class="empty-state">Nothing waiting. Enjoy the day.</div>'}
      <h2 class="group-title">Quick links</h2>
      <ul class="list">
        ${linkRow('#/s/tickets', 'Tickets and bookings', 'Dates, booking refs, when sales open')}
        ${linkRow('#/s/phrases', 'Taxi phrases', 'Show them on screen')}
        ${linkRow('#/help', 'Emergency', 'Police 110, ambulance 120, embassy')}
      </ul>`;
  }

  function screenTrip() {
    const pack = inSec('pack');
    const left = pack.filter((p) => !p.done).length;
    return `
      <div class="topbar"><button class="btn-text back" data-back="more">More</button></div>
      <h1 class="screen-title">Trip</h1>
      <h2 class="group-title">Before you go</h2>${listOf('prep')}
      <h2 class="group-title">Flights</h2>${listOf('flights')}
      <h2 class="group-title">Hotel</h2>${listOf('hotel')}
      <h2 class="group-title">Tickets and bookings</h2>
      <p class="group-note">Set a visit date and the app works out when booking opens.</p>
      ${listOf('tickets')}
      <h2 class="group-title">Documents</h2>
      <p class="group-note">Photos stay on this phone only.</p>
      ${listOf('docs')}
      <h2 class="group-title">Packing and notes</h2>
      <ul class="list">
        ${linkRow('#/s/pack', 'Packing list', pack.length ? `${pack.length - left} of ${pack.length} packed` : 'Empty')}
        ${inSec('notes').map((n) => itemRow(n)).join('')}
        ${addRow('notes', 'Add a note')}
      </ul>`;
  }

  function screenExplore() {
    const items = inSec('places').filter((p) => (p.cat || 'sights') === exploreCat);
    const tabs = Object.entries(CATS).map(([k, v]) => `<button role="tab" aria-selected="${k === exploreCat}" data-cat="${k}">${v}</button>`).join('');
    const note = {
      sights: 'Times are by subway from the Jianguomen area.',
      wall: 'Pick one section for a full day. Dress for wind and cold.',
      night: 'Good places for the evening and New Year\'s Eve.',
      food: 'What to eat, where, and how to order.',
    }[exploreCat];
    return `
      <div class="topbar"><button class="btn-text back" data-back="guide">Guide</button></div>
      <h1 class="screen-title">Your places</h1>
      <div class="segmented" role="tablist" aria-label="Kind of place">${tabs}</div>
      <p class="group-note">${esc(note)}</p>
      ${listOf('places', { items, addAttr: `data-cat-new="${exploreCat}"` })}`;
  }

  function screenMove() {
    return `
      <div class="topbar"><button class="btn-text back" data-back="more">More</button></div>
      <h1 class="screen-title">Getting around</h1>
      <ul class="list">
        ${linkRow('#/s/arrival', 'Arrival day', state.trip.arrivalLink || 'Airport to hotel')}
        ${linkRow('#/s/departure', 'Departure day', state.trip.departureLink || 'Hotel to airport')}
            ${linkRow('#/map', 'Subway map', 'The lines you are likely to use')}
      </ul>
      <h2 class="group-title">Stations and tips</h2>
      ${listOf('move')}
      <h2 class="group-title">Taxi phrases</h2>
      <p class="group-note">Open one and tap Show to driver.</p>
      ${listOf('phrases')}`;
  }

  function screenHelp() {
    const sos = inSec('sos').map((s) => {
      const call = (s.fields.find((f) => String(f[1]).startsWith('tel:')) || [])[1];
      return `<li><a class="row" href="${call ? esc(call) : '#/i/' + esc(s.id)}"><span class="main"><span class="title">${esc(s.title)}</span><span class="sub">Tap to call</span></span><span class="pill todo" style="font-size:var(--t-m)">${esc(s.zh || '')}</span></a></li>`;
    }).join('');
    return `
      <div class="topbar"><button class="btn-text back" data-back="more">More</button></div>
      <h1 class="screen-title">Help</h1>
      <h2 class="group-title" style="margin-top:0">Emergency numbers</h2>
      <ul class="list">${sos}</ul>
      <p class="group-note" style="margin-top:8px"><a href="#/s/sos">Edit these numbers</a></p>
      <h2 class="group-title">Good to know</h2>${listOf('know')}
      <h2 class="group-title">Embassy</h2>${listOf('embassy')}
      <h2 class="group-title">Hospitals</h2>${listOf('hospitals')}
      <h2 class="group-title">Power and weather</h2>${listOf('info')}
      <h2 class="group-title">This app</h2>
      <ul class="list">${linkRow('#/settings', 'Trip dates, backup and updates', 'Save a copy of everything you have added')}</ul>`;
  }

  function screenSection(sec) {
    const meta = SECTIONS[sec];
    if (!meta) return screenNotFound();
    let body;
    if (sec === 'pack') {
      const items = inSec('pack');
      const rows = items.map((p) => packEdit
        ? itemRow(p)
        : `<li><button class="row" role="checkbox" aria-checked="${!!p.done}" data-toggle="${esc(p.id)}"><span class="check" aria-hidden="true"></span><span class="main"><span class="title">${esc(p.title)}</span></span></button></li>`).join('');
      body = `<p class="group-note">${packEdit ? 'Tap an item to rename or delete it.' : 'Tap to tick an item off.'}</p><ul class="list">${rows}${addRow('pack', meta.add)}</ul>`;
    } else {
      const note = meta.noteKey ? state.trip[meta.noteKey] : '';
      body = (note ? `<p class="group-note">${esc(note)}</p>` : '') + listOf(sec);
    }
    const right = sec === 'pack' ? `<button class="btn-text" data-packedit>${packEdit ? 'Done' : 'Edit'}</button>` : '';
    return `
      <div class="topbar"><button class="btn-text back" data-back="${meta.back}">Back</button><span class="spacer"></span>${right}</div>
      <h1 class="screen-title">${esc(meta.title)}</h1>${body}`;
  }

  function screenItem(id) {
    const it = byId(id);
    if (!it) return screenNotFound();
    const meta = SECTIONS[it.sec] || { back: 'today' };
    let extra = '';
    if (it.sec === 'tickets') {
      const st = it.status || 'todo';
      extra += `<div class="actions" style="margin-top:0"><span class="pill ${st}">${STATUS[st]}</span>${it.date ? `<span class="pill done">Visit ${esc(prettyDate(it.date))}${it.time ? ', ' + esc(it.time) : ''}</span>` : ''}</div>`;
      if (it.date && isClosedThatDay(it)) extra += `<div class="opens warn"><span>Check the date</span><strong>Closed on Mondays</strong><span>Pick another day, unless it is a public holiday.</span></div>`;
      const o = bookingOpens(it);
      if (o && st === 'todo') {
        const d = describeOpens(o);
        const past = o.when <= new Date();
        extra += `<div class="opens ${past ? 'past' : ''}"><span>${past ? 'Booking is open' : 'Booking opens ' + esc(relative(o.when - new Date()))}</span><strong>${esc(d.main)}</strong><span>${esc(d.extra)}</span></div>`;
      } else if (!it.date && st === 'todo') {
        extra += `<div class="opens"><span>No visit date yet</span><strong>Choose a date</strong><span>Tap Edit and set the visit date${it.opensDays ? '. The app will show when booking opens.' : '.'}</span></div>`;
      }
    }
    if (it.kind === 'photo') {
      extra += `<div class="photo-box" id="photo-box"><span>Loading…</span></div>`;
    }
    const fields = (it.fields || []).filter((f) => f[0] || f[1]);
    const dl = fields.length ? `<dl class="fields">${fields.map(([k, v]) => {
      const r = renderValue(v);
      return `<div><dt>${esc(k)}</dt>${r ? `<dd>${r}</dd>` : '<dd class="empty">Not added yet. Tap Edit.</dd>'}</div>`;
    }).join('')}</dl>` : '';
    const showLabel = ['hotel', 'phrases', 'places', 'embassy', 'hospitals', 'arrival', 'departure', 'move'].includes(it.sec) && it.cat !== 'food' ? 'Show to driver' : 'Show in large text';
    const showBtn = it.zh ? `<div class="actions"><button class="btn primary" data-show="${esc(it.id)}">${showLabel}</button></div>` : '';
    const sub = it.sec === 'tickets' ? '' : it.sub;
    return `
      <div class="topbar"><button class="btn-text back" data-back="${esc(meta.back)}">Back</button><span class="spacer"></span><button class="btn-text" data-edit="${esc(it.id)}">Edit</button></div>
      <h1 class="screen-title" style="margin-bottom:12px">${esc(it.title || 'Untitled')}</h1>
      ${it.zh ? `<div class="detail-zh" lang="zh-CN" translate="no">${esc(it.zh)}</div>` : ''}
      ${sub ? `<p class="detail-sub">${esc(sub)}</p>` : ''}
      ${showBtn}
      ${ITEM_POI[it.id] ? `<div class="actions" style="margin-top:0"><a class="btn quiet" href="#/p/${esc(ITEM_POI[it.id])}">Guide page and map</a></div>` : ''}
      ${extra}
      ${dl}
      <div class="body-text">${renderBody(it.body)}</div>
      <div class="actions" style="margin-top:24px"><button class="btn secondary" data-share="${esc(it.id)}">Send to another phone</button></div>`;
  }

  async function fillPhoto(id) {
    const box = $('#photo-box');
    if (!box) return;
    let data = null;
    try { data = await photoDb.get(id); } catch (e) { /* storage unavailable */ }
    box.innerHTML = data
      ? `<img src="${data}" alt="Saved photo"><div class="actions" style="margin:0"><label class="btn secondary">Replace photo<input type="file" accept="image/*" class="vh" data-photo="${esc(id)}"></label><button class="btn quiet" data-photo-del="${esc(id)}">Remove</button></div>`
      : `<span>No photo yet. Take one of the document so you have it offline.</span><label class="btn primary">Add photo<input type="file" accept="image/*" class="vh" data-photo="${esc(id)}"></label>`;
  }

  function screenMap() {
    return `
      <div class="topbar"><button class="btn-text back" data-back="move">Back</button><span class="spacer"></span><button class="btn-text" data-zoom>Zoom</button></div>
      <h1 class="screen-title">Subway map</h1>
      <p class="group-note">Only the lines you are likely to use. Not to scale.</p>
      <div class="map-wrap" id="map">${subwaySvg()}</div>
      <div class="legend">
        <span><i style="background:#C23A30"></i>Line 1</span><span><i style="background:#006098"></i>Line 2</span>
        <span><i style="background:#008E9C"></i>Line 4</span><span><i style="background:#A6217F"></i>Line 5</span>
        <span><i style="background:#9C93B8"></i>Airport Express</span>
      </div>
      <h2 class="group-title">Station names</h2>
      <ul class="list">
        ${[['Beijing Railway Station', '北京站'], ['Jianguomen', '建国门'], ['Dongzhimen', '东直门'], ['Tiananmen East', '天安门东'], ['Wangfujing', '王府井'], ['Qianmen', '前门'], ['Chongwenmen', '崇文门'], ['Tiantandongmen', '天坛东门'], ['Yonghegong', '雍和宫'], ['Gulou Dajie', '鼓楼大街'], ['Xizhimen', '西直门'], ['Beigongmen', '北宫门']]
          .map(([en, zh]) => `<li><div class="row" style="cursor:default"><span class="main"><span class="title">${en}</span></span><span class="zh" lang="zh-CN" translate="no" style="font-size:var(--t-l)">${zh}</span></div></li>`).join('')}
      </ul>`;
  }

  function subwaySvg() {
    const L1 = '#C23A30', L2 = '#006098', L4 = '#008E9C', L5 = '#A6217F', AE = '#9C93B8';
    const dot = (x, y, inter) => `<circle cx="${x}" cy="${y}" r="${inter ? 5.5 : 4}" fill="#fff" stroke="${inter ? '#1B2230' : '#62666F'}" stroke-width="${inter ? 2 : 1.5}"/>`;
    // Labels get a white halo so they stay readable where they cross a line.
    const t = (x, y, txt, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'start'}" font-size="${o.s || 10.5}" font-weight="${o.b ? 600 : 400}" fill="${o.c || '#1B2230'}" stroke="#fff" stroke-width="3" stroke-linejoin="round" paint-order="stroke"${o.r ? ` transform="rotate(${o.r} ${x} ${y})"` : ''}>${txt}</text>`;
    const up = (x, y, txt) => t(x + 2, y - 10, txt, { r: -35 });
    const down = (x, y, txt) => t(x - 2, y + 14, txt, { r: 35 });
    return `<svg viewBox="0 0 420 430" role="img" aria-label="Schematic subway map around the hotel">
      <rect x="172" y="140" width="40" height="54" rx="3" fill="rgba(163,38,30,0.10)" stroke="#A3261E" stroke-width="1"/>
      ${t(192, 164, 'Forbidden', { a: 'middle', s: 9.5, c: '#A3261E' })}${t(192, 176, 'City', { a: 'middle', s: 9.5, c: '#A3261E' })}
      <circle cx="222" cy="404" r="16" fill="rgba(47,106,92,0.12)" stroke="#2F6A5C"/>${t(198, 408, 'Temple of Heaven', { a: 'end', s: 9.5, c: '#2F6A5C' })}
      <polyline points="56,100 26,60" fill="none" stroke="${L4}" stroke-width="5" stroke-linecap="round"/>
      ${t(8, 48, 'Line 4 to Summer Palace', { s: 10, c: '#00727D' })}
      <polyline points="330,100 380,60" fill="none" stroke="${AE}" stroke-width="5" stroke-linecap="round"/>
      ${t(412, 48, 'To airport T3, T2', { a: 'end', s: 10, c: '#5E5677' })}
      <rect x="56" y="100" width="274" height="190" rx="14" fill="none" stroke="${L2}" stroke-width="6"/>
      <line x1="20" y1="220" x2="400" y2="220" stroke="${L1}" stroke-width="6" stroke-linecap="round"/>
      <line x1="262" y1="64" x2="262" y2="420" stroke="${L5}" stroke-width="6" stroke-linecap="round"/>
      ${dot(56, 100, 1)}${t(66, 120, 'Xizhimen')}
      ${dot(112, 100)}${up(112, 100, 'Jishuitan')}${dot(165, 100)}${up(165, 100, 'Gulou Dajie')}${dot(215, 100)}${up(215, 100, 'Andingmen')}
      ${dot(262, 100, 1)}${up(262, 100, 'Yonghegong')}
      ${dot(330, 100, 1)}${t(340, 104, 'Dongzhimen', { b: 1 })}
      ${dot(330, 146)}${t(340, 150, 'Dongsishitiao')}${dot(330, 184)}${t(340, 188, 'Chaoyangmen')}
      ${dot(330, 220, 1)}${t(340, 240, 'Jianguomen', { b: 1 })}
      ${dot(298, 290)}${t(292, 310, 'Beijing Rly Stn', { b: 1 })}
      ${dot(262, 290, 1)}${t(254, 282, 'Chongwenmen', { a: 'end' })}
      ${dot(188, 290)}${down(188, 290, 'Qianmen')}${dot(132, 290)}${down(132, 290, 'Hepingmen')}${dot(84, 290)}${down(84, 290, 'Xuanwumen')}
      ${dot(56, 256)}${t(66, 260, 'Changchunjie')}${dot(56, 220, 1)}${t(66, 210, 'Fuxingmen')}
      ${dot(56, 178)}${t(66, 182, 'Fuchengmen')}${dot(56, 140)}${t(66, 144, 'Chegongzhuang')}
      ${dot(104, 220)}${down(104, 220, 'Xidan')}${dot(150, 220)}${down(150, 220, 'Tiananmen W')}
      ${dot(196, 220)}${t(200, 210, 'Tiananmen E', { a: 'end', b: 1 })}
      ${dot(232, 220)}${t(240, 238, 'Wangfujing', { a: 'end' })}
      ${dot(262, 220, 1)}${t(270, 238, 'Dongdan')}
      ${dot(262, 340)}${t(272, 344, 'Ciqikou')}${dot(262, 384)}${t(272, 388, 'Tiantandongmen')}
      ${state.trip.hotelOnMap ? `<rect x="310" y="256" width="12" height="12" fill="#A3261E" transform="rotate(45 316 262)"/>${t(302, 267, 'Hotel', { a: 'end', b: 1, s: 11, c: '#A3261E' })}` : ''}
    </svg>`;
  }

  /* ================= Day by day map ================= */
  /* Days come from the private itinerary file (sec 'days'), never from this
     public repo. Each day: { ver, date, title, stops: [{ t, title, zh, ll: [lat, lng], note }] }.
     One item with kind 'base' marks the hotel. */
  let lmap = null, lmarks = [];
  /* Mapbox public token (pk.…), read from the private itinerary file (the
     'base' day item, field mapbox), so it never sits in this public repo.
     None = OpenStreetMap only. */
  const mapboxToken = () => ((inSec('days').find((d) => d.kind === 'base') || {}).mapbox || '');
  const MAPBOX_STYLE = 'mapbox/streets-v12';
  const planDays = (ver) => inSec('days').filter((d) => Array.isArray(d.stops) && (!ver || d.ver === ver)).sort((a, b) => (a.date > b.date ? 1 : -1));
  function planPick(b) {
    const all = planDays();
    const vers = [...new Set(all.map((d) => d.ver))].sort();
    let [ver, n] = (b || '').split('-');
    if (!vers.includes(ver)) ver = vers.includes(state.trip.planVer) ? state.trip.planVer : vers[0];
    const days = planDays(ver);
    let i = parseInt(n, 10) - 1;
    if (isNaN(i) || !days[i]) { i = days.findIndex((d) => d.date === bjToday()); if (i < 0) i = 0; }
    return { vers, ver, days, i, day: days[i] };
  }
  function screenPlan(b) {
    const head = `<h1 class="screen-title">Days</h1>`;
    const p = planPick(b);
    if (!p.day) return `${head}<div class="empty-state">Load your itinerary file to see each day on the map.<br><br><a href="#/settings">Go to This app, then Load a backup or shared item</a></div>`;
    const short = (ymd) => { const [y, m, d] = ymd.split('-').map(Number); return fmt(new Date(Date.UTC(y, m - 1, d, 4)), { weekday: 'short', day: 'numeric' }, BJ); };
    const vers = p.vers.length > 1 ? `<div class="segmented" role="tablist" aria-label="Version">${p.vers.map((v) => `<button role="tab" aria-selected="${v === p.ver}" data-plan="${esc(v)}-${p.i + 1}">${esc((inSec('days').find((d) => d.ver === v && d.verName) || {}).verName || 'Version ' + v)}</button>`).join('')}</div>` : '';
    const chips = p.days.map((d, i) => `<button data-plan="${esc(p.ver)}-${i + 1}" aria-current="${i === p.i}">${esc(short(d.date))}</button>`).join('');
    const stops = p.day.stops.map((s, i) => `<li><button class="row" data-stop="${i}"><span class="step" aria-hidden="true">${i + 1}</span><span class="main"><span class="title">${esc(s.title)}${s.zh ? `<span class="zh-inline" translate="no">${esc(s.zh)}</span>` : ''}</span>${s.t || s.note ? `<span class="sub">${esc([s.t, s.note].filter(Boolean).join(' · '))}</span>` : ''}</span></button></li>`).join('');
    return `${head}${vers}
      <div class="day-strip" id="day-strip">${chips}</div>
      <h2 class="group-title" style="margin-top:4px">${esc(prettyDate(p.day.date))} · ${esc(p.day.title)}</h2>
      <div class="leaf" id="leaf" aria-label="Map of the day"></div>
      <div class="actions" style="margin:0 0 12px"><button class="btn secondary" data-fit>Whole day</button><button class="btn quiet" data-locate>Where am I</button></div>
      ${p.day.stops.length ? `<ul class="list">${stops}</ul>` : ''}
      ${p.day.body ? `<div class="body-text">${renderBody(p.day.body)}</div>` : ''}
      ${(p.day.ideas || []).length ? `<h2 class="group-title">Optional ideas</h2><p class="group-note">From the local guide. Gold + pins on the map; your plan stays as it is.</p>
        <ul class="list">${p.day.ideas.filter((x) => POI[x.poi]).map((x) => poiRow(POI[x.poi], { sub: x.note })).join('')}</ul>` : ''}
      <p class="group-note" style="margin-top:16px">Dashed lines join the stops in order; they are not walking routes. Tap a stop to find it on the map. The map needs a connection; places you have already looked at also work offline.</p>`;
  }
  function planFit() {
    if (!lmap || !lmarks.length) return;
    lmap.fitBounds(L.latLngBounds(lmarks.map((m) => m.getLatLng())), { padding: [36, 36], maxZoom: 16 });
  }
  function initPlanMap(b) {
    const el = $('#leaf');
    if (!el) return;
    if (!window.L) { el.innerHTML = '<div class="empty-state">The map could not load.</div>'; return; }
    const p = planPick(b);
    const strip = $('#day-strip [aria-current="true"]');
    if (strip) strip.scrollIntoView({ block: 'nearest', inline: 'center' });
    lmap = makeMap(el);
    const pin = (html, cls) => L.divIcon({ className: 'pin' + (cls ? ' ' + cls : ''), html, iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14] });
    const apple = (s) => `https://maps.apple.com/?daddr=${s.ll[0]},${s.ll[1]}&q=${encodeURIComponent(s.zh || s.title)}`;
    const pop = (s) => `<strong>${esc(s.title)}</strong>${s.zh ? `<br><span class="zh" lang="zh-CN">${esc(s.zh)}</span>` : ''}${s.t || s.note ? `<br>${esc([s.t, s.note].filter(Boolean).join(' · '))}` : ''}<br><a href="${esc(apple(s))}" target="_blank" rel="noopener">Directions in Apple Maps</a>`;
    const stops = p.day.stops.filter((s) => Array.isArray(s.ll));
    lmarks = stops.map((s, i) => L.marker(s.ll, { icon: pin(`<span>${i + 1}</span>`), title: s.title }).bindPopup(pop(s)).addTo(lmap));
    const base = inSec('days').find((d) => d.kind === 'base' && Array.isArray(d.ll));
    const path = stops.map((s) => s.ll);
    if (base) {
      L.marker(base.ll, { icon: pin('<span>宿</span>', 'base'), title: base.title, zIndexOffset: -100 }).bindPopup(pop(base)).addTo(lmap);
      if (p.day.fromBase !== false) path.unshift(base.ll);
      if (p.day.toBase !== false) path.push(base.ll);
      lmarks.push(L.marker(base.ll)); // keeps the hotel inside the starting view
    }
    if (path.length > 1) L.polyline(path, { color: '#A3261E', weight: 3, opacity: 0.8, dashArray: '6 8' }).addTo(lmap);
    /* Optional ideas from the local guide: small gold pins, not part of the route. */
    (p.day.ideas || []).forEach((idea) => {
      const q = POI[idea.poi]; const ll = poiLL(q);
      if (ll) L.marker(ll, { icon: pin('<span>+</span>', 'idea'), title: q.name, zIndexOffset: -50 }).bindPopup(`<strong>Idea: ${esc(q.name)}</strong><br>${esc(idea.note || '')}<br><a href="#/p/${esc(q.id)}">Details</a>`).addTo(lmap);
    });
    if (lmarks.length) planFit(); else lmap.setView([39.9087, 116.3975], 12);
  }

  /* ================= Guide, places and the all-places map ================= */
  const G = window.GUIDE || { areas: [], pois: [], dishes: [], snacks: [], tips: [] };
  const POI = Object.fromEntries(G.pois.map((p) => [p.id, p]));
  const AREA = Object.fromEntries(G.areas.map((a) => [a.id, a]));
  const CAT = {
    sight: ['Sights', '#A3261E'], museum: ['Museums', '#6A4C93'], park: ['Parks', '#2F6A5C'],
    hutong: ['Hutongs', '#B4570F'], food: ['Food', '#D2691E'], drink: ['Bars and cafés', '#8A5A2B'],
    shop: ['Streets and shops', '#9C7A00'], activity: ['Workshops', '#C2185B'], wall: ['Great Wall', '#5B6B2F'],
    station: ['Stations', '#006098'], hospital: ['Hospitals', '#D7263D'], embassy: ['Embassy', '#1B2230'],
    district: ['Districts', '#62666F'],
  };
  /* Your editable places, linked to the guide's place pages. */
  const ITEM_POI = { 'pl-palace': 'palace', 'pl-tam': 'tam', 'pl-jingshan': 'jingshan', 'pl-heaven': 'heaven', 'pl-lama': 'lama',
    'pl-qianmen': 'qianmen', 'pl-wfj': 'wfj', 'pl-gulou': 'drum', 'pl-summer': 'summer', 'pl-798': '798', 'pl-observatory': 'observatory',
    'pl-mutianyu': 'mutianyu', 'pl-badaling': 'badaling', 'pl-houhai': 'shichahai', 'pl-qianmen-n': 'qianmen', 'pl-wfj-n': 'wfj',
    'pl-sanlitun': 'sanlitun', 'pl-skate': 'shichahai', 'emb-it': 'emb-it', 'hosp-pumch': 'h-pumch', 'hosp-ufh': 'h-ufh',
    'mv-st-1': 'st-bjz', 'mv-st-2': 'st-jgm' };
  const POI_ITEM = Object.fromEntries(Object.entries(ITEM_POI).map(([k, v]) => [v, k]));
  const poiLL = (p) => (p && (p.ll || (p.near && POI[p.near] && POI[p.near].ll))) || null;
  const amapUrl = (p) => `https://uri.amap.com/search?keyword=${encodeURIComponent(p.zh || p.name)}&city=110000&callnative=1`;
  const appleUrl = (ll, label) => `https://maps.apple.com/?daddr=${ll[0]},${ll[1]}&q=${encodeURIComponent(label)}`;
  const dot = (cat) => `<span class="cat-dot" style="background:${(CAT[cat] || CAT.sight)[1]}" aria-hidden="true"></span>`;
  const localBadge = '<span class="badge local">Local pick</span>';
  const mineBadge = '<span class="badge mine">Your find</span>';
  const badges = (p) => (p.local ? ' ' + localBadge : '') + (p.mine ? ' ' + mineBadge : '');
  let guideTab = 'areas';
  const mapFilter = { cats: new Set(Object.keys(CAT).filter((k) => k !== 'district')), local: false, mine: false, q: '' };  // map tiles already name districts

  function poiRow(p, opts = {}) {
    const sub = opts.sub != null ? opts.sub : [CAT[p.cat] && CAT[p.cat][0], p.price].filter(Boolean).join(' · ');
    const attrs = opts.button ? `button class="row" data-poi-focus="${esc(p.id)}"` : `a class="row" href="#/p/${esc(p.id)}"`;
    const tag = opts.button ? 'button' : 'a';
    return `<li><${attrs}>${dot(p.cat)}<span class="main"><span class="title">${esc(p.name)}${badges(p)}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span>${opts.button ? '' : '<span class="chev" aria-hidden="true">›</span>'}</${tag}></li>`;
  }

  function screenGuide() {
    const tabs = [['areas', 'Areas'], ['food', 'Food'], ['tips', 'Tips']]
      .map(([k, v]) => `<button role="tab" aria-selected="${k === guideTab}" data-gtab="${k}">${v}</button>`).join('');
    let body = '';
    if (guideTab === 'areas') {
      body = `<p class="lede">Beijing by area, from a local's guide and your own notes. Everything in one area is close together.</p>
        <div class="area-grid">${G.areas.filter((a) => a.id !== 'prac').map((a, i) => {
          const n = G.pois.filter((p) => p.area === a.id).length;
          return `<a class="area-card" href="#/area/${esc(a.id)}"><span class="area-num" aria-hidden="true">${a.id === 'food' ? '食' : i + 1}</span>
            <span class="area-text"><span class="title">${esc(a.name)}</span><span class="sub">${n} places${a.local ? ' · Local picks' : ''}</span></span><span class="chev" aria-hidden="true">›</span></a>`;
        }).join('')}</div>
        <h2 class="group-title">Your saved places</h2>
        <ul class="list">${Object.entries(CATS).filter(([k]) => k !== 'food').map(([k, v]) => linkRow('#/explore/' + k, v, `${inSec('places').filter((p) => (p.cat || 'sights') === k).length} places with routes and notes`)).join('')}</ul>
        <h2 class="group-title">Practical</h2>
        <ul class="list">${linkRow('#/area/prac', 'Stations, hospitals and more', 'Subway, airport, hospitals, embassy, tax refund')}</ul>`;
    } else if (guideTab === 'food') {
      const eat = G.pois.filter((p) => p.cat === 'food' || p.cat === 'drink' || p.mine).sort((a, b) => ((b.mine || 0) * 2 + (b.local || 0)) - ((a.mine || 0) * 2 + (a.local || 0)));
      const zhRow = (d, kind) => `<li><button class="row" data-showzh="${esc(d.zh)}" data-showlatin="${esc(d.name)}"><span class="main"><span class="title">${esc(d.name)}${d.local ? ' ' + localBadge : ''}<span class="zh-inline" translate="no">${esc(d.zh)}</span></span><span class="sub">${esc(d.desc)}</span></span><span class="pill todo">${kind}</span></button></li>`;
      body = `<p class="lede">Her must-try is tanghulu, the candied hawthorn on a stick. Tap a dish to show it to the waiter.</p>
        <h2 class="group-title">Dishes to order</h2><ul class="list">${G.dishes.map((d) => zhRow(d, 'Show')).join('')}</ul>
        <h2 class="group-title">Street food</h2><ul class="list">${G.snacks.map((d) => zhRow(d, 'Show')).join('')}</ul>
        <h2 class="group-title">Restaurants and bars</h2>
        <p class="group-note">Budgets in CNY per person. Places with several branches: pick the nearest on Amap.</p>
        <ul class="list">${eat.map((p) => poiRow(p, { sub: [p.price, p.area !== 'food' && AREA[p.area] ? AREA[p.area].name : ''].filter(Boolean).join(' · ') })).join('')}</ul>
        <h2 class="group-title">Your food notes</h2>
        ${listOf('places', { items: inSec('places').filter((p) => p.cat === 'food'), addAttr: 'data-cat-new="food"' })}`;
    } else {
      body = `<p class="lede">Advice from the local guide. Bookings were checked on official sites on 15 December 2026; workshops, restaurants and skating dates were not.</p>
        <ul class="list tips">${G.tips.map((t) => `<li><div class="row static"><span class="main">${esc(t)}</span></div></li>`).join('')}</ul>`;
    }
    return `<h1 class="screen-title">Guide</h1><div class="segmented" role="tablist" aria-label="Guide sections">${tabs}</div>${body}`;
  }

  function screenArea(id) {
    const a = AREA[id];
    if (!a) return screenNotFound();
    const ps = G.pois.filter((p) => p.area === id);
    const groups = Object.keys(CAT).map((c) => [c, ps.filter((p) => p.cat === c)]).filter(([, l]) => l.length);
    const pinned = ps.filter(poiLL).length;
    return `<div class="topbar"><button class="btn-text back" data-back="guide">Guide</button></div>
      <h1 class="screen-title">${esc(a.name)}</h1>
      ${a.local ? `<p class="lede">${localBadge} ${esc(a.intro)}</p>` : `<p class="lede">${esc(a.intro)}</p>`}
      ${pinned && id !== 'prac' ? '<div class="leaf short" id="leaf" role="img" aria-label="Map of this area"></div>' : ''}
      ${groups.map(([c, l]) => `<h2 class="group-title">${esc(CAT[c][0])}</h2><ul class="list">${l.map((p) => poiRow(p, { sub: [p.price, p.desc].filter(Boolean).join(' · ') })).join('')}</ul>`).join('')}`;
  }

  function screenPoi(id) {
    const p = POI[id];
    if (!p) return screenNotFound();
    const ll = poiLL(p);
    const area = AREA[p.area];
    const item = POI_ITEM[id] && byId(POI_ITEM[id]);
    const rows = [['Price', p.price], ['How to get in', p.how], ['Area', area && area.id !== 'prac' ? area.name : '']].filter((r) => r[1]);
    const near = G.pois.filter((q) => q.area === p.area && q.id !== p.id && q.cat !== 'district').slice(0, 6);
    return `<div class="topbar"><button class="btn-text back" data-back="guide">Back</button></div>
      <p class="kicker">${dot(p.cat)} ${esc((CAT[p.cat] || ['Place'])[0])}${p.local ? ' · ' + localBadge : ''}${p.mine ? ' · ' + mineBadge : ''}</p>
      <h1 class="screen-title" style="margin-bottom:8px">${esc(p.name)}</h1>
      <div class="detail-zh" lang="zh-CN" translate="no">${esc(p.zh)}</div>
      ${p.desc ? `<p class="detail-sub">${esc(p.desc)}${p.branch ? ' Several branches: check Amap for the nearest.' : ''}</p>` : ''}
      <div class="actions">
        <button class="btn primary" data-showzh="${esc(p.zh)}" data-showlatin="${esc(p.name)}">Show to driver</button>
        <a class="btn secondary" href="${esc(amapUrl(p))}" target="_blank" rel="noopener">Open in Amap</a>
        ${ll ? `<a class="btn quiet" href="${esc(appleUrl(ll, p.zh || p.name))}" target="_blank" rel="noopener">Apple Maps</a><a class="btn quiet" href="#/places/${esc(p.id)}">See on map</a>` : ''}
      </div>
      ${rows.length ? `<dl class="fields">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${item ? `<h2 class="group-title">Your notes</h2><ul class="list">${itemRow(item)}</ul>` : ''}
      ${near.length && p.area !== 'prac' ? `<h2 class="group-title">Also in this area</h2><ul class="list">${near.map((q) => poiRow(q)).join('')}</ul>` : ''}`;
  }

  function mapMatches(p) {
    if (!mapFilter.cats.has(p.cat)) return false;
    if (mapFilter.local && !p.local) return false;
    if (mapFilter.mine && !p.mine) return false;
    const q = mapFilter.q.trim().toLowerCase();
    return !q || (p.name + ' ' + p.zh + ' ' + (p.desc || '')).toLowerCase().includes(q);
  }
  function screenPlaces() {
    const chips = Object.entries(CAT).map(([k, [label, color]]) =>
      `<button class="chip" aria-pressed="${mapFilter.cats.has(k)}" data-mcat="${k}"><span class="cat-dot" style="background:${color}" aria-hidden="true"></span>${esc(label)}</button>`).join('');
    return `<h1 class="screen-title">Map</h1>
      <div class="search"><label class="vh" for="map-q">Search places</label><input id="map-q" type="search" placeholder="Search ${G.pois.length} places" value="${esc(mapFilter.q)}" autocomplete="off" enterkeyhint="search"></div>
      <div class="chip-row" role="group" aria-label="Show on the map">
        <button class="chip" aria-pressed="${mapFilter.local}" data-mlocal>Local picks only</button>
        <button class="chip" aria-pressed="${mapFilter.mine}" data-mmine>Your finds</button>
        <button class="chip" data-mall>${mapFilter.cats.size ? 'Hide all' : 'Show all'}</button>${chips}</div>
      <div class="leaf tall" id="leaf" role="img" aria-label="Map of all places"></div>
      <div class="actions" style="margin:0 0 12px"><button class="btn secondary" data-fit>Show all pins</button><button class="btn quiet" data-locate>Where am I</button></div>
      <h2 class="group-title" id="map-count" aria-live="polite"></h2>
      <ul class="list" id="map-list"></ul>`;
  }
  function fillPlacesList() {
    const list = $('#map-list');
    if (!list) return;
    const ps = G.pois.filter(mapMatches).filter((p) => p.cat !== 'district');
    $('#map-count').textContent = ps.length ? `${ps.length} places` : 'No places match';
    list.innerHTML = ps.map((p) => poiRow(p, { button: true, sub: [CAT[p.cat][0], AREA[p.area] && p.area !== 'prac' ? AREA[p.area].name : ''].filter(Boolean).join(' · ') })).join('');
  }

  /* One map factory for every screen: Mapbox online, OpenStreetMap offline or as fallback. */
  function makeMap(el) {
    const m = L.map(el, { zoomControl: true, tap: false });
    m.attributionControl.setPrefix(false);
    const osm = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, crossOrigin: true,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    });
    const token = mapboxToken();
    if (token && /^pk\.[\w.-]+$/.test(token) && navigator.onLine) {
      const mb = L.tileLayer(`https://api.mapbox.com/styles/v1/${MAPBOX_STYLE}/tiles/512/{z}/{x}/{y}@2x?access_token=${token}`, {
        tileSize: 512, zoomOffset: -1, maxZoom: 19,
        attribution: '&copy; <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noopener">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> <a href="https://www.mapbox.com/map-feedback/" target="_blank" rel="noopener">Improve this map</a>',
      }).addTo(m);
      let fails = 0, loaded = 0;
      mb.on('tileload', () => { loaded++; });
      mb.on('tileerror', () => { if (++fails === 3 && !loaded) { m.removeLayer(mb); osm().addTo(m); } });
    } else osm().addTo(m);
    return m;
  }
  const hotelBase = () => inSec('days').find((d) => d.kind === 'base' && Array.isArray(d.ll));
  function poiPopup(p) {
    const ll = poiLL(p);
    return `<strong>${esc(p.name)}</strong><br><span class="zh" lang="zh-CN">${esc(p.zh)}</span>${p.desc ? `<br>${esc(p.desc)}` : ''}${p.cat !== 'district' ? `<br><a href="#/p/${esc(p.id)}">Details</a>${ll ? ` · <a href="${esc(appleUrl(ll, p.zh || p.name))}" target="_blank" rel="noopener">Directions</a>` : ''}` : ''}`;
  }
  function poiMarker(p) {
    const ll = poiLL(p);
    if (p.cat === 'district') return L.marker(ll, { icon: L.divIcon({ className: 'district-label', html: `<span>${esc(p.name)}</span>`, iconSize: null }), interactive: false, keyboard: false });
    return L.circleMarker(ll, { radius: p.local ? 9 : 7, color: '#fff', weight: 2, fillColor: CAT[p.cat][1], fillOpacity: 1 }).bindPopup(poiPopup(p));
  }
  let pmarks = {};
  function addHotel(m) {
    const base = hotelBase();
    if (base) L.marker(base.ll, { icon: L.divIcon({ className: 'pin base', html: '<span>宿</span>', iconSize: [30, 30], iconAnchor: [15, 15] }), title: 'Hotel', zIndexOffset: 500 }).bindPopup('<strong>Hotel</strong>').addTo(m);
    return base;
  }
  function drawPlaces(focusId) {
    if (!lmap) return;
    Object.values(pmarks).forEach((mk) => lmap.removeLayer(mk));
    pmarks = {};
    G.pois.filter((p) => poiLL(p) && mapMatches(p)).forEach((p) => { pmarks[p.id] = poiMarker(p).addTo(lmap); });
    lmarks = Object.values(pmarks).filter((mk) => mk.getLatLng);
    fillPlacesList();
    if (focusId && pmarks[focusId]) { lmap.setView(pmarks[focusId].getLatLng(), 16); pmarks[focusId].openPopup(); }
  }
  function initPlacesMap(focusId) {
    const el = $('#leaf');
    if (!el || !window.L) { fillPlacesList(); return; }
    lmap = makeMap(el);
    addHotel(lmap);
    lmap.setView([39.915, 116.40], 12);
    drawPlaces(focusId);
  }
  function initAreaMap(id) {
    const el = $('#leaf');
    if (!el || !window.L) return;
    lmap = makeMap(el);
    const ps = G.pois.filter((p) => p.area === id && poiLL(p));
    lmarks = ps.map((p) => poiMarker(p).addTo(lmap));
    if (lmarks.length) lmap.fitBounds(L.latLngBounds(ps.map(poiLL)), { padding: [28, 28], maxZoom: 16 });
  }
  function focusPoi(id) {
    const mk = pmarks[id];
    if (!mk || !lmap) return;
    $('#leaf').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    lmap.flyTo(mk.getLatLng(), 16, { duration: 0.6 });
    setTimeout(() => mk.openPopup(), 650);
  }

  function screenMore() {
    const hotel = inSec('hotel')[0];
    return `<h1 class="screen-title">More</h1>
      <a class="sos-card" href="#/help"><span class="sos-num">110 · 120</span><span><strong>Emergency and help</strong><span class="sub">Police, ambulance, embassy, hospitals</span></span></a>
      <h2 class="group-title">Your trip</h2>
      <ul class="list">
        ${linkRow('#/trip', 'Bookings and documents', 'Tickets, flights, hotel, passports, packing')}
        ${hotel ? linkRow('#/i/' + hotel.id, 'Hotel address', 'Show it to a driver') : ''}
      </ul>
      <h2 class="group-title">Getting around</h2>
      <ul class="list">
        ${linkRow('#/move', 'Getting around', 'Arrival, departure, stations, taxi phrases')}
        ${linkRow('#/s/phrases', 'Taxi phrases', 'Show them on screen')}
        ${linkRow('#/map', 'Subway map', 'The lines you are likely to use')}
      </ul>
      <h2 class="group-title">This app</h2>
      <ul class="list">${linkRow('#/settings', 'Trip dates, backup and updates', 'Load your files, save a copy, check for updates')}</ul>`;
  }

  function screenSettings() {
    return `
      <div class="topbar"><button class="btn-text back" data-back="more">More</button></div>
      <h1 class="screen-title">This app</h1>
      <h2 class="group-title" style="margin-top:0">Trip dates</h2>
      <div class="form-group">
        <div class="inline-2">
          <div class="field"><label for="trip-start">First day in Beijing</label><input type="date" id="trip-start" value="${esc(state.trip.start)}"></div>
          <div class="field"><label for="trip-end">Last day</label><input type="date" id="trip-end" value="${esc(state.trip.end)}"></div>
        </div>
      </div>
      <h2 class="group-title">Backup</h2>
      <p class="group-note">Everything you add is saved on this phone. Save a backup file before the trip and now and then during it, so nothing is lost if the phone is reset.</p>
      <p class="group-note">To give one item to someone else, open it and tap Send to another phone. They load the file here and it is added without changing anything else.</p>
      <div class="actions">
        <button class="btn primary" data-export>Save a backup</button>
        <label class="btn secondary">Load a backup or shared item<input type="file" accept="application/json,.json" class="vh" id="import-file"></label>
      </div>
      <h2 class="group-title">Updates</h2>
      <p class="group-note">The app works offline. When the phone is online it checks for a new version by itself. Your changes are always kept.</p>
      <div class="actions"><button class="btn quiet" data-check-update>Check for an update now</button></div>
      <h2 class="group-title">Start over</h2>
      <p class="group-note">Removes all your changes and photos and restores the original guide.</p>
      <div class="actions"><button class="btn danger" data-reset>Restore the original guide</button></div>
      <p class="footnote">Version ${APP_VERSION}, content ${SEED.version}. Facts were checked in December 2026; opening hours and prices change, so check before you go.</p>`;
  }

  function screenNotFound() {
    return `<div class="topbar"><button class="btn-text back" data-back="today">Back</button></div><div class="empty-state">This page no longer exists.</div>`;
  }

  /* ================= Router ================= */
  const TABS = [
    ['today', 'Today', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'],
    ['plan', 'Days', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'],
    ['places', 'Map', '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5z"/><path d="M9 4v13M15 6.5v13"/>'],
    ['guide', 'Guide', '<path d="M3 10h18L12 4z"/><path d="M5 10v9h14v-9M9.5 19v-5h5v5"/>'],
    ['more', 'More', '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>'],
  ];
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [a, b] = h.split('/');
    return { a: a || 'today', b: b ? decodeURIComponent(b) : '' };
  }
  function activeTab(r) {
    if (TABS.some((t) => t[0] === r.a)) return r.a;
    if (['area', 'p', 'explore'].includes(r.a)) return 'guide';
    if (r.a === 'i') { const it = byId(r.b); if (it && it.sec === 'places') return 'guide'; }
    if (r.a === 's' && r.b === 'places') return 'guide';
    return 'more';
  }


  let clockTimer = null;
  function render(scrollTop = true) {
    const r = route();
    let html;
    switch (r.a) {
      case 'today': html = screenToday(); break;
      case 'trip': html = screenTrip(); break;
      case 'explore': if (CATS[r.b]) exploreCat = r.b; html = screenExplore(); break;
      case 'move': html = screenMove(); break;
      case 'help': html = screenHelp(); break;
      case 's': html = screenSection(r.b); break;
      case 'i': html = screenItem(r.b); break;
      case 'map': html = screenMap(); break;
      case 'plan': html = screenPlan(r.b); break;
      case 'places': html = screenPlaces(); break;
      case 'guide': html = screenGuide(); break;
      case 'area': html = screenArea(r.b); break;
      case 'p': html = screenPoi(r.b); break;
      case 'more': html = screenMore(); break;
      case 'settings': html = screenSettings(); break;
      default: html = screenNotFound();
    }
    if (lmap) { lmap.remove(); lmap = null; lmarks = []; pmarks = {}; }
    $('#app').innerHTML = html;
    const tab = activeTab(r);
    $('#tabbar').innerHTML = TABS.map(([k, label, icon]) =>
      `<a href="#/${k}"${k === tab ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>${label}</a>`).join('');
    document.title = 'Beijing';
    if (r.a === 'i') { const it = byId(r.b); if (it && it.kind === 'photo') fillPhoto(it.id); }
    if (r.a === 'plan') initPlanMap(r.b);
    if (r.a === 'places') initPlacesMap(r.b);
    if (r.a === 'area') initAreaMap(r.b);
    if (scrollTop) window.scrollTo(0, 0);
    clearInterval(clockTimer);
    if (r.a === 'today') clockTimer = setInterval(() => { if (!document.querySelector('.sheet-backdrop')) render(false); }, 30000);
  }

  /* ================= Edit sheet ================= */
  function openEditor(item, isNew) {
    const it = clone(item);
    const isTicket = it.sec === 'tickets';
    const isPlace = it.sec === 'places';
    const simple = it.kind === 'check';
    const kv = (k = '', v = '') => `<div class="kv-row"><input aria-label="Label" placeholder="e.g. Booking ref…" autocomplete="off" value="${esc(k)}"><button type="button" data-kv-del aria-label="Remove this detail">×</button><textarea aria-label="Value" placeholder="Details…" autocomplete="off" rows="1">${esc(v)}</textarea></div>`;
    const html = `
      <div class="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <form class="sheet" id="editor">
          <h2 id="sheet-title">${isNew ? esc(SECTIONS[it.sec].add) : 'Edit'}</h2>
          <div class="form-group">
            <div class="field"><label for="f-title">${simple ? 'Item' : 'Title'}</label><input id="f-title" required value="${esc(it.title)}"></div>
            ${simple ? '' : `
            <div class="field"><label for="f-zh">Chinese (shown to drivers, one line per row)</label><textarea id="f-zh" class="zh" rows="2" style="min-height:56px">${esc(it.zh)}</textarea></div>
            ${isTicket ? '' : `<div class="field"><label for="f-sub">Short description</label><input id="f-sub" value="${esc(it.sub)}"></div>`}`}
            ${isPlace ? `<div class="field"><label for="f-cat">Kind of place</label><select id="f-cat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}"${(it.cat || 'sights') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>` : ''}
          </div>
          ${isTicket ? `
          <div class="form-group">
            <div class="field"><label for="f-status">Status</label><select id="f-status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${(it.status || 'todo') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
            <div class="inline-2">
              <div class="field"><label for="f-date">Visit date</label><input type="date" id="f-date" value="${esc(it.date)}"></div>
              <div class="field"><label for="f-time">Time slot</label><input type="time" id="f-time" value="${esc(it.time)}"></div>
            </div>
            <div class="inline-2">
              <div class="field"><label for="f-od">Sales open (days before)</label><input type="number" inputmode="numeric" min="0" max="90" id="f-od" value="${esc(it.opensDays)}"></div>
              <div class="field"><label for="f-ot">At (Beijing time)</label><input type="time" id="f-ot" value="${esc(it.opensTime)}"></div>
            </div>
          </div>` : ''}
          ${simple ? '' : `
          <div class="form-group">
            <div class="field"><span class="label">Details</span><div id="kv">${(it.fields || []).map(([k, v]) => kv(k, v)).join('')}</div>
            <button type="button" class="btn-text" style="justify-self:start;padding:0" data-kv-add>+ Add a detail</button></div>
          </div>
          <p class="group-note">For a phone number, write tel: before it (tel:+8610…) and it becomes tappable.</p>
          <div class="form-group">
            <div class="field"><label for="f-body">Notes</label><textarea id="f-body">${esc(it.body)}</textarea></div>
          </div>`}
          <div class="sheet-actions">
            ${isNew ? '<span></span>' : '<button type="button" class="btn danger" data-del>Delete</button>'}
            <span style="display:flex;gap:8px"><button type="button" class="btn quiet" data-cancel>Cancel</button><button type="submit" class="btn primary">Save</button></span>
          </div>
        </form>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    const back = $('.sheet-backdrop');
    const form = $('#editor');
    const close = () => back.remove();
    const sizeAreas = () => document.querySelectorAll('.kv-row textarea').forEach((ta) => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; });
    sizeAreas();
    back.addEventListener('input', (e) => { if (e.target.matches('.kv-row textarea')) sizeAreas(); });
    let dirty = false;
    form.addEventListener('input', () => { dirty = true; });
    form.querySelectorAll('input:not([type]), textarea').forEach((el) => el.setAttribute('autocomplete', 'off'));

    back.addEventListener('click', (e) => {
      if (e.target === back || e.target.closest('[data-cancel]')) { if (!dirty || confirm('Discard your changes?')) close(); }
      if (e.target.closest('[data-kv-add]')) { $('#kv').insertAdjacentHTML('beforeend', kv()); $('#kv .kv-row:last-child input').focus(); sizeAreas(); }
      if (e.target.closest('[data-kv-del]')) e.target.closest('.kv-row').remove();
      if (e.target.closest('[data-del]')) {
        if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
        state.items = state.items.filter((x) => x.id !== item.id);
        if (!state.deleted.includes(item.id)) state.deleted.push(item.id);
        save(); photoDb.del(item.id).catch(() => {});
        close();
        location.hash = '#/' + (SECTIONS[item.sec] || { back: 'today' }).back;
        render();
        toast('Deleted');
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      it.title = $('#f-title').value.trim() || 'Untitled';
      if (!simple) {
        it.zh = $('#f-zh').value.trim();
        if ($('#f-sub')) it.sub = $('#f-sub').value.trim();
        it.fields = [...document.querySelectorAll('#kv .kv-row')].map((r) => [r.querySelector('input').value.trim(), r.querySelector('textarea').value.trim()]).filter(([a, b]) => a || b);
        it.body = $('#f-body').value.replace(/\s+$/, '');
      }
      if (isPlace) it.cat = $('#f-cat').value;
      if (isTicket) {
        it.status = $('#f-status').value;
        it.date = $('#f-date').value;
        it.time = $('#f-time').value;
        it.opensDays = $('#f-od').value === '' ? '' : Number($('#f-od').value);
        it.opensTime = $('#f-ot').value;
      }
      if (isNew) state.items.push(it);
      else state.items[state.items.findIndex((x) => x.id === it.id)] = it;
      save();
      close();
      if (isNew && !simple) location.hash = `#/i/${it.id}`;
      render(false);
      toast(isNew ? 'Added' : 'Saved');
    });
  }

  function newItem(sec, extra = {}) {
    const base = { id: newId(), sec, title: '', zh: '', sub: '', fields: [], body: '' };
    if (sec === 'tickets') Object.assign(base, { status: 'todo', date: '', time: '', opensDays: '', opensTime: '', fields: [['How to book', ''], ['Booking ref', '']] });
    if (sec === 'pack') Object.assign(base, { kind: 'check', done: false });
    if (sec === 'docs') base.kind = 'photo';
    return Object.assign(base, extra);
  }

  /* ================= Show-to-driver card ================= */
  let wakeLock = null;
  function showCard(it) {
    const latin = it.sec === 'phrases' ? `${it.sub || ''}` : it.title;
    document.body.insertAdjacentHTML('beforeend', `
      <button class="show-card" aria-label="Close">
        <span class="zh-big" lang="zh-CN" translate="no">${esc(it.zh)}</span>
        <span class="latin">${esc(latin)}</span>
        <span class="close-hint">Tap anywhere to close</span>
      </button>`);
    const card = $('.show-card');
    card.focus();
    if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then((l) => { wakeLock = l; }).catch(() => {});
    card.addEventListener('click', () => { card.remove(); if (wakeLock) { wakeLock.release(); wakeLock = null; } });
  }

  /* ================= Photos ================= */
  function compress(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1800;
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Not an image')); };
      img.src = url;
    });
  }

  /* ================= Backup ================= */
  async function exportBackup() {
    let photos = {};
    try { photos = await photoDb.all(); } catch (e) { /* no photos */ }
    const data = JSON.stringify({ app: 'beijing-guide', exportedAt: new Date().toISOString(), state, photos });
    const name = `beijing-guide-backup-${bjToday()}.json`;
    const file = new File([data], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Beijing guide backup' }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    download(file);
  }
  function download(file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* Send one item (with its photo) as a small file another phone can load. */
  async function shareItem(id) {
    const it = byId(id);
    if (!it) return;
    const photos = {};
    if (it.kind === 'photo') { try { const d = await photoDb.get(id); if (d) photos[id] = d; } catch (e) { /* no photo */ } }
    const data = JSON.stringify({ app: 'beijing-guide', kind: 'items', exportedAt: new Date().toISOString(), items: [it], photos });
    const slug = (it.title || 'item').normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'item';
    const file = new File([data], `beijing-${slug}.json`, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: it.title }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    download(file);
  }

  async function importItems(parsed) {
    const incoming = parsed.items.filter((x) => x && x.id && SECTIONS[x.sec]);
    if (!incoming.length) { toast('That file has nothing this app can use.'); return; }
    let added = 0, updated = 0;
    const have = incoming.filter((it) => state.items.some((x) => x.id === it.id));
    // One question for a whole file of updates, not one per item.
    const replaceAll = have.length > 1 && confirm(`You already have ${have.length} of these items. Replace them with the versions in this file?`);
    for (const it of incoming) {
      const i = state.items.findIndex((x) => x.id === it.id);
      if (i >= 0) {
        if (have.length > 1 ? !replaceAll : !confirm(`You already have "${state.items[i].title}". Replace it with the version you received?`)) continue;
        state.items[i] = it; updated++;
      } else { state.items.push(it); added++; }
      state.deleted = state.deleted.filter((d) => d !== it.id);
      if (parsed.photos && parsed.photos[it.id]) { try { await photoDb.put(it.id, parsed.photos[it.id]); } catch (e) { /* photo skipped */ } }
    }
    save();
    if (!added && !updated) return;
    location.hash = incoming.length === 1 ? `#/i/${incoming[0].id}` : '#/today';
    render();
    toast(added && updated ? `Added ${added}, updated ${updated}` : added ? (incoming.length === 1 ? `Added "${incoming[0].title}"` : `Added ${added} items`) : (incoming.length === 1 ? `Updated "${incoming[0].title}"` : `Updated ${updated} items`));
  }
  async function importBackup(file) {
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch (e) { toast('That file is not a backup from this app.'); return; }
    if (parsed && parsed.app === 'beijing-guide' && parsed.kind === 'items' && Array.isArray(parsed.items)) { await importItems(parsed); return; }
    if (!parsed || parsed.app !== 'beijing-guide' || !parsed.state || !Array.isArray(parsed.state.items)) { toast('That file is not a backup from this app.'); return; }
    if (!confirm('Replace everything in the app with this backup?')) return;
    // Day plans come from a separate itinerary file: keep them if the backup has none.
    const keepDays = parsed.state.items.some((i) => i.sec === 'days') ? [] : state.items.filter((i) => i.sec === 'days');
    state = parsed.state;
    state.items = state.items.concat(keepDays);
    save();
    load(); // also adds any newer guide content
    try {
      await photoDb.clear();
      for (const [id, data] of Object.entries(parsed.photos || {})) await photoDb.put(id, data);
    } catch (e) { toast('Backup loaded, but photos could not be restored.'); }
    location.hash = '#/today';
    render();
    toast('Backup loaded');
  }

  /* ================= Toast and updates ================= */
  function toast(msg, action) {
    document.querySelectorAll('.toast').forEach((t) => t.remove());
    document.body.insertAdjacentHTML('beforeend', `<div class="toast" role="status"><span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}</div>`);
    const t = document.body.lastElementChild;
    if (action) t.querySelector('button').addEventListener('click', () => { t.remove(); action.run(); });
    else setTimeout(() => t.remove(), 2400);
  }

  let swReg = null;
  function watchForUpdate(reg) {
    const offer = (w) => toast('A new version of the guide is ready.', { label: 'Reload', run: () => w.postMessage('skip-waiting') });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      swReg = reg; watchForUpdate(reg);
      if (navigator.onLine) reg.update().catch(() => {});
    }).catch(() => {});
    // Reload only when an update replaces a running version, not on the very first install.
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ================= Events ================= */
  document.addEventListener('click', async (e) => {
    const t = e.target;
    const show = t.closest('[data-show]');
    if (show) { const it = byId(show.dataset.show); if (it) showCard(it); return; }
    const back = t.closest('[data-back]');
    if (back) {
      if (history.length > 1 && sessionStorage.getItem('bj-nav') === '1') history.back();
      else location.hash = '#/' + (back.dataset.back === 'explore' ? 'explore/' + exploreCat : back.dataset.back);
      return;
    }
    const edit = t.closest('[data-edit]');
    if (edit) { const it = byId(edit.dataset.edit); if (it) openEditor(it, false); return; }
    const add = t.closest('[data-add]');
    if (add) {
      const extra = add.dataset.catNew ? { cat: add.dataset.catNew } : {};
      if (add.dataset.add === 'notes') { const n = newItem('notes'); openEditor(n, true); return; }
      openEditor(newItem(add.dataset.add, extra), true); return;
    }
    const cat = t.closest('[data-cat]');
    if (cat) { exploreCat = cat.dataset.cat; history.replaceState(null, '', '#/explore/' + exploreCat); render(false); return; }
    const tog = t.closest('[data-toggle]');
    if (tog) { const it = byId(tog.dataset.toggle); it.done = !it.done; save(); render(false); return; }
    if (t.closest('[data-packedit]')) { packEdit = !packEdit; render(false); return; }
    const gtab = t.closest('[data-gtab]');
    if (gtab) { guideTab = gtab.dataset.gtab; render(false); return; }
    const showzh = t.closest('[data-showzh]');
    if (showzh) { showCard({ zh: showzh.dataset.showzh, title: showzh.dataset.showlatin, sec: 'x' }); return; }
    const mcat = t.closest('[data-mcat]');
    if (mcat) { const c = mcat.dataset.mcat; mapFilter.cats.has(c) ? mapFilter.cats.delete(c) : mapFilter.cats.add(c); mcat.setAttribute('aria-pressed', mapFilter.cats.has(c)); drawPlaces(); return; }
    if (t.closest('[data-mall]')) { mapFilter.cats = new Set(mapFilter.cats.size ? [] : Object.keys(CAT).filter((k) => k !== 'district')); render(false); return; }
    const mmine = t.closest('[data-mmine]');
    if (mmine) { mapFilter.mine = !mapFilter.mine; mmine.setAttribute('aria-pressed', mapFilter.mine); drawPlaces(); return; }
    const mloc = t.closest('[data-mlocal]');
    if (mloc) { mapFilter.local = !mapFilter.local; mloc.setAttribute('aria-pressed', mapFilter.local); drawPlaces(); return; }
    const pf = t.closest('[data-poi-focus]');
    if (pf) { focusPoi(pf.dataset.poiFocus); return; }
    const plan = t.closest('[data-plan]');
    if (plan) {
      state.trip.planVer = plan.dataset.plan.split('-')[0]; save();
      history.replaceState(null, '', '#/plan/' + plan.dataset.plan); render(false); return;
    }
    const stop = t.closest('[data-stop]');
    if (stop && lmap) {
      const m = lmarks[+stop.dataset.stop];
      if (m) { $('#leaf').scrollIntoView({ behavior: 'smooth', block: 'center' }); lmap.flyTo(m.getLatLng(), 16, { duration: 0.6 }); setTimeout(() => m.openPopup(), 650); }
      return;
    }
    if (t.closest('[data-fit]')) { planFit(); return; }
    if (t.closest('[data-locate]') && lmap) {
      lmap.once('locationfound', (ev) => { L.circleMarker(ev.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#1A73E8', fillOpacity: 1 }).addTo(lmap); lmap.flyTo(ev.latlng, 16); });
      lmap.once('locationerror', () => toast('Location is off. Allow it in Settings to see where you are.'));
      lmap.locate({ enableHighAccuracy: true, timeout: 10000 });
      return;
    }
    if (t.closest('[data-zoom]')) { $('#map').classList.toggle('zoomed'); return; }
    if (t.closest('[data-export]')) { exportBackup(); return; }
    const share = t.closest('[data-share]');
    if (share) { shareItem(share.dataset.share); return; }
    if (t.closest('[data-reset]')) {
      if (!confirm('Remove all your changes and photos, and restore the original guide?')) return;
      state = freshState(); save(); photoDb.clear().catch(() => {});
      location.hash = '#/today'; render(); toast('Original guide restored'); return;
    }
    if (t.closest('[data-check-update]')) {
      if (!navigator.onLine) { toast('You are offline. Connect to Wi-Fi to check.'); return; }
      if (!swReg) { toast('Updates work once the app is installed from its web address.'); return; }
      try { await swReg.update(); } catch (err) { /* ignore */ }
      if (!swReg.waiting && !swReg.installing) toast('You have the latest version.');
      return;
    }
    const pdel = t.closest('[data-photo-del]');
    if (pdel) { if (confirm('Remove this photo?')) { await photoDb.del(pdel.dataset.photoDel); fillPhoto(pdel.dataset.photoDel); } }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-photo]') && t.files[0]) {
      try { await photoDb.put(t.dataset.photo, await compress(t.files[0])); fillPhoto(t.dataset.photo); toast('Photo saved'); }
      catch (err) { toast('Could not save the photo. Try another image.'); }
    }
    if (t.id === 'import-file' && t.files[0]) { const f = t.files[0]; t.value = ''; importBackup(f); }
    if (t.id === 'trip-start' || t.id === 'trip-end') {
      const s = $('#trip-start').value, en = $('#trip-end').value;
      if (s && en && s <= en) { state.trip.start = s; state.trip.end = en; save(); toast('Trip dates saved'); }
      else toast('The last day must be after the first day.');
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'map-q') { mapFilter.q = e.target.value; drawPlaces(); }
  });

  window.addEventListener('hashchange', () => { sessionStorage.setItem('bj-nav', '1'); packEdit = false; render(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const card = $('.show-card'); if (card) { card.click(); return; }
    const sheet = $('.sheet-backdrop'); if (sheet) sheet.remove();
  });

  load();
  render();
})();

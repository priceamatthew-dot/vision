/* viƨion — endless inspiration for the games you want to make.
   No build step, no accounts. Boards live on your device. */
(() => {
'use strict';

/* =====================================================================
   Tiny helpers
   ===================================================================== */
const h = (tag, attrs, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;            // only ever used with the static ICONS below
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    n.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return n;
};
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((c) => c != null && c !== false));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (n) => Math.floor(Math.random() * n);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = () => Math.random().toString(36).slice(2, 10);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : '');
const plain = (html) => {
  try { return new DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent.trim(); }
  catch (e) { return ''; }
};

const ICONS = {
  bookmark: '<svg viewBox="0 0 24 24"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  sliders: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
  compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>',
  boards: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="9" rx="1.5"/><rect x="13" y="4" width="7" height="5" rx="1.5"/><rect x="13" y="11" width="7" height="9" rx="1.5"/><rect x="4" y="15" width="7" height="5" rx="1.5"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>',
  dots: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};
const ico = (n) => ICONS[n];

/* =====================================================================
   Storage + state
   ===================================================================== */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('vision.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('vision.' + k, JSON.stringify(v)); return true; } catch (e) { toast('Storage is full — export a backup in settings'); return false; } },
};
const state = {
  boards: LS.get('boards', []),
  keywords: LS.get('keywords', []),
  settings: Object.assign({ pexels: '', unsplash: '', off: {} }, LS.get('settings', {})),
  lastBoard: LS.get('lastBoard', null),
};
const changed = () => {
  LS.set('boards', state.boards);
  LS.set('keywords', state.keywords);
  LS.set('lastBoard', state.lastBoard);
  document.dispatchEvent(new CustomEvent('vision:data'));
};
const getBoard = (id) => state.boards.find((b) => b.id === id);
const isSaved = (pid) => state.boards.some((b) => b.pins.some((p) => p.id === pid));
const inBoard = (b, pid) => b.pins.some((p) => p.id === pid);

const compact = (p) => ({ id: p.id, src: p.src, img: p.img, full: p.full, w: p.w, h: p.h, title: p.title, by: p.by, link: p.link, lic: p.lic, tags: p.tags || [], topic: p.topic });
function createBoard(name, keywords = []) {
  const b = { id: uid(), name: name.trim().slice(0, 60) || 'Untitled', keywords: [], pins: [], created: Date.now() };
  keywords.forEach((k) => { k = normKw(k); if (k && !b.keywords.includes(k)) b.keywords.push(k); });
  state.boards.unshift(b);
  changed();
  return b;
}
function savePin(b, pin) {
  if (!inBoard(b, pin.id)) b.pins.unshift(compact(pin));
  state.lastBoard = b.id;
  changed();
}
function unsavePin(b, pid) {
  b.pins = b.pins.filter((p) => p.id !== pid);
  changed();
}
const normKw = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40);
function addGlobalKeyword(k) {
  k = normKw(k);
  if (!k) return null;
  if (!state.keywords.includes(k)) state.keywords.unshift(k);
  changed();
  return k;
}

/* =====================================================================
   Topics (the built-in inspiration menu)
   q  = search phrases for Wikimedia Commons / Openverse / photo sites
   m  = simple words for museum search; museum = chance a museum is queried
   ===================================================================== */
const TOPICS = [
  { id: 'dunes', label: 'Desert dunes', q: ['desert dunes', 'sand dunes sunset', 'desert landscape', 'Arrakis desert', 'oasis desert', 'desert ruins'], m: ['desert', 'dunes', 'oasis'], museum: 0.2 },
  { id: 'fantasy', label: 'Fantasy art', q: ['fantasy art', 'fantasy landscape', 'fantasy illustration', 'fantasy city', 'fantasy world', 'magical landscape'], m: ['dragon', 'castle', 'magic'], museum: 0.2 },
  { id: 'concept', label: 'Game concept art', q: ['video game concept art', 'environment concept art', 'character concept art', 'game art', 'concept art landscape'], m: null, museum: 0 },
  { id: 'dark', label: 'Dark fantasy', q: ['dark fantasy', 'gothic cathedral', 'necromancer', 'haunted castle', 'dark forest', 'gothic architecture'], m: ['skeleton', 'devil', 'gothic'], museum: 0.35 },
  { id: 'scifi', label: 'Sci-fi worlds', q: ['science fiction illustration', 'futuristic city', 'spaceship concept art', 'space station', 'alien planet', 'retro futurism'], m: null, museum: 0 },
  { id: 'cyber', label: 'Cyberpunk', q: ['cyberpunk', 'neon city night', 'Tokyo night neon', 'futuristic street night', 'neon sign rain'], m: null, museum: 0 },
  { id: 'ruins', label: 'Ancient ruins', q: ['ancient ruins', 'temple ruins', 'overgrown ruins', 'lost city', 'jungle temple', 'ruined castle'], m: ['ruins', 'temple'], museum: 0.4 },
  { id: 'forest', label: 'Enchanted forests', q: ['enchanted forest', 'misty forest', 'ancient trees', 'moss forest', 'fairy forest', 'jungle'], m: ['forest', 'trees'], museum: 0.4 },
  { id: 'mountains', label: 'Mountains', q: ['mountain landscape', 'snowy peaks', 'mountain fortress', 'alpine valley', 'mountain monastery'], m: ['mountains', 'alps'], museum: 0.5 },
  { id: 'sea', label: 'Seas & ships', q: ['stormy sea', 'pirate ship', 'coastal cliffs', 'sailing ship', 'lighthouse storm', 'shipwreck'], m: ['ship', 'storm', 'sea'], museum: 0.6 },
  { id: 'castles', label: 'Castles', q: ['medieval castle', 'fortress', 'castle on cliff', 'citadel', 'fantasy castle', 'walled city'], m: ['castle', 'fortress'], museum: 0.4 },
  { id: 'caves', label: 'Caves & dungeons', q: ['cave', 'dungeon', 'crystal cave', 'underground cavern', 'ice cave', 'catacombs'], m: ['cave', 'grotto'], museum: 0.3 },
  { id: 'creatures', label: 'Creatures & monsters', q: ['dragon', 'monster art', 'mythical creature', 'griffin', 'giant beast', 'sea monster'], m: ['dragon', 'monster', 'griffin'], museum: 0.5 },
  { id: 'characters', label: 'Characters & heroes', q: ['knight armor', 'warrior', 'wizard', 'character design', 'samurai', 'viking warrior'], m: ['knight', 'warrior', 'samurai'], museum: 0.5 },
  { id: 'armor', label: 'Weapons & armor', q: ['medieval sword', 'plate armor', 'viking shield', 'samurai armor', 'fantasy weapon'], m: ['sword', 'armor', 'shield'], museum: 0.5 },
  { id: 'pixel', label: 'Pixel art', q: ['pixel art', '8-bit game art', 'pixel art landscape', 'isometric pixel art', 'sprite art'], m: null, museum: 0 },
  { id: 'lowpoly', label: 'Low poly & 3D', q: ['low poly', 'isometric diorama', '3D render landscape', 'voxel art', 'blender render'], m: null, museum: 0 },
  { id: 'ukiyo', label: 'Ukiyo-e & Japan', q: ['ukiyo-e', 'Japanese woodblock print', 'Japanese temple', 'Japanese landscape'], m: ['ukiyo-e', 'japanese'], museum: 0.9 },
  { id: 'nouveau', label: 'Art nouveau', q: ['art nouveau', 'art nouveau poster', 'Mucha', 'art deco'], m: ['art nouveau', 'poster'], museum: 0.7 },
  { id: 'surreal', label: 'Surreal & dreamlike', q: ['surrealism', 'dreamscape', 'surreal landscape', 'floating islands'], m: ['surreal', 'dream'], museum: 0.5 },
  { id: 'ink', label: 'Ink & watercolor', q: ['watercolor landscape', 'ink drawing', 'sumi-e', 'sketch landscape'], m: ['ink', 'watercolor', 'drawing'], museum: 0.8 },
  { id: 'arch', label: 'Fantasy architecture', q: ['fantasy architecture', 'gothic architecture', 'pagoda', 'ancient temple', 'mosque dome', 'tower'], m: ['architecture', 'tower'], museum: 0.4 },
  { id: 'maps', label: 'Maps & charts', q: ['fantasy map', 'old map', 'treasure map', 'medieval map'], m: ['map'], museum: 0.4 },
  { id: 'space', label: 'Space & cosmos', q: ['nebula', 'galaxy', 'planet surface', 'astronaut', 'space art'], m: null, museum: 0 },
  { id: 'steam', label: 'Steampunk', q: ['steampunk', 'clockwork', 'airship', 'victorian machine'], m: ['machine', 'clock'], museum: 0.2 },
  { id: 'wasteland', label: 'Post-apocalyptic', q: ['abandoned city', 'wasteland', 'rusted ruins', 'overgrown city', 'abandoned factory'], m: null, museum: 0 },
  { id: 'horror', label: 'Horror', q: ['haunted house', 'foggy night', 'creepy forest', 'abandoned asylum', 'horror art'], m: ['skeleton', 'nightmare'], museum: 0.3 },
  { id: 'myth', label: 'Mythology', q: ['Norse mythology', 'Greek mythology', 'Egyptian gods', 'Aztec temple', 'mythological scene'], m: ['mythology', 'gods'], museum: 0.7 },
  { id: 'volcano', label: 'Volcanoes & fire', q: ['volcano', 'lava', 'volcanic landscape', 'burning city'], m: ['volcano', 'fire'], museum: 0.4 },
  { id: 'ice', label: 'Ice & arctic', q: ['arctic', 'glacier', 'frozen lake', 'snowstorm', 'ice palace'], m: ['snow', 'winter'], museum: 0.4 },
  { id: 'sky', label: 'Skies & auroras', q: ['dramatic sky', 'aurora', 'sunset clouds', 'night sky stars', 'storm clouds'], m: ['sky', 'clouds'], museum: 0.3 },
  { id: 'textures', label: 'Textures & patterns', q: ['stone wall texture', 'rock texture', 'ornate pattern', 'tile pattern', 'wood texture'], m: ['pattern', 'ornament'], museum: 0.3 },
];
const TILE_COLORS = ['#ff7a45,#ffc857', '#7b5cff,#d8bfd8', '#1fb6a6,#9be15d', '#ff5d8f,#ff9a5a', '#4a7bff,#8ee0ff', '#a15cff,#ff7ad9', '#3d8f5f,#d6e36b', '#c2543a,#f2b36b'];
const topicById = Object.fromEntries(TOPICS.map((t) => [t.id, t]));

/* =====================================================================
   Text → tags (used for "more like this" and board recommendations)
   ===================================================================== */
const STOP = new Set(('the and for with from that this file jpg jpeg png img image images photo photos picture pictures view views of in on at by to a an de la le el et des du un une der die das und von ' +
  'art artwork painting drawing detail panorama copy new old using made page plate fig figure unknown untitled scan wikimedia commons flickr cc by sa free stock ' +
  'dsc pxl img hdr edit edited version final crop cropped small large top side front back one two three four five six')
  .split(' '));
function tagsFrom(title, extra) {
  const out = [];
  const add = (w) => { w = w.toLowerCase(); if (w.length >= 3 && w.length <= 20 && !STOP.has(w) && !/^\d/.test(w) && !out.includes(w)) out.push(w); };
  String(title || '').split(/[^\p{L}]+/u).forEach(add);
  (extra || []).forEach((t) => String(t).split(/[^\p{L}]+/u).forEach(add));
  return out.slice(0, 10);
}

/* =====================================================================
   Image sources (all free, all callable straight from the phone)
   ===================================================================== */
const SRC_NAME = { commons: 'Wikimedia Commons', openverse: 'Openverse', cleveland: 'Cleveland Museum of Art', pexels: 'Pexels', unsplash: 'Unsplash' };

async function getJSON(url, headers) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 14000);
  try {
    const r = await fetch(url, { headers, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const qs = (o) => Object.entries(o).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');

const SOURCES = {
  commons: {
    start: () => rnd(5),
    async run(q, page) {
      const limit = 20;
      const j = await getJSON('https://commons.wikimedia.org/w/api.php?' + qs({
        action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: 6, gsrlimit: limit, gsroffset: page * limit,
        gsrsearch: q + ' filetype:bitmap -nude -naked -erotic -porn',
        prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: 500, iiextmetadatafilter: 'Artist|LicenseShortName',
      }));
      const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
      const out = [];
      for (const pg of pages) {
        const ii = pg.imageinfo && pg.imageinfo[0];
        if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime)) continue;
        if (ii.width < 450 || ii.height < 300) continue;
        const thumb = safeUrl(ii.thumburl) || safeUrl(ii.url);
        if (!thumb) continue;
        const title = pg.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' ');
        const meta = ii.extmetadata || {};
        out.push({
          id: 'wc:' + pg.pageid, src: 'commons', img: thumb,
          full: ii.width > 1280 ? thumb.replace(/\/\d+px-/, '/1280px-') : thumb,
          w: ii.thumbwidth || ii.width, h: ii.thumbheight || ii.height,
          title, by: plain(meta.Artist && meta.Artist.value).slice(0, 80), lic: plain(meta.LicenseShortName && meta.LicenseShortName.value),
          link: safeUrl(ii.descriptionurl), tags: tagsFrom(title),
        });
      }
      return out;
    },
  },
  openverse: {
    start: () => rnd(6),
    async run(q, page) {
      if (page >= 12) return [];
      const j = await getJSON('https://api.openverse.org/v1/images/?' + qs({ q, page: page + 1, page_size: 20, mature: 'false' }));
      return (j.results || []).filter((r) => safeUrl(r.thumbnail || r.url)).map((r) => ({
        id: 'ov:' + r.id, src: 'openverse', img: safeUrl(r.thumbnail) || safeUrl(r.url), full: safeUrl(r.url) || safeUrl(r.thumbnail),
        w: r.width || 4, h: r.height || 3, title: r.title || q, by: r.creator || '', lic: r.license ? (r.license + ' ' + (r.license_version || '')).trim().toUpperCase() : '',
        link: safeUrl(r.foreign_landing_url), tags: tagsFrom(r.title, (r.tags || []).map((t) => t.name).slice(0, 6)),
      }));
    },
  },
  cleveland: {
    start: () => rnd(3),
    async run(q, page) {
      const type = pick(['Painting', 'Print', 'Drawing']);
      const j = await getJSON('https://openaccess-api.clevelandart.org/api/artworks/?' + qs({
        q, has_image: 1, cc0: 1, type, limit: 20, skip: page * 20, fields: 'id,title,images,creators,url,type',
      }));
      return (j.data || []).filter((a) => a.images && a.images.web && safeUrl(a.images.web.url)).map((a) => ({
        id: 'cma:' + a.id, src: 'cleveland', img: a.images.web.url,
        full: a.images.web.url,
        w: parseInt(a.images.web.width, 10) || 4, h: parseInt(a.images.web.height, 10) || 3,
        title: a.title || q, by: ((a.creators && a.creators[0] && a.creators[0].description) || '').split(' (')[0], lic: 'CC0',
        link: safeUrl(a.url), tags: tagsFrom(a.title, [q]),
      }));
    },
  },
  pexels: {
    start: () => rnd(4),
    async run(q, page) {
      const j = await getJSON('https://api.pexels.com/v1/search?' + qs({ query: q, per_page: 30, page: page + 1 }), { Authorization: state.settings.pexels });
      return (j.photos || []).map((p) => ({
        id: 'px:' + p.id, src: 'pexels', img: p.src.large, full: p.src.large2x || p.src.large, w: p.width, h: p.height,
        title: p.alt || q, by: p.photographer || '', lic: 'Pexels license', link: safeUrl(p.url), tags: tagsFrom(p.alt, [q]),
      }));
    },
  },
  unsplash: {
    start: () => rnd(4),
    async run(q, page) {
      const j = await getJSON('https://api.unsplash.com/search/photos?' + qs({ query: q, per_page: 30, page: page + 1, client_id: state.settings.unsplash }));
      return (j.results || []).map((p) => ({
        id: 'us:' + p.id, src: 'unsplash', img: p.urls.small, full: p.urls.regular, w: p.width, h: p.height,
        title: p.alt_description || p.description || q, by: (p.user && p.user.name) || '', lic: 'Unsplash license',
        link: safeUrl(p.links && p.links.html ? p.links.html + '?utm_source=vision&utm_medium=referral' : ''), tags: tagsFrom(p.alt_description, [q]),
      }));
    },
  },
};

function chooseSources(spec) {
  const s = state.settings, off = s.off || {};
  const list = [];
  if (!off.commons) list.push('commons');
  if (!off.openverse && Math.random() < 0.55) list.push('openverse');
  if (!off.cleveland && spec.mq && Math.random() < (spec.museum == null ? 0.35 : spec.museum)) list.push('cleveland');
  if (s.pexels && !off.pexels) list.push('pexels');
  if (s.unsplash && !off.unsplash) list.push('unsplash');
  if (!list.length) list.push('commons');
  return list;
}
async function fetchSource(name, spec, pageState) {
  const q = name === 'cleveland' ? spec.mq : spec.q;
  const key = name + '|' + q;
  const page = pageState.has(key) ? pageState.get(key) : SOURCES[name].start();
  pageState.set(key, page + 1);
  return SOURCES[name].run(q, page);
}
function interleave(lists) {
  const out = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

/* =====================================================================
   Query generators — each returns () => ({q, mq, museum, topic})
   attempt number goes up when a query comes back empty, so we relax it.
   ===================================================================== */
const genTopic = (t) => (attempt) => ({ q: pick(t.q), mq: t.m ? pick(t.m) : null, museum: t.museum, topic: t.id });
const MODS = ['art', 'illustration', 'concept art', 'painting', 'landscape'];
const genKeyword = (k) => (attempt) => ({ q: attempt < 2 && Math.random() < 0.35 ? k + ' ' + pick(MODS) : k, mq: k, museum: 0.35 });
const genRaw = (q) => (attempt) => ({ q: attempt < 3 ? q : q.split(' ')[0], mq: q.split(' ').slice(0, 2).join(' '), museum: 0.35 });

function boardWeights(b) {
  const w = new Map();
  b.keywords.forEach((k) => w.set(k, (w.get(k) || 0) + 4));
  const tally = new Map();
  b.pins.forEach((p) => (p.tags || []).forEach((t) => tally.set(t, (tally.get(t) || 0) + 1)));
  const derived = [...tally.entries()].filter(([t]) => !b.keywords.includes(t)).sort((a, z) => z[1] - a[1]).slice(0, 10);
  return { derived };
}
function weighted(entries) {
  const total = entries.reduce((s, [, n]) => s + n, 0);
  let r = Math.random() * total;
  for (const [t, n] of entries) { r -= n; if (r <= 0) return t; }
  return entries[0][0];
}
const genBoard = (b) => (attempt) => {
  const { derived } = boardWeights(b);
  const kws = b.keywords;
  let parts = [];
  if (kws.length) parts.push(pick(kws));
  if (derived.length && (!kws.length || Math.random() < 0.6)) parts.push(weighted(derived));
  if (kws.length > 1 && Math.random() < 0.25) parts = [...new Set([pick(kws), pick(kws)])];
  if (!parts.length) return genTopic(pick(TOPICS))(attempt);
  if (attempt >= 2) parts = parts.slice(0, 1);
  return { q: parts.join(' '), mq: parts[0], museum: 0.35 };
};
const genForYou = (attempt) => {
  const r = Math.random();
  const boards = state.boards.filter((b) => b.keywords.length || b.pins.length);
  if (boards.length && r < 0.5) return genBoard(pick(boards))(attempt);
  if (state.keywords.length && r < 0.75) return genKeyword(pick(state.keywords))(attempt);
  return genTopic(pick(TOPICS))(attempt);
};
const genMoreLike = (pin) => (attempt) => {
  const tags = (pin.tags || []).slice(0, 5);
  const t = pin.topic && topicById[pin.topic];
  if (t && (Math.random() < 0.5 || !tags.length)) return genTopic(t)(attempt);
  if (!tags.length) return genTopic(pick(TOPICS))(attempt);
  const parts = attempt >= 2 || tags.length < 2 ? [pick(tags)] : [...new Set([pick(tags), pick(tags)])];
  return { q: parts.join(' '), mq: parts[0], museum: 0.3, topic: pin.topic };
};

/* =====================================================================
   Overlays, sheets, toasts
   ===================================================================== */
const app = () => document.getElementById('app');

function pushOverlay(el, cleanup) {
  app().append(el);
  el.__cleanup = cleanup;
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  const close = () => {
    el.classList.remove('in');
    setTimeout(() => { el.remove(); if (el.__cleanup) el.__cleanup(); }, 260);
  };
  return close;
}

function sheet(title, body, onClose) {
  const backdrop = h('div', { class: 'backdrop' });
  const panel = h('div', { class: 'sheet' }, h('div', { class: 'grab' }), title ? h('h3', {}, title) : null, body);
  const wrap = h('div', { class: 'sheetwrap' }, backdrop, panel);
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    wrap.classList.remove('in');
    setTimeout(() => wrap.remove(), 260);
    if (onClose) onClose();
  };
  backdrop.addEventListener('click', close);
  return { close, panel, wrap };
}

function ask({ title, fields, cta }) {
  return new Promise((resolve) => {
    let done = false;
    const inputs = fields.map((f) => h('input', { type: 'text', name: f.name, placeholder: f.placeholder || '', value: f.value || '', autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'done' }));
    const form = h('form', {},
      fields.map((f, i) => [f.label ? h('label', {}, f.label) : null, inputs[i]]),
      h('button', { class: 'btn primary block', type: 'submit' }, cta || 'Done'));
    const s = sheet(title, form, () => { if (!done) resolve(null); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      done = true;
      resolve(Object.fromEntries(fields.map((f, i) => [f.name, inputs[i].value.trim()])));
      s.close();
    });
    setTimeout(() => inputs[0].focus(), 320);
  });
}

let toastTimer;
function toast(msg, action) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: 'toast' }, h('span', {}, msg), action ? h('button', { onclick: () => { action.fn(); t.remove(); } }, action.label) : null);
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, action ? 4500 : 2400);
}

/* =====================================================================
   The infinite masonry feed
   ===================================================================== */
class Feed {
  constructor(scroller) {
    this.scroller = scroller;
    this.root = h('div', { class: 'feed' });
    this.cols = h('div', { class: 'cols' });
    this.statusEl = h('div', { class: 'feed-status' });
    this.sentinel = h('div', { class: 'sentinel' });
    this.root.append(this.cols, this.statusEl, this.sentinel);
    this.items = [];
    this.shown = new Set();
    this.pageState = new Map();
    this.token = 0;
    this.loading = false;
    this.done = false;
    this.gen = null;
    this.exclude = null;
    this.colEls = [];
    this.heights = [];
    this.n = 0;
    this.colW = 0;
    this.io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) this.loadMore(); }, { root: scroller, rootMargin: '1400px 0px' });
    this.io.observe(this.sentinel);
    this.ro = new ResizeObserver(() => this.relayout());
    this.ro.observe(this.root);
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.onData = () => this.refreshSaved();
    document.addEventListener('vision:data', this.onData);
  }
  destroy() { this.token++; this.io.disconnect(); this.ro.disconnect(); document.removeEventListener('vision:data', this.onData); }

  clear() {
    this.token++;
    this.items = []; this.shown = new Set(); this.pageState = new Map();
    this.loading = false; this.done = false;
    this.cols.replaceChildren(); this.colEls = []; this.heights = []; this.n = 0;
    this.setStatus('');
    this.scroller.scrollTop = 0;
  }
  reset(gen) {
    this.clear();
    this.gen = gen;
    this.relayout(true);
    this.loadMore();
  }
  setStatic(pins, emptyNote) {
    this.clear();
    this.gen = null;
    this.relayout(true);
    this.addPins(pins);
    if (!pins.length && emptyNote) this.setStatus('note', emptyNote);
  }
  setStatus(kind, note) {
    this.statusEl.replaceChildren();
    if (kind === 'loading') this.statusEl.append(h('div', { class: 'spin' }));
    else if (kind === 'empty') this.statusEl.append('That’s everything for this one — nice.', h('br'), h('button', { class: 'btn', onclick: () => this.moreAnyway() }, 'Dig deeper'));
    else if (kind === 'offline') this.statusEl.append('Can’t reach the image sources right now.', h('br'), h('button', { class: 'btn', onclick: () => this.moreAnyway() }, 'Try again'));
    else if (kind === 'note') this.statusEl.append(note);
  }
  moreAnyway() { this.pageState.clear(); this.done = false; this.loadMore(); }

  relayout(force) {
    const w = this.root.clientWidth;
    if (!w) return;
    const n = w < 560 ? 2 : w < 860 ? 3 : w < 1200 ? 4 : 5;
    const gap = 10;
    this.colW = (w - 20 - gap * (n - 1)) / n;
    if (!force && n === this.n && this.colEls.length) return;
    this.n = n;
    this.cols.replaceChildren();
    this.colEls = Array.from({ length: n }, () => h('div', { class: 'col' }));
    this.heights = new Array(n).fill(0);
    this.cols.append(...this.colEls);
    this.items.forEach((it) => { if (!it.dead) this.place(it); });
  }
  place(it) {
    if (!this.colEls.length) return;
    let idx = 0;
    for (let i = 1; i < this.heights.length; i++) if (this.heights[i] < this.heights[idx]) idx = i;
    this.colEls[idx].append(it.node);
    this.heights[idx] += it.ratio * this.colW + 10;
  }
  addPins(pins) {
    for (const pin of pins) {
      const it = this.makeItem(pin);
      this.items.push(it);
      this.place(it);
    }
  }
  makeItem(pin) {
    const ratio = clamp((pin.h || 1) / (pin.w || 1), 0.6, 1.8);
    const img = h('img', { alt: pin.title || '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    const ph = h('div', { class: 'ph', style: { aspectRatio: '1 / ' + ratio } }, img);
    const save = h('button', { class: 'save' + (isSaved(pin.id) ? ' on' : ''), 'aria-label': 'Save to board', html: ico('bookmark') });
    const node = h('article', { class: 'pin' }, ph, save);
    node.__pin = pin;
    const it = { pin, node, ratio, dead: false };
    img.addEventListener('load', () => node.classList.add('ready'));
    img.addEventListener('error', () => {
      it.dead = true; node.remove();
      clearTimeout(this.deadT);
      this.deadT = setTimeout(() => this.relayout(true), 350);
    });
    img.src = pin.img;
    return it;
  }
  refreshSaved() {
    this.cols.querySelectorAll('.pin').forEach((n) => n.querySelector('.save').classList.toggle('on', isSaved(n.__pin.id)));
  }
  onClick(e) {
    const node = e.target.closest('.pin');
    if (!node) return;
    if (e.target.closest('.save')) quickSave(node.__pin);
    else openPin(node.__pin);
  }

  async loadMore() {
    if (!this.gen || this.loading || this.done) return;
    const token = this.token;
    this.loading = true;
    this.setStatus('loading');
    let added = 0, failed = 0, attempts = 0;
    while (attempts < 6 && added < 12) {
      const spec = this.gen(attempts);
      attempts++;
      const jobs = chooseSources(spec).map((s) => fetchSource(s, spec, this.pageState));
      const res = await Promise.allSettled(jobs);
      if (token !== this.token) return;
      const lists = res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
      if (!lists.length) failed++;
      const pins = interleave(lists).filter((p) => !this.shown.has(p.id) && !(this.exclude && this.exclude(p.id)));
      pins.forEach((p) => { this.shown.add(p.id); if (spec.topic) p.topic = spec.topic; });
      this.addPins(pins);
      added += pins.length;
    }
    if (token !== this.token) return;
    this.loading = false;
    if (!added) { this.done = true; this.setStatus(failed >= attempts ? 'offline' : 'empty'); return; }
    this.setStatus('');
    requestAnimationFrame(() => {
      if (token !== this.token || !this.root.offsetWidth) return;
      const r = this.sentinel.getBoundingClientRect();
      if (r.top < window.innerHeight + 1400) this.loadMore();
    });
  }
}

/* =====================================================================
   Saving
   ===================================================================== */
function quickSave(pin) {
  const last = getBoard(state.lastBoard);
  if (last && !inBoard(last, pin.id)) {
    savePin(last, pin);
    toast('Saved to ' + last.name, { label: 'Change', fn: () => savePicker(pin) });
  } else savePicker(pin);
}

function savePicker(pin) {
  const list = h('div');
  const render = () => {
    fill(list,
      h('button', { class: 'pick', onclick: newBoard },
        h('div', { class: 'th', html: ico('plus') }), h('div', { class: 'nm' }, 'New board')),
      state.boards.map((b) => {
        const on = inBoard(b, pin.id);
        const cover = b.pins[0] && b.pins[0].img;
        return h('button', { class: 'pick' + (on ? ' on' : ''), onclick: () => toggle(b) },
          h('div', { class: 'th' }, cover ? h('img', { src: cover, alt: '' }) : h('span', { html: ico('boards') })),
          h('div', { class: 'nm' }, b.name, h('small', {}, b.pins.length + ' pin' + (b.pins.length === 1 ? '' : 's'))),
          h('div', { class: 'ck', html: ico('check') }));
      }));
  };
  const toggle = (b) => {
    if (inBoard(b, pin.id)) unsavePin(b, pin.id); else savePin(b, pin);
    render();
  };
  const newBoard = async () => {
    const v = await ask({ title: 'New board', cta: 'Create & save', fields: [
      { name: 'name', label: 'Name', placeholder: 'e.g. Desert game' },
      { name: 'kw', label: 'Keywords (optional, comma separated)', placeholder: 'dunes, ruins, two suns' }] });
    if (!v) return;
    const b = createBoard(v.name, v.kw.split(','));
    savePin(b, pin);
    render();
    toast('Saved to ' + b.name);
  };
  render();
  sheet('Save to board', list);
}

/* =====================================================================
   Pin details
   ===================================================================== */
function openPin(pin) {
  const img = h('img', { class: 'big', src: pin.img, alt: pin.title || '', referrerpolicy: 'no-referrer' });
  if (pin.full && pin.full !== pin.img) {
    const hi = new Image();
    hi.referrerPolicy = 'no-referrer';
    hi.onload = () => { img.src = pin.full; };
    hi.src = pin.full;
  }
  const saveBtn = h('button', { class: 'btn primary' });
  const paintSave = () => { saveBtn.replaceChildren(h('span', { html: ico('bookmark') }), isSaved(pin.id) ? 'Saved' : 'Save'); saveBtn.classList.toggle('on', isSaved(pin.id)); saveBtn.classList.toggle('primary', !isSaved(pin.id)); };
  paintSave();
  saveBtn.addEventListener('click', () => quickSave(pin));
  const onData = () => paintSave();
  document.addEventListener('vision:data', onData);

  const modal = h('div', { class: 'modal' });
  const close = () => { modal.classList.remove('in'); document.removeEventListener('vision:data', onData); setTimeout(() => modal.remove(), 250); };
  const meta = [pin.by ? 'By ' + pin.by : '', pin.lic, SRC_NAME[pin.src]].filter(Boolean).join(' · ');
  const tags = (pin.tags || []).slice(0, 8);
  const card = h('div', { class: 'card' },
    h('button', { class: 'iconbtn close', 'aria-label': 'Close', onclick: close, html: ico('x') }),
    img,
    h('div', { class: 'body' },
      h('h2', {}, pin.title || 'Untitled'),
      h('div', { class: 'meta' }, meta),
      h('div', { class: 'row' },
        saveBtn,
        h('button', { class: 'btn', onclick: () => { close(); openFeedScreen({ title: 'More like this', gen: genMoreLike(pin), tags: tags.slice(0, 3) }); } }, h('span', { html: ico('spark') }), 'More like this'),
        pin.link ? h('a', { class: 'btn', href: pin.link, target: '_blank', rel: 'noopener noreferrer' }, h('span', { html: ico('link') }), 'Source') : null),
      tags.length ? h('div', { class: 'sec', style: { margin: '4px 0 10px' } }, 'Explore') : null,
      h('div', { class: 'tags' }, tags.map((t) => h('button', { class: 'chip small', onclick: () => { close(); openFeedScreen({ title: t, gen: genRaw(t), searchTerm: t }); } }, t)))));
  modal.append(card);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  document.body.append(modal);
  requestAnimationFrame(() => modal.classList.add('in'));
}

/* =====================================================================
   A generic full-screen scrolling feed (search results, more-like-this…)
   ===================================================================== */
function openFeedScreen({ title, gen, searchTerm }) {
  const scroller = h('div', { class: 'scroll' });
  const feed = new Feed(scroller);
  const el = h('div', { class: 'overlay' });
  let close;
  const actions = h('div', { class: 'actions' });
  if (searchTerm) {
    actions.append(
      h('button', { class: 'btn', onclick: () => { addGlobalKeyword(searchTerm); toast('Added “' + searchTerm + '” to your keywords'); } }, '+ Keyword'),
      h('button', { class: 'btn', onclick: async () => {
        const v = await ask({ title: 'Make a board', cta: 'Create', fields: [{ name: 'name', label: 'Board name', value: cap(searchTerm) }] });
        if (!v) return;
        const b = createBoard(v.name, [searchTerm]);
        toast('Board created');
        close(); openBoard(b.id);
      } }, '+ Board'));
  }
  el.append(
    h('div', { class: 'top' }, h('button', { class: 'iconbtn', 'aria-label': 'Back', onclick: () => close(), html: ico('back') }), h('h1', {}, title), actions),
    scroller);
  scroller.append(feed.root);
  close = pushOverlay(el, () => feed.destroy());
  feed.reset(gen);
}

/* =====================================================================
   Discover tab
   ===================================================================== */
function buildDiscover() {
  const screen = h('section', { class: 'screen on', id: 'tab-discover' });
  const scroller = h('div', { class: 'scroll' });
  const feed = new Feed(scroller);
  const chips = h('div', { class: 'chips' });
  let active = { type: 'foryou' };

  const isActive = (t, id) => active.type === t && active.id === id;
  const activate = (a, gen) => { active = a; renderChips(); feed.reset(gen); };

  function renderChips() {
    fill(chips,
      h('button', { class: 'chip add', 'aria-label': 'Add keyword', html: ico('plus'), onclick: addKeyword }),
      h('button', { class: 'chip' + (isActive('foryou') ? ' on' : ''), onclick: () => activate({ type: 'foryou' }, genForYou) }, 'For you'),
      state.boards.map((b) => h('button', { class: 'chip board' + (isActive('board', b.id) ? ' on' : ''), onclick: () => activate({ type: 'board', id: b.id }, genBoard(b)) }, b.name)),
      state.keywords.map((k) => h('button', { class: 'chip kw' + (isActive('kw', k) ? ' on' : ''), onclick: () => activate({ type: 'kw', id: k }, genKeyword(k)) },
        k, h('span', { class: 'x', html: ico('x'), onclick: (e) => { e.stopPropagation(); removeKeyword(k); } }))),
      TOPICS.map((t) => h('button', { class: 'chip' + (isActive('topic', t.id) ? ' on' : ''), onclick: () => activate({ type: 'topic', id: t.id }, genTopic(t)) }, t.label)));
  }
  async function addKeyword() {
    const v = await ask({ title: 'Add a keyword', cta: 'Add', fields: [{ name: 'k', placeholder: 'e.g. floating islands, neon ruins…' }] });
    if (!v || !v.k) return;
    const k = addGlobalKeyword(v.k);
    if (k) activate({ type: 'kw', id: k }, genKeyword(k));
  }
  function removeKeyword(k) {
    state.keywords = state.keywords.filter((x) => x !== k);
    changed();
    if (isActive('kw', k)) activate({ type: 'foryou' }, genForYou);
  }
  document.addEventListener('vision:data', () => { if (active.type === 'board' && !getBoard(active.id)) active = { type: 'foryou' }; renderChips(); });

  const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const banner = isIOS && !standalone && !LS.get('hideInstall', false)
    ? h('div', { class: 'banner' },
      h('div', { style: { flex: 1 } }, h('b', {}, 'Install viƨion: '), 'tap the Share button in Safari, then “Add to Home Screen”.'),
      h('button', { 'aria-label': 'Dismiss', html: ico('x'), onclick: (e) => { LS.set('hideInstall', true); e.currentTarget.parentNode.remove(); } }))
    : null;

  screen.append(
    h('div', { class: 'top' }, h('div', { class: 'wm' }, 'vi', h('i', { class: 'rs' }, 's'), 'ion'), h('div', { class: 'sp' }),
      h('button', { class: 'iconbtn', 'aria-label': 'Settings', onclick: openSettings, html: ico('sliders') })),
    chips, scroller);
  if (banner) scroller.append(banner);
  scroller.append(feed.root);
  renderChips();
  return { screen, start: () => feed.reset(genForYou) };
}

/* =====================================================================
   Search tab
   ===================================================================== */
function buildSearch() {
  const screen = h('section', { class: 'screen', id: 'tab-search' });
  const scroller = h('div', { class: 'scroll' });
  const input = h('input', { type: 'search', placeholder: 'Search anything — ruins, neon, dragons…', enterkeyhint: 'search', autocomplete: 'off', autocapitalize: 'none' });
  const form = h('form', { class: 'searchbar' }, h('span', { html: ico('search') }), input);
  const recent = h('div', { class: 'recent' });
  const go = (q) => {
    q = normKw(q);
    if (!q) return;
    const r = LS.get('recent', []).filter((x) => x !== q);
    r.unshift(q);
    LS.set('recent', r.slice(0, 10));
    paintRecent();
    input.blur();
    openFeedScreen({ title: q, gen: genRaw(q), searchTerm: q });
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); go(input.value); });
  const paintRecent = () => {
    const r = LS.get('recent', []);
    recent.replaceChildren(...r.map((q) => h('button', { class: 'chip small', onclick: () => go(q) }, q)));
    recentHead.style.display = r.length ? '' : 'none';
  };
  const recentHead = h('div', { class: 'sec' }, 'Recent');
  const tiles = h('div', { class: 'tiles' }, TOPICS.map((t, i) =>
    h('button', { class: 'tile', style: { background: 'linear-gradient(135deg,' + TILE_COLORS[i % TILE_COLORS.length] + ')' }, onclick: () => openFeedScreen({ title: t.label, gen: genTopic(t) }) }, t.label)));
  scroller.append(recentHead, recent, h('div', { class: 'sec' }, 'Browse ideas'), tiles);
  paintRecent();
  screen.append(h('div', { class: 'top' }, h('h1', {}, 'Search')), form, scroller);
  return { screen };
}

/* =====================================================================
   Boards tab + board view
   ===================================================================== */
function buildBoards() {
  const screen = h('section', { class: 'screen', id: 'tab-boards' });
  const scroller = h('div', { class: 'scroll' });
  const render = () => {
    scroller.replaceChildren();
    if (!state.boards.length) {
      scroller.append(h('div', { class: 'empty-note' }, h('b', {}, 'No boards yet.'), h('br'),
        'Make one, add a few keywords, and viƨion will keep finding new pictures that fit it — forever.', h('br'), h('br'),
        h('button', { class: 'btn primary', onclick: newBoard }, '+ New board')));
      return;
    }
    scroller.append(h('div', { class: 'bgrid' }, state.boards.map((b) => {
      const imgs = b.pins.slice(0, 4).map((p) => h('img', { src: p.img, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
      const cover = imgs.length
        ? h('div', { class: 'cover' + (imgs.length < 4 ? ' one' : '') }, imgs.length < 4 ? imgs[0] : imgs)
        : h('div', { class: 'cover empty', html: ico('spark') });
      return h('button', { class: 'bcard', onclick: () => openBoard(b.id) }, cover,
        h('div', { class: 'bname' }, b.name),
        h('div', { class: 'bmeta' }, b.pins.length + ' pin' + (b.pins.length === 1 ? '' : 's') + (b.keywords.length ? ' · ' + b.keywords.join(', ') : '')));
    })));
  };
  async function newBoard() {
    const v = await ask({ title: 'New board', cta: 'Create', fields: [
      { name: 'name', label: 'Name', placeholder: 'e.g. Desert game' },
      { name: 'kw', label: 'Keywords (optional, comma separated)', placeholder: 'dunes, ruins, two suns' }] });
    if (!v) return;
    const b = createBoard(v.name, v.kw.split(','));
    openBoard(b.id);
  }
  document.addEventListener('vision:data', render);
  screen.append(h('div', { class: 'top' }, h('h1', {}, 'Boards'), h('button', { class: 'iconbtn', 'aria-label': 'New board', onclick: newBoard, html: ico('plus') })), scroller);
  render();
  return { screen };
}

function openBoard(id) {
  const board = getBoard(id);
  if (!board) return;
  let tab = board.pins.length ? 'saved' : 'rec';
  const scroller = h('div', { class: 'scroll' });
  const feed = new Feed(scroller);
  const title = h('h1', {}, board.name);
  const kwrow = h('div', { class: 'kwrow' });
  const hint = h('div', { class: 'hint' });
  const seg = h('div', { class: 'seg' });
  let close;

  const showRec = () => { feed.exclude = (pid) => inBoard(board, pid); feed.reset(genBoard(board)); };
  const showSaved = () => { feed.exclude = null; feed.setStatic(board.pins, 'Nothing saved yet. Hit “Recommended” and tap the bookmark on anything you love.'); };
  const paint = () => {
    title.textContent = board.name;
    kwrow.replaceChildren(
      ...board.keywords.map((k) => h('span', { class: 'chip on small' }, k, h('span', { class: 'x', html: ico('x'), onclick: () => { board.keywords = board.keywords.filter((x) => x !== k); changed(); if (tab === 'rec') showRec(); } }))),
      h('button', { class: 'chip add small', onclick: addKw }, '+ keyword'));
    seg.replaceChildren(
      h('button', { class: tab === 'rec' ? 'on' : '', onclick: () => setTab('rec') }, 'Recommended'),
      h('button', { class: tab === 'saved' ? 'on' : '', onclick: () => setTab('saved') }, 'Saved (' + board.pins.length + ')'));
    hint.textContent = tab === 'rec'
      ? (board.keywords.length || board.pins.length ? 'An endless feed tuned to this board’s keywords and everything you’ve saved here.' : 'Add keywords or save a few pins and this feed will lock onto your taste.')
      : '';
  };
  const setTab = (t) => { tab = t; paint(); if (t === 'rec') showRec(); else showSaved(); };
  async function addKw() {
    const v = await ask({ title: 'Add keywords to ' + board.name, cta: 'Add', fields: [{ name: 'k', label: 'Comma separated', placeholder: 'e.g. sandstorm, ancient ruins' }] });
    if (!v || !v.k) return;
    v.k.split(',').map(normKw).filter(Boolean).forEach((k) => { if (!board.keywords.includes(k)) board.keywords.push(k); });
    changed();
    paint();
    if (tab === 'rec') showRec();
  }
  async function menu() {
    const body = h('div', {},
      h('button', { class: 'btn block', onclick: async () => {
        s.close();
        const v = await ask({ title: 'Rename board', cta: 'Save', fields: [{ name: 'name', value: board.name }] });
        if (v && v.name) { board.name = v.name.slice(0, 60); changed(); paint(); }
      } }, 'Rename'),
      h('button', { class: 'btn block danger', onclick: () => {
        s.close();
        state.boards = state.boards.filter((b) => b.id !== board.id);
        if (state.lastBoard === board.id) state.lastBoard = null;
        changed();
        close();
        toast('Board deleted');
      } }, 'Delete board'));
    const s = sheet(board.name, body);
  }
  const onData = () => { if (!getBoard(id)) return; if (tab === 'saved') { paint(); showSaved(); } else paint(); };
  document.addEventListener('vision:data', onData);

  const el = h('div', { class: 'overlay' },
    h('div', { class: 'top' }, h('button', { class: 'iconbtn', 'aria-label': 'Back', onclick: () => close(), html: ico('back') }), title,
      h('button', { class: 'iconbtn', 'aria-label': 'Refresh', onclick: () => { if (tab === 'rec') showRec(); }, html: ico('refresh') }),
      h('button', { class: 'iconbtn', 'aria-label': 'Board options', onclick: menu, html: ico('dots') })),
    scroller);
  scroller.append(kwrow, seg, hint, feed.root);
  close = pushOverlay(el, () => { document.removeEventListener('vision:data', onData); feed.destroy(); });
  paint();
  if (tab === 'rec') showRec(); else showSaved();
}

/* =====================================================================
   Settings
   ===================================================================== */
function openSettings() {
  const s = state.settings;
  const sw = (key, label) => h('label', { class: 'switch', style: { margin: 0, color: 'var(--text)', fontSize: '16px' } }, label,
    h('input', { type: 'checkbox', checked: !(s.off && s.off[key]) || null, onchange: (e) => { s.off = s.off || {}; s.off[key] = !e.target.checked; LS.set('settings', s); } }));
  const pexels = h('input', { type: 'password', placeholder: 'Pexels API key (optional)', value: s.pexels || '', autocomplete: 'off' });
  const unsplash = h('input', { type: 'password', placeholder: 'Unsplash access key (optional)', value: s.unsplash || '', autocomplete: 'off' });
  const backup = h('textarea', { placeholder: 'Paste a backup here to restore it' });
  const body = h('div', {},
    h('label', {}, 'Image sources'),
    sw('commons', 'Wikimedia Commons'), sw('openverse', 'Openverse'), sw('cleveland', 'Cleveland Museum of Art'),
    h('label', {}, 'Optional photo sources (free keys)'),
    pexels, h('div', { style: { height: '8px' } }), unsplash,
    h('div', { class: 'small', style: { marginTop: '8px' } }, 'Add a free Pexels or Unsplash key for lots more high-quality photos. Keys stay on this device.'),
    h('button', { class: 'btn primary block', onclick: () => { s.pexels = pexels.value.trim(); s.unsplash = unsplash.value.trim(); LS.set('settings', s); toast('Saved'); sh.close(); } }, 'Save sources'),
    h('label', {}, 'Backup'),
    h('button', { class: 'btn block', style: { marginTop: 0 }, onclick: async () => {
      const data = JSON.stringify({ v: 1, boards: state.boards, keywords: state.keywords });
      try { await navigator.clipboard.writeText(data); toast('Backup copied — paste it somewhere safe'); }
      catch (e) { backup.value = data; backup.select(); toast('Copy the text in the box below'); }
    } }, 'Copy backup of boards'),
    backup,
    h('button', { class: 'btn block', onclick: () => {
      try {
        const d = JSON.parse(backup.value);
        if (!Array.isArray(d.boards)) throw new Error('bad');
        state.boards = d.boards.filter((b) => b && b.id && Array.isArray(b.pins)).map((b) => ({ keywords: [], ...b }));
        state.keywords = Array.isArray(d.keywords) ? d.keywords : [];
        changed(); toast('Restored ' + state.boards.length + ' boards'); sh.close();
      } catch (e) { toast('That doesn’t look like a backup'); }
    } }, 'Restore from pasted backup'),
    h('div', { class: 'small', style: { marginTop: '18px' } }, 'Pictures come from Wikimedia Commons, Openverse and the Cleveland Museum of Art open-access collection. Every pin links back to its source and artist.'));
  const sh = sheet('Settings', body);
}

/* =====================================================================
   Boot
   ===================================================================== */
function boot() {
  const root = app();
  const discover = buildDiscover();
  const search = buildSearch();
  const boards = buildBoards();
  const tabs = [
    { id: 'discover', label: 'Discover', icon: 'compass', node: discover.screen },
    { id: 'search', label: 'Search', icon: 'search', node: search.screen },
    { id: 'boards', label: 'Boards', icon: 'boards', node: boards.screen },
  ];
  const bar = h('nav', { class: 'tabbar' });
  const show = (id) => {
    tabs.forEach((t) => { t.node.classList.toggle('on', t.id === id); t.btn.classList.toggle('on', t.id === id); });
  };
  tabs.forEach((t) => {
    t.btn = h('button', { class: t.id === 'discover' ? 'on' : '', onclick: () => {
      if (t.id === 'discover' && t.node.classList.contains('on')) t.node.querySelector('.scroll').scrollTo({ top: 0, behavior: 'smooth' });
      show(t.id);
    } }, h('span', { html: ico(t.icon) }), t.label);
    bar.append(t.btn);
  });
  root.append(...tabs.map((t) => t.node), bar);
  discover.start();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot();
})();

/* ============================================================
   G.G. COOPER — PORTFOLIO SCRIPT
   ============================================================ */

let siteData = null;
const cardRegistry = [];   // project data, indexed by data-key on each card
const PREVIEW = new URLSearchParams(location.search).has('preview');

function sinkholeVisible() {
  const s = siteData && siteData.sinkhole;
  return !!(s && s.title && (String(s.published).toLowerCase() === 'yes' || PREVIEW));
}

// The three ways into the work
const CATS = [['narrative', 'Narrative'], ['commercial', 'Commercial'], ['documentary', 'Documentary']];

function validSections() {
  const base = ['home', 'commercial', 'narrative', 'documentary', 'about', 'spring', 'creeker']
    .concat(Object.keys((siteData && siteData.spotlights) || {}));   // #director, #editor
  return sinkholeVisible() ? base.concat('sinkhole') : base;
}

// ---- ADDRESSES ----
// Every page has a real address (ggcooper.com/sinkhole). build.py writes a small
// HTML file for each, with its own link preview; keep this list in step with PAGES there.
// Old #sinkhole-style links still work and are tidied into the new address.
const SLUGS = { creeker: 'creeker-day', spring: '2047' };
const pathFor = (section) => '/' + (section === 'home' ? '' : (SLUGS[section] || section));

function sectionFrom(url) {
  const known = validSections();
  const hash = url.hash.slice(1);
  if (known.includes(hash)) return hash;
  const slug = url.pathname.replace(/^\/+|\/+$/g, '').replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  return known.find((k) => pathFor(k) === '/' + slug) || (known.includes(slug) ? slug : null);
}

// "#director" (as written in the content files) → "/director"; anything else is left alone
function pageHref(href) {
  const key = String(href || '').replace(/^#/, '');
  return String(href).startsWith('#') && validSections().includes(key) ? pathFor(key) : href;
}

function navigate(section) {
  if (section === currentSection && !fading) return;
  history.pushState(null, '', pathFor(section) + location.search);
  route();
}

// ---- INIT ----

async function init() {
  try {
    const res = await fetch('data.json?v=' + Date.now());
    siteData = await res.json();
  } catch (err) {
    console.warn('Could not load data.json:', err);
    siteData = { commercial: [], narrative: [], documentary: [], about: {}, sinkhole: {} };
  }

  document.querySelector('.nav-link-feature').hidden = true;   // reached through the portal in the grid

  document.getElementById('modal-backdrop').addEventListener('click', closePlayer);
  document.getElementById('modal-close').addEventListener('click', closePlayer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePlayer(); });

  const main = document.getElementById('main');
  main.addEventListener('click', (e) => {
    const card = e.target.closest('[data-key]');
    if (card) openVideo(cardRegistry[+card.dataset.key], card);
  });
  main.addEventListener('keydown', (e) => {
    const card = e.target.closest('[data-key]');
    if (card && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openVideo(cardRegistry[+card.dataset.key], card);
    }
  });

  initCursorLabel();
  initCreek();
  initAbyss();
  initWithhold();
  initPortals();
  initHomeFeature();
  initExposure();
  initTicker();

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // Links between pages change the address without reloading
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    const url = new URL(a.href);
    const section = url.origin === location.origin && sectionFrom(url);
    if (!section) return;
    e.preventDefault();
    navigate(section);
  });
  // Back closes an open film first; otherwise it moves between pages
  window.addEventListener('popstate', () => { if (playerOpen) shutPlayer(); route(); });
  history.replaceState(null, '', location.href);
  route();
}

// ---- ROUTING ----

let currentSection = null;
let fading = false;

function route() {
  const section = sectionFrom(location) || 'home';
  const path = pathFor(section);
  if (location.pathname !== path || location.hash) history.replaceState(history.state, '', path + location.search);
  if (section === currentSection) return;

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const first = currentSection === null;

  // Into Sinkhole: the page sinks away and the ground opens
  if (!first && !calm && !fading && section === 'sinkhole' && currentSection !== 'sinkhole') {
    sinkInto(() => showSection(section));
    return;
  }
  // Out of Sinkhole: rise back up through the dark
  if (!first && !calm && !fading && currentSection === 'sinkhole' && section !== 'sinkhole') {
    fadeThrough(900, 1100, () => showSection(section), 'dark');
    return;
  }
  // Into Creeker Day: threads stream across while the page fades
  if (!first && !calm && !fading && section === 'creeker' && currentSection !== 'creeker'
      && currentSection !== 'spring') {
    weaveInto(() => showSection(section));
    return;
  }
  // Entering or leaving One Afternoon in Summer: a long, slow fade through light
  const crossing = !first && (section === 'spring') !== (currentSection === 'spring');
  if (crossing && !calm && !fading) {
    const entering = section === 'spring';
    fadeThrough(entering ? 2000 : 1100, entering ? 1500 : 1000, () => showSection(section));
    return;
  }
  if (!fading) showSection(section);
}

// Fade a full-screen veil up, swap the page underneath, then let the veil dissolve
function fadeThrough(inMs, outMs, swap, tone) {
  const veil = document.getElementById('veil');
  veil.classList.toggle('dark', tone === 'dark');
  fading = true;
  hideCursorLabel();
  veil.style.transitionDuration = `${inMs}ms`;
  veil.classList.add('on');
  setTimeout(() => {
    swap();
    veil.style.transitionDuration = `${outMs}ms`;
    requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.remove('on')));
    setTimeout(() => {
      fading = false;
      // If the address changed mid-fade, catch up
      route();
    }, outMs);
  }, inMs + 150);
}

// Sinking in: the page quietly dims and settles a little deeper, the dark
// closes over it, then Sinkhole slowly surfaces out of the black.
function sinkInto(swap) {
  const veil = document.getElementById('veil');
  fading = true;
  hideCursorLabel();
  document.body.classList.add('sinking');
  veil.classList.add('dark');
  veil.style.transitionDuration = '1600ms';
  veil.classList.add('on');
  setTimeout(() => {
    swap();
    document.body.classList.remove('sinking');
    veil.style.transitionDuration = '2400ms';
    requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.remove('on')));
    setTimeout(() => {
      fading = false;
      route();
    }, 2400);
  }, 1750);
}

// Weaving: many threads stream across the screen — the year's stories gathering —
// while the current page fades out, then Creeker Day fades in as they thin out.
function weaveInto(swap) {
  fading = true;
  hideCursorLabel();
  creekSurge(2200);
  document.body.classList.add('weaving');
  setTimeout(() => {
    swap();
    document.body.classList.remove('weaving');
    setTimeout(() => {
      fading = false;
      route();
    }, 1600);
  }, 1500);
}

function showSection(section) {
  currentSection = section;
  document.getElementById('spotlight-content').innerHTML = '';   // stops a film left playing there
  window.dispatchEvent(new Event('pagechange'));
  document.body.classList.toggle('home-mode', section === 'home');
  document.body.classList.toggle('sink-mode', section === 'sinkhole');
  document.body.classList.toggle('creeker-mode', section === 'creeker');
  document.body.classList.toggle('about-mode', section === 'about');
  const spotlight = !!(siteData && siteData.spotlights && siteData.spotlights[section]);
  document.body.classList.toggle('spotlight-mode', spotlight);

  const noTicker = section !== 'home';
  document.body.classList.toggle('spring-mode', section === 'spring');
  document.getElementById('ticker').classList.toggle('hidden', noTicker);
  document.getElementById('main').classList.toggle('no-ticker', noTicker);

  document.querySelectorAll('.section').forEach((s) => s.classList.remove('active', 'visible'));

  const activeEl = document.getElementById('sec-' + (spotlight ? 'spotlight' : section));
  if (activeEl) {
    activeEl.classList.add('active');
    renderSection(section);
    requestAnimationFrame(() => requestAnimationFrame(() => activeEl.classList.add('visible')));
  }

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.section === section);
  });

  hideCursorLabel();
  window.scrollTo(0, 0);

  document.title = section === 'home'   ? 'G.G. COOPER'
                 : section === 'spring' ? 'One Afternoon in Summer'
                 : section === 'creeker' ? 'Creeker Day — G.G. Cooper'
                 : spotlight ? `${siteData.spotlights[section].title} — G.G. Cooper`
                 : `${section.charAt(0).toUpperCase()}${section.slice(1)} — G.G. Cooper`;
}

function renderSection(section) {
  if (!siteData) return;
  ({
    home:        () => { renderHome(); renderHolidayNote(); },
    commercial:  () => renderCategory('commercial'),
    narrative:   () => renderCategory('narrative'),
    documentary: () => renderCategory('documentary'),
    sinkhole:  () => renderSinkhole(siteData.sinkhole || {}),
    spring:    () => renderSpring(siteData.spring || {}),
    creeker:   () => renderCreeker(siteData.creeker || {}),
    about:     () => renderAbout(siteData.about || {}),
  })[section]?.();
  if (siteData.spotlights && siteData.spotlights[section]) renderSpotlight(siteData.spotlights[section]);
}

// ---- VIDEO GRID ----

// "Documentary Trailer" + "MediaLiberated" + "2025" → "Documentary trailer for MediaLiberated, 2025"
function metaLine(v) {
  const cat = v.category ? v.category.charAt(0) + v.category.slice(1).toLowerCase() : '';
  let s = cat;
  if (v.client) s = s ? `${s} for ${v.client}` : v.client;
  if (v.year)   s = s ? `${s}, ${v.year}` : v.year;
  return s;
}

// Each category is cut differently: one film after another at changing widths.
// l/r = which side it sits on, the number = how many of 12 columns it fills.
// Past the end of a list, the pattern repeats.
const CUTS = {
  'narrative-grid':   ['l10', 'r8', 'l7'],
  'commercial-grid':  ['r10', 'l8'],
  'documentary-grid': ['l12', 'l7', 'r5', 'r9', 'l10'],
};

function renderVideoGrid(containerId, videos) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!videos.length) {
    container.innerHTML = '<p class="empty-state">Nothing here yet.</p>';
    return;
  }

  // Sinkhole sits quietly at the end of Narrative, the same size as everything else
  const cuts = CUTS[containerId];
  const cut = (i) => (cuts ? `cut-${cuts[i % cuts.length]}` : '');
  container.classList.toggle('cut', !!cuts);
  const portal = containerId === 'narrative-grid' ? sinkholePortal(`sk-tile ${cut(videos.length)}`) : '';

  container.innerHTML = videos.map((v, i) => {
    const key = cardRegistry.push(v) - 1;
    const thumb = getThumb(v);
    const ytId = (thumb.includes('img.youtube.com') && v.youtube_id) ? esc(v.youtube_id) : '';
    const meta = metaLine(v);

    const thumbHtml = thumb
      ? `<img class="video-thumb" src="${escHtml(thumb)}" alt="${escHtml(v.title)}" loading="lazy"
             onerror="this.src='${esc(getFallbackThumb(v))}';"
             ${ytId ? `onload="upgradeYoutubeThumb(this,'${ytId}')"` : ''}>`
      : '';

    return `
      <div class="video-item ${cut(i)}">
        <div class="video-card" data-key="${key}" role="button" tabindex="0"
             aria-label="Play ${escHtml(v.title)}">
          ${thumbHtml}
          <div class="video-play" aria-hidden="true"></div>
        </div>
        <div class="card-caption">
          <div class="cc-title">${escHtml(v.title)}</div>
          ${meta ? `<div class="cc-meta">${escHtml(meta)}</div>` : ''}
        </div>
      </div>`;
  }).join('') + portal;
}

// ---- CATEGORY PAGES ----

let pendingGlide = null;   // set by a homepage click: the word that will become this page's title

function renderCategory(key) {
  const sec = document.getElementById('sec-' + key);
  if (!sec) return;
  const label = (CATS.find(([k]) => k === key) || [key, key])[1];
  sec.querySelector('.cat-head').innerHTML = `
    <h1 class="section-title cat-title">${escHtml(label)}</h1>
    <nav class="cat-switch" aria-label="Categories">
      ${CATS.map(([k, l]) => `<a href="${pathFor(k)}"${k === key ? ' class="on" aria-current="page"' : ''}>${l}</a>`).join('')}
    </nav>`;
  renderVideoGrid(key + '-grid', siteData[key] || []);
  const email = (siteData.about || {}).email;
  let foot = sec.querySelector('.work-foot');
  if (!foot) { foot = document.createElement('p'); foot.className = 'work-foot'; sec.appendChild(foot); }
  foot.innerHTML = email ? `<a href="mailto:${escHtml(email)}">${escHtml(email)}</a>` : '';
  if (pendingGlide) glideInto(sec, pendingGlide);
  pendingGlide = null;
}

// Graham's rings swell past the viewer, from wherever they had turned to
function openRings() {
  const img = document.querySelector('.home-rings.loaded');
  if (!img) return null;
  const stage = img.offsetParent.getBoundingClientRect();
  const cx = stage.left + stage.width / 2, cy = stage.top + stage.height / 2;
  const turned = getComputedStyle(img).transform;                // centring + current rotation
  const ghost = img.cloneNode();
  ghost.className = 'rings-ghost';
  ghost.style.cssText = `left:${cx}px;top:${cy}px;width:${img.offsetWidth}px;height:${img.offsetHeight}px;`;
  document.body.appendChild(ghost);
  img.style.visibility = 'hidden';
  ghost.animate([
    { transform: `${turned} scale(1)`, opacity: 0.09 },
    { opacity: 0.08, offset: 0.4 },
    { transform: `${turned} scale(3.6)`, opacity: 0 },
  ], { duration: 950, easing: 'cubic-bezier(0.5, 0, 0.4, 1)', fill: 'forwards' })
    .finished.finally(() => { ghost.remove(); img.style.visibility = ''; });
  return { x: cx, y: cy };
}

// The clicked word travels from the homepage to the top-left and grows into the
// page title, while the films open up through the rings like an iris. About 0.95s in all.
function glideInto(sec, g) {
  const title = sec.querySelector('.cat-title');
  sec.classList.add('arriving');
  title.style.visibility = 'hidden';
  requestAnimationFrame(() => {
    const b = title.getBoundingClientRect();
    const scale = g.fontSize / parseFloat(getComputedStyle(title).fontSize);
    const ghost = title.cloneNode(true);
    ghost.className = 'section-title cat-title glide-ghost';
    ghost.style.cssText = `left:${b.left}px;top:${b.top}px;`;
    document.body.appendChild(ghost);
    g.word.remove();
    ghost.animate([
      { transform: `translate(${g.rect.left - b.left}px, ${g.rect.top - b.top}px) scale(${scale})` },
      { transform: 'none' },
    ], { duration: 700, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'forwards' });
    const grid = sec.querySelector('.video-grid');
    if (g.iris) {
      const r = grid.getBoundingClientRect();
      grid.style.setProperty('--iris-x', `${g.iris.x - r.left}px`);
      grid.style.setProperty('--iris-y', `${g.iris.y - r.top}px`);
      grid.classList.add('iris');
      setTimeout(() => grid.classList.remove('iris'), 850);
    }
    setTimeout(() => sec.classList.remove('arriving'), g.iris ? 60 : 330);
    setTimeout(() => { title.style.visibility = ''; ghost.remove(); }, 710);
  });
}

// ---- HOME ----
// Just the three words, one line, centred. A hairline draws under the one you
// point at. Click: the other two fade and the chosen word becomes the page title.

function renderHome() {
  const el = document.getElementById('home-words');
  if (!el) return;
  const cats = CATS.filter(([k]) => (siteData[k] || []).length);
  el.innerHTML = cats.map(([k, l]) => `<a href="${pathFor(k)}" data-cat="${k}">${l}</a>`).join('');
  const feat = document.getElementById('home-feature');
  if (feat) {
    feat.hidden = !sinkholeVisible();
    const word = feat.querySelector('.hf-word');
    if (word && !word.childElementCount) {
      // The film's own title logo, small; falls back to the word if there's no logo
      const sk = siteData.sinkhole || {};
      word.innerHTML = sk.title_image
        ? `<img class="hf-logo" src="${escHtml(sk.title_image)}" alt="">`
        : escHtml(sk.title || 'Sinkhole');
    }
  }

  const words = [...el.querySelectorAll('a')];
  words.forEach((a) => a.addEventListener('click', (e) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || fading) return;
    e.preventDefault();
    if (el.classList.contains('leaving')) return;
    el.classList.add('leaving');
    a.classList.add('chosen');
    const iris = openRings();
    // Lift the word out of the page so it survives the page change
    const rect = a.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(a).fontSize);
    const word = a.cloneNode(true);
    word.className = 'glide-word';
    word.style.cssText = `left:${rect.left}px;top:${rect.top}px;font-size:${fontSize}px;`;
    document.body.appendChild(word);
    setTimeout(() => {
      pendingGlide = { word, rect, fontSize, iris };
      navigate(a.dataset.cat);
    }, 160);
  }));

  // Land: the words fade up together, a beat apart
  el.classList.remove('open', 'leaving');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
}

// Faint rose rings opening out of the Sinkhole link: one every ~7s at rest,
// quicker while the cursor is near.
function initHomeFeature() {
  const link = document.getElementById('home-feature');
  const cv = link && link.querySelector('.hf-rings');
  if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = cv.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rings = [], clock = 4.5, last = 0, w = 0, h = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (currentSection !== 'home' || link.hidden || !cv.offsetParent) { last = now; return; }
    if (cv.offsetWidth !== w) {
      w = cv.offsetWidth; h = cv.offsetHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const near = link.matches(':hover, :focus-visible');
    clock -= dt;
    if (clock <= 0) { rings.push({ t: 0 }); clock = near ? 0.9 : 6 + Math.random() * 3; }
    if (near && clock > 1.2) clock = 0.3;
    ctx.clearRect(0, 0, w, h);
    // centre on the word
    const wr = link.querySelector('.hf-word').getBoundingClientRect(), cr = cv.getBoundingClientRect();
    const cx = wr.left + wr.width / 2 - cr.left, cy = wr.top + wr.height * 0.6 - cr.top;
    rings = rings.filter((r) => (r.t += dt / 3.2) < 1);
    for (const r of rings) {
      const e = 1 - Math.pow(1 - r.t, 2.2);                     // ease out: opens fast, slows
      const maxRx = Math.min(cx, w - cx) - 2, maxRy = Math.min(cy, h - cy) - 2;
      const rx = wr.width * 0.3 + e * (maxRx - wr.width * 0.3), ry = 3 + e * (maxRy - 3);
      const a = Math.sin(Math.PI * Math.min(1, r.t * 1.15)) * (near ? 0.38 : 0.24);
      ctx.strokeStyle = `rgba(224,168,178,${a.toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  requestAnimationFrame(frame);
}

// ---- ABOUT: LONG EXPOSURE ----
// Silky threads, like water photographed with a slow shutter. Each thread is a
// short tail that fades from nothing to nothing and is redrawn from scratch every
// frame, so the texture always stays the same density: it can never build up.
function initExposure() {
  const cv = document.getElementById('exposure');
  if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = cv.getContext('2d');
  const TAIL = 110;              // points kept per thread (one every 2 frames: ~3.5s of travel)
  const BANDS = 8;               // the tail is drawn in bands, faint at both ends
  let w = 0, h = 0, threads = [], frameNo = 0;
  const spawn = (x) => ({ x: x ?? Math.random() * w, y: Math.random() * h, tail: [] });
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(520, (w * h) / 3400));
    threads = Array.from({ length: n }, () => spawn());
  };
  resize();
  window.addEventListener('resize', resize);

  const frame = (now) => {
    requestAnimationFrame(frame);
    const b = document.body.classList;
    if (!b.contains('about-mode') || b.contains('modal-open')) return;
    const t = now * 0.001;
    frameNo++;
    for (const p of threads) {
      const a = Math.sin(p.y * 0.006 + t * 0.05) * 0.5 + Math.sin(p.x * 0.003 - t * 0.04 + p.y * 0.002) * 0.4;
      p.x += Math.cos(a) * 0.9 + 0.3;
      p.y += Math.sin(a) * 0.6;
      if (frameNo % 2 === 0) { p.tail.push(p.x, p.y); if (p.tail.length > TAIL * 2) p.tail.splice(0, 2); }
      if (p.x > w + 5 || p.y < -5 || p.y > h + 5) Object.assign(p, spawn(-5));
    }
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 0.8;
    for (let k = 0; k < BANDS; k++) {
      const mid = (k + 0.5) / BANDS;
      const alpha = Math.sin(Math.PI * mid) * 0.14;            // fades in from the tail, out at the head
      ctx.strokeStyle = `rgba(214,222,212,${alpha.toFixed(3)})`;
      ctx.beginPath();
      for (const p of threads) {
        const n = p.tail.length / 2;
        if (n < 2) continue;
        const from = Math.floor((k / BANDS) * (n - 1)), to = Math.ceil(((k + 1) / BANDS) * (n - 1));
        ctx.moveTo(p.tail[from * 2], p.tail[from * 2 + 1]);
        for (let i = from + 1; i <= to; i++) ctx.lineTo(p.tail[i * 2], p.tail[i * 2 + 1]);
      }
      ctx.stroke();
    }
  };
  requestAnimationFrame(frame);
}

// ---- SINKHOLE PORTAL ----
// A small hole in the work: dark, rings swelling out of it, the Sinkhole title
// floating over it, labelled simply "Feature film". Click to sink in.

function sinkholePortal(extraClass = '') {
  if (!sinkholeVisible()) return '';
  const s = siteData.sinkhole || {};
  const title = s.title_image
    ? `<div class="sk-title-wrap portal-title" style="--title-img:url('${esc(s.title_image)}')"><img class="sk-title-img" src="${escHtml(s.title_image)}" alt="${escHtml(s.title || 'Sinkhole')}"></div>`
    : `<div class="portal-title-text">${escHtml(s.title || 'Sinkhole')}</div>`;
  return `
    <a class="sk-portal ${extraClass}" href="${pathFor('sinkhole')}" aria-label="${escHtml(s.title || 'Sinkhole')}, feature film">
      <canvas class="portal-rings" aria-hidden="true"></canvas>
      <div class="portal-inner">
        ${title}
        <span class="portal-status">Feature film</span>
      </div>
    </a>`;
}

function initPortals() {
  const state = new WeakMap();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // offsetWidth/Height ignore CSS transforms
  const box = (cv) => ({ width: cv.offsetWidth, height: cv.offsetHeight });
  function setup(cv) {
    const r = box(cv);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const maxR = Math.hypot(r.width, r.height) * 0.62;
    const grow = (x) => 0.04 + x * 0.0045;
    const rings = [];
    for (let i = 0; i < 14; i++) {
      const g = { r: 2, seed: Math.random() * 100, rose: Math.random() < 0.33 };
      for (let k = 0; k < i * 70; k++) g.r += grow(g.r);
      if (g.r < maxR) rings.push(g);
    }
    const st = { ctx, w: r.width, h: r.height, maxR, grow, rings, clock: 0, pull: 0 };
    state.set(cv, st);
    return st;
  }

  function draw(cv, t) {
    let st = state.get(cv);
    const r = box(cv);
    if (!st || Math.abs(st.w - r.width) > 1 || Math.abs(st.h - r.height) > 1) st = setup(cv);
    const { ctx, w, h, maxR, grow } = st;
    const hovering = cv.parentElement.matches(':hover');
    st.pull += ((hovering ? 1 : 0) - st.pull) * 0.04;
    const speed = 1 + st.pull * 2.2;
    ctx.clearRect(0, 0, w, h);
    if (!still) {
      st.clock += speed;
      if (st.clock > 70) { st.clock = 0; st.rings.push({ r: 2, seed: Math.random() * 100, rose: Math.random() < 0.33 }); }
      for (const g of st.rings) g.r += grow(g.r) * speed;
      st.rings = st.rings.filter((g) => g.r < maxR);
    }
    const cx = w * 0.5, cy = h * 0.5;
    for (const g of st.rings) {
      const depth = g.r / maxR;
      const alpha = Math.min(1, depth * 9) * Math.min(1, (1 - depth) * 2.5) * (0.17 + st.pull * 0.08);
      if (alpha < 0.004) continue;
      ctx.strokeStyle = `rgba(${g.rose ? '224,168,178' : '233,225,211'},${alpha.toFixed(4)})`;
      ctx.lineWidth = 0.7 + depth * 0.8;
      ctx.beginPath();
      for (let k = 0; k <= 96; k++) {
        const th = (k / 96) * Math.PI * 2;
        const wob = 1 + 0.05 * Math.sin(3 * th + g.seed + t * 0.25) + 0.022 * Math.sin(7 * th - g.seed - t * 0.4);
        const x = cx + Math.cos(th) * g.r * wob * 1.6;
        const y = cy + Math.sin(th) * g.r * wob * 0.7;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }

  function frame(now) {
    document.querySelectorAll('.portal-rings').forEach((cv) => {
      if (cv.offsetParent) draw(cv, now * 0.001);
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ---- THUMBNAIL HELPERS ----

function getThumb(v) {
  // A custom thumbnail always wins over the auto-generated YouTube one
  if (v.thumbnail && !v.thumbnail.includes('img.youtube.com') && !v.thumbnail.includes('vumbnail.com')) {
    return v.thumbnail;
  }
  if (v.youtube_id) return `https://img.youtube.com/vi/${v.youtube_id}/hqdefault.jpg`;
  if (v.thumbnail)  return v.thumbnail;
  if (v.vimeo_id)   return `https://vumbnail.com/${v.vimeo_id}.jpg`;
  return '';
}

function getFallbackThumb(v) {
  if (v.youtube_id) return `https://img.youtube.com/vi/${v.youtube_id}/0.jpg`;
  return '';
}

// Upgrade hqdefault (480x360) to maxresdefault (1280x720) when one exists.
// YouTube sometimes returns a 120x90 placeholder instead of a 404, so check width.
function upgradeYoutubeThumb(imgEl, youtubeId) {
  if (!youtubeId || imgEl.dataset.upgraded) return;
  imgEl.dataset.upgraded = '1';
  const hiRes = new Image();
  hiRes.onload = () => { if (hiRes.naturalWidth > 120) imgEl.src = hiRes.src; };
  hiRes.src = `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`;
}

// ---- CURSOR LABEL ----
// The project title as plain type, trailing the cursor with a slight drift.

const label = { el: null, x: 0, y: 0, tx: 0, ty: 0, on: false, raf: 0 };

function initCursorLabel() {
  if (!matchMedia('(hover: hover)').matches) return;
  label.el = document.getElementById('cursor-label');
  const main = document.getElementById('main');

  // mousemove, not mouseover: a film that arrives under a resting cursor stays unlabelled
  main.addEventListener('mousemove', (e) => {
    const card = e.target.closest('.video-card[data-key]');
    if (!card || currentSection === 'spring') return;      // the 2047 trailers speak for themselves
    if (label.on && label.card === card) return;
    label.card = card;
    label.tx = e.clientX; label.ty = e.clientY;
    const v = cardRegistry[+card.dataset.key];
    const clt = document.getElementById('cl-title');
    clt.textContent = v.title || '';
    document.getElementById('cl-meta').textContent  = metaLine(v);
    document.getElementById('cl-desc').textContent  = v.description || '';
    if (!label.on) { label.x = label.tx; label.y = label.ty; }
    label.on = true;
    label.el.classList.add('visible');
    if (!label.raf) label.raf = requestAnimationFrame(stepLabel);
  });

  main.addEventListener('mouseout', (e) => {
    const from = e.target.closest('.video-card[data-key]');
    const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.video-card[data-key]');
    if (from && !to) hideCursorLabel();
  });

  window.addEventListener('mousemove', (e) => { label.tx = e.clientX; label.ty = e.clientY; });
}

function stepLabel() {
  if (!label.el) return;
  label.x += (label.tx - label.x) * 0.16;
  label.y += (label.ty - label.y) * 0.16;

  const w = label.el.offsetWidth, h = label.el.offsetHeight;
  let px = label.x + 24, py = label.y + 20;
  if (px + w > innerWidth - 16)  px = label.x - w - 24;
  if (py + h > innerHeight - 16) py = label.y - h - 20;
  label.el.style.transform = `translate3d(${px}px, ${py}px, 0)`;

  label.raf = label.on ? requestAnimationFrame(stepLabel) : 0;
}

function hideCursorLabel() {
  label.on = false;
  if (label.el) label.el.classList.remove('visible');
}

// ---- SINKHOLE ----

function renderSinkhole(s) {
  const container = document.getElementById('sinkhole-content');
  if (!container) return;

  // Letters settle at uneven depths, as if into soft ground
  const depths = [0, 0.05, 0.12, 0.03, 0.18, 0.07, 0.24, 0.1];
  const title = String(s.title || 'Sinkhole').toUpperCase().split('').map((ch, i) =>
    `<span style="--d:${depths[i % depths.length]};--i:${i}">${escHtml(ch)}</span>`).join('');

  // End-credits style: centered, role on the left of the gutter, names on the right.
  // "[Heading]" lines start a group; several names are separated by commas.
  const credits = String(s.credits || '').split('\n').map((l) => l.trim()).filter(Boolean)
    .map((l) => {
      const head = l.match(/^\[(.+)\]$/);
      if (head) return `<h3 class="sk-credit-head">${escHtml(head[1])}</h3>`;
      const [role, ...rest] = l.split(/\s+[—–]\s+/);
      const names = rest.join(' — ').split(/,\s+/).map(escHtml).join('<br>');
      return `<div class="sk-credit"><span>${escHtml(role)}</span><span>${names}</span></div>`;
    }).join('');

  let trailer = '';
  if (s.trailer_youtube_id) {
    const v = { title: `${s.title}, trailer`, youtube_id: s.trailer_youtube_id };
    const key = cardRegistry.push(v) - 1;
    trailer = `
      <div class="sk-trailer">
        <div class="video-card" data-key="${key}" role="button" tabindex="0" aria-label="Play trailer">
          <img class="video-thumb" src="https://img.youtube.com/vi/${esc(s.trailer_youtube_id)}/hqdefault.jpg" alt=""
               onload="upgradeYoutubeThumb(this,'${esc(s.trailer_youtube_id)}')">
          <div class="video-play" aria-hidden="true"></div>
        </div>
      </div>`;
  }

  const heading = s.title_image
    ? `<h1 class="sk-title-wrap" style="--title-img:url('${esc(s.title_image)}')"><img class="sk-title-img" src="${escHtml(s.title_image)}" alt="${escHtml(s.title || 'Sinkhole')}"></h1>`
    : `<h1 class="sk-title" aria-label="${escHtml(s.title || 'Sinkhole')}">${title}</h1>`;

  container.innerHTML = `
    <div class="sk-stage">
      ${heading}
      ${s.status ? `<p class="sk-by">${s.imdb
        ? `<a href="${escHtml(s.imdb)}" target="_blank" rel="noopener">${escHtml(s.status)}</a>`
        : escHtml(s.status)}</p>` : ''}
      ${s.tagline ? `<p class="sk-tag" id="sk-tag">${escHtml(s.tagline)}</p>` : ''}
    </div>
    ${s.still ? `<div class="sk-still"><img src="${escHtml(s.still)}" alt=""></div>` : ''}
    ${s.logline ? `<p class="sk-logline" id="sk-logline">${escHtml(String(s.logline).replace(/\s*\n\s*/g, ' '))}</p>` : ''}
    ${credits ? `<div class="sk-credits">${credits}</div>` : ''}
    ${trailer}`;

  // The logline surfaces slowly once it scrolls into view
  const log = document.getElementById('sk-logline');
  if (log && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { log.classList.add('surfaced'); io.disconnect(); }
    }, { threshold: 0.6 });
    io.observe(log);
  } else if (log) log.classList.add('surfaced');
}

// ---- CREEKER DAY ----
// Every July 4th since 2017. The holiday that replaced the Fourth of July.

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function creekerDay() {
  const since = parseInt((siteData && siteData.creeker && siteData.creeker.since), 10) || 2017;
  const now = new Date();
  const today = now.getMonth() === 6 && now.getDate() === 4;
  let year = now.getFullYear();
  if (!today && (now.getMonth() > 6 || (now.getMonth() === 6 && now.getDate() > 4))) year++;
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((new Date(year, 6, 4) - midnight) / 86400000);
  return { today, year, days, edition: year - since + 1 };
}

function renderHolidayNote() {
  const el = document.getElementById('holiday-note');
  if (!el) return;
  const c = creekerDay();
  const link = `<a href="${pathFor('creeker')}">Creeker Day</a>`;
  const days = `${c.days.toLocaleString()} ${c.days === 1 ? 'day' : 'days'}`;
  // A full sentence on wide screens; two short lines in the corner on phones
  el.innerHTML = c.today
    ? `<span class="hn-wide">Today is ${link}.</span><span class="hn-short">${link}<br>is today</span>`
    : `<span class="hn-wide">The next ${link} is July 4, ${c.year}. ${days} to go.</span>`
      + `<span class="hn-short">${link}<br>${days} to go</span>`;
}

let creekerClock = 0;
function renderCreeker(cd) {
  const container = document.getElementById('creeker-content');
  if (!container) return;
  const c = creekerDay();
  const since = parseInt(cd.since, 10) || 2017;
  const name = cd.title || 'Creeker Day';

  // The intro is a short poem: verses split by blank lines. "Creeker Day" in the
  // last verse becomes the page title: Fraunces, cream, with a faded-red offset like a print.
  const titleHtml = `<h1 class="cr-title" id="cr-title">${escHtml(name)}</h1>`;
  const verses = String(cd.intro || '').split(/\n\s*\n/).map((v) => v.split('\n').map((l) => l.trim()).filter(Boolean)).filter((v) => v.length);
  let titled = false;
  const poem = verses.map((lines, vi) => {
    const html = lines.map((l) => {
      const at = l.indexOf(name);
      if (vi === verses.length - 1 && at !== -1 && !titled) {
        titled = true;
        const before = l.slice(0, at).trim();
        return `${before ? `<span class="cr-line">${escHtml(before)}</span>` : ''}${titleHtml}`;
      }
      return `<span class="cr-line">${escHtml(l)}</span>`;
    }).join('');
    return `<div class="cr-verse" style="--n:${vi}">${html}</div>`;
  }).join('');

  const anniversary = c.year - since;
  const which = anniversary > 0 ? `${ordinal(anniversary)} Anniversary` : 'first';
  container.innerHTML = `
    <div class="cr-poem" style="--verses:${verses.length}">
      ${poem}
      ${titled ? '' : `<div class="cr-verse" style="--n:${verses.length}">${titleHtml}</div>`}
      <p class="cr-count" id="cr-count"></p>
    </div>
    <div class="video-grid" id="creeker-grid"></div>`;

  // A live countdown, to the second
  const countEl = document.getElementById('cr-count');
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  const tick = () => {
    if (currentSection !== 'creeker') { clearInterval(creekerClock); return; }
    const now = new Date();
    const d = creekerDay();
    if (d.today) { countEl.textContent = `Today is the ${which} Creeker Day.`; return; }
    let ms = new Date(d.year, 6, 4) - now;
    const days = Math.floor(ms / 86400000); ms -= days * 86400000;
    const hrs = Math.floor(ms / 3600000);   ms -= hrs * 3600000;
    const min = Math.floor(ms / 60000);     ms -= min * 60000;
    const sec = Math.floor(ms / 1000);
    countEl.innerHTML = `The ${which} Creeker Day is in <span class="cr-num">${plural(days, 'day')}, ${plural(hrs, 'hour')}, ${plural(min, 'minute')} and ${plural(sec, 'second')}</span>.`;
  };
  clearInterval(creekerClock);
  tick();
  creekerClock = setInterval(tick, 1000);

  const videos = (cd.videos || []).slice().sort((a, b) => b.year - a.year).map((v) => ({
    title: `Creeker Day ${v.year}`,

    youtube_id: v.youtube_id,
    thumbnail: v.thumbnail,
    frames: v.frames,
  }));
  if (videos.length) { renderVideoGrid('creeker-grid', videos); initFlipbooks(document.getElementById('creeker-grid')); }
  else document.getElementById('creeker-grid').innerHTML = '<p class="empty-state">The films are on their way.</p>';

  // When the title lands, a small firework goes up behind it. Point at it for another.
  const title = document.getElementById('cr-title');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (title && !calm) {
    const landAt = (verses.length - 1) * 700 + 900;
    setTimeout(() => { if (currentSection === 'creeker') creekerFirework(title); }, landAt);
    let lastPop = 0;
    title.addEventListener('mouseenter', () => {
      if (Date.now() - lastPop < 1400) return;
      lastPop = Date.now();
      creekerFirework(title);
    });
  }
}

// A small, quiet firework: a few dozen sparks in cream and faded red that rise,
// open, drift down and go out. Drawn on a canvas sitting over the title.
function creekerFirework(el) {
  const cv = document.createElement('canvas');
  cv.className = 'cr-firework';
  el.appendChild(cv);
  const w = cv.offsetWidth, h = cv.offsetHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const cx = w * (0.25 + Math.random() * 0.5), cy = h * (0.22 + Math.random() * 0.12);
  const colors = ['240,234,219', '196,100,79', '240,214,170'];
  const sparks = Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * Math.PI * 2 + Math.random() * 0.2;
    const sp = 1.1 + Math.random() * 1.1;
    return { x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: colors[i % 3], trail: [] };
  });
  const t0 = performance.now();
  const step = (now) => {
    const t = (now - t0) / 1600;
    ctx.clearRect(0, 0, w, h);
    if (t >= 1) { cv.remove(); return; }
    const fade = 1 - t;
    for (const p of sparks) {
      p.trail.push([p.x, p.y]); if (p.trail.length > 6) p.trail.shift();
      p.vx *= 0.965; p.vy = p.vy * 0.965 + 0.035;     // air, then a little gravity
      p.x += p.vx; p.y += p.vy;
      ctx.strokeStyle = `rgba(${p.c},${(0.55 * fade).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      p.trail.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Hovering a year flips through frames from across that day's film, like
// flicking through everyone's footage. YouTube keeps three frames from each
// video (hq1–hq3, roughly a quarter, half and three quarters in); stills in
// content/Creeker/<year>/ replace those for that year.
function initFlipbooks(grid) {
  if (!grid || !matchMedia('(hover: hover)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  grid.querySelectorAll('.video-card[data-key]').forEach((card) => {
    const v = cardRegistry[+card.dataset.key];
    if (!v || (!v.youtube_id && !(v.frames && v.frames.length))) return;
    let frames = null, timer = 0, i = 0;
    // Graham's own stills (content/Creeker/<year>/) if there are any,
    // otherwise YouTube's three automatic frames
    const srcs = (v.frames && v.frames.length)
      ? v.frames
      : [1, 2, 3].map((n) => `https://i.ytimg.com/vi/${v.youtube_id}/hq${n}.jpg`);
    const pace = srcs.length > 4 ? 300 : 420;
    const build = () => {
      frames = srcs.map((src) => {
        const img = document.createElement('img');
        img.className = 'flip-frame';
        img.alt = '';
        img.src = src;
        img.onerror = () => img.remove();
        card.insertBefore(img, card.querySelector('.video-play'));
        return img;
      });
    };
    card.addEventListener('mouseenter', () => {
      if (!frames) build();
      i = 0;
      const step = () => {
        const live = frames.filter((f) => f.isConnected && f.complete && f.naturalWidth > 0);
        frames.forEach((f) => f.classList.remove('on'));
        // poster, then each frame in turn, round and round
        i = (i + 1) % (live.length + 1);
        if (i > 0) live[i - 1].classList.add('on');
      };
      timer = setInterval(step, pace);
      step();
    });
    card.addEventListener('mouseleave', () => {
      clearInterval(timer);
      if (frames) frames.forEach((f) => f.classList.remove('on'));
    });
  });
}

// Crane up: the page opens on 2047, "The film.", holds a beat, then glides up to
// the title in one smooth move, slow at both ends. Any scroll, click or key hands
// control straight back.
let craneRun = 0;
function craneUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const run = ++craneRun;
  const stopEvents = ['wheel', 'touchstart', 'mousedown', 'keydown'];
  let stopped = false;
  const stop = () => { stopped = true; stopEvents.forEach((e) => window.removeEventListener(e, stop)); };
  const alive = () => !stopped && run === craneRun && currentSection === 'spring';
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // After showSection has reset the scroll, drop down to 2047
  requestAnimationFrame(() => {
    const last = document.querySelector('.sp-row.final');
    if (!last || !alive()) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    const start = Math.min(max, last.getBoundingClientRect().top + scrollY - innerHeight * 0.45);
    window.scrollTo(0, start);
    stopEvents.forEach((e) => window.addEventListener(e, stop, { passive: true }));

    // Once the white starts to clear, hold a beat, then rise (overlapping the end of the fade)
    const begin = () => {
      if (!alive()) return stop();
      if (document.getElementById('veil').classList.contains('on')) return setTimeout(begin, 50);
      setTimeout(() => {
        if (!alive()) return stop();
        const from = scrollY, ms = Math.min(3000, 1600 + from * 0.4);   // long pages take a little longer, never more than 3s
        const t0 = performance.now();
        const step = (now) => {
          if (!alive()) return stop();
          const t = Math.min(1, (now - t0) / ms);
          window.scrollTo(0, from * (1 - ease(t)));
          if (t < 1) requestAnimationFrame(step); else stop();
        };
        requestAnimationFrame(step);
      }, 500);
    };
    begin();
  });
}

// ---- SPOTLIGHTS (#director, #editor) ----
// One film, given the whole page: the role, the title, and a large frame that
// plays right there when clicked.
function renderSpotlight(sp) {
  const el = document.getElementById('spotlight-content');
  if (!el) return;
  const v = { title: sp.title, youtube_id: sp.youtube_id, thumbnail: sp.thumbnail };
  const thumb = getThumb(v);
  const ytId = (thumb.includes('img.youtube.com') && sp.youtube_id) ? esc(sp.youtube_id) : '';
  const meta = metaLine({ category: sp.category, client: sp.client, year: sp.year });
  const more = (CATS.find(([k]) => k === sp.more) || [])[1];
  const desc = String(sp.description || '').trim();
  el.innerHTML = `
    <p class="spot-role">${escHtml(sp.role || '')}</p>
    <h1 class="spot-title">${escHtml(sp.title || '')}</h1>
    ${meta ? `<p class="spot-meta">${escHtml(meta)}</p>` : ''}
    <div class="spot-frame" role="button" tabindex="0" aria-label="Play ${escHtml(sp.title || '')}">
      ${thumb ? `<img class="spot-poster" src="${escHtml(thumb)}" alt="" ${ytId ? `onload="upgradeYoutubeThumb(this,'${ytId}')"` : ''}>` : ''}
      <div class="video-play" aria-hidden="true"></div>
    </div>
    ${desc ? `<p class="spot-desc">${escHtml(desc)}</p>` : ''}
    <nav class="spot-links">
      <a href="${pathFor('about')}">About</a>
      ${more ? `<a href="${pathFor(sp.more)}">More ${more.toLowerCase()} work</a>` : ''}
    </nav>`;
  const frame = el.querySelector('.spot-frame');
  const play = () => {
    if (!sp.youtube_id || frame.classList.contains('playing')) return;
    frame.classList.add('playing');
    frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(sp.youtube_id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1"
      allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${escHtml(sp.title || '')}"></iframe>`;
  };
  frame.addEventListener('click', play);
  frame.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); } });
}

// ---- ONE AFTERNOON IN SPRING ----
// Hidden page (FILMMAKER in the ticker). A ledger of one trailer per year until 2047.

function renderSpring(sp) {
  const container = document.getElementById('spring-content');
  if (!container) return;

  const release = parseInt(sp.release, 10) || 2047;
  const first = 2022;
  const thisYear = new Date().getFullYear();
  const byYear = {};
  (sp.trailers || []).forEach((t) => { byYear[t.year] = t; });

  // Afternoons left until the first day of summer in the release year
  const summer = new Date(release, 5, 21, 15, 0, 0);
  const days = Math.max(0, Math.ceil((summer - new Date()) / 86400000));

  const rows = [];
  for (let y = first; y <= release; y++) {
    const t = byYear[y];
    if (y === release) {
      rows.push(`<div class="sp-row final"><div class="sp-year">${y}</div><div class="sp-note">The film.</div></div>`);
      continue;
    }
    if (t) {
      const v = { title: sp.title || 'One Afternoon in Summer', category: 'Trailer', year: String(y),
                  youtube_id: t.youtube_id, video: t.video, thumbnail: t.thumbnail, vertical: t.vertical };
      const key = cardRegistry.push(v) - 1;
      const thumb = getThumb(v);
      const ytId = (thumb.includes('img.youtube.com') && v.youtube_id) ? esc(v.youtube_id) : '';
      rows.push(`
        <div class="sp-row${y === thisYear ? ' now' : ''}">
          <div class="sp-year">${y}</div>
          <div class="sp-trailer">
            <div class="video-card" data-key="${key}" role="button" tabindex="0" aria-label="Play the ${y} trailer">
              <img class="video-thumb" src="${escHtml(thumb)}" alt="" loading="lazy"
                   ${ytId ? `onload="upgradeYoutubeThumb(this,'${ytId}')"` : ''}>
              <div class="video-play" aria-hidden="true"></div>
            </div>
          </div>
        </div>`);
    } else {
      const state = y > thisYear ? 'future' : (y === thisYear ? 'now' : '');
      const note = y === thisYear ? 'In progress.' : '';
      rows.push(`<div class="sp-row ${state}"><div class="sp-year">${y}</div><div class="sp-note">${note}</div></div>`);
    }
  }

  const intro = String(sp.intro || '').split('\n').map((l) => l.trim()).filter(Boolean);

  container.innerHTML = `
    <p class="sp-kicker">${escHtml(sp.kicker || 'A documentary')}</p>
    <h1 class="sp-title">${escHtml(sp.title || 'One Afternoon in Summer')}</h1>
    <p class="sp-coming">Coming in ${release}.</p>
    <p class="sp-count">${days.toLocaleString()} afternoons from now.</p>
    ${intro.length ? `<p class="sp-intro">${intro.map(escHtml).join('<br>')}</p>` : ''}
    <div class="sp-ledger">${rows.join('')}</div>`;

  craneUp();

}

// ---- ABOUT ----

function renderAbout(about) {
  const container = document.getElementById('about-content');
  if (!container) return;

  const sk = siteData.sinkhole || {};
  const bio = String(about.bio || '').split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)
    .map((p) => {
      let html = escHtml(p);
      // Sinkhole in the bio links to its page
      if (sinkholeVisible() && sk.title) html = html.replace(escHtml(sk.title), `<a href="${pathFor('sinkhole')}">${escHtml(sk.title)}</a>`);
      return `<p>${html}</p>`;
    }).join('');

  const facets = String(about.facets || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, href] = l.split(/\s+[—–]\s+/);
    return { name, href: (href || '').trim() };
  });

  const social = [
    about.instagram ? `<a href="${escHtml(about.instagram)}" target="_blank" rel="noopener">Instagram</a>` : '',
    about.vimeo     ? `<a href="${escHtml(about.vimeo)}"     target="_blank" rel="noopener">Vimeo</a>`     : '',
    about.youtube   ? `<a href="${escHtml(about.youtube)}"   target="_blank" rel="noopener">YouTube</a>`   : '',
  ].filter(Boolean).join('');

  container.innerHTML = `
    <div class="about-main">
      ${about.quote ? `<h1 class="about-quote">${escHtml(about.quote)}</h1>` : ''}
      <div class="about-bio">${bio}</div>
      <div class="about-contact">
        ${about.email ? `<a href="mailto:${escHtml(about.email)}">${escHtml(about.email)}</a>` : ''}
        ${social ? `<div class="about-social">${social}</div>` : ''}
      </div>
    </div>
    ${facets.length ? `
    <nav class="facets" aria-label="Facets">
      ${facets.map((f) => `
        <a class="facet" href="${escHtml(pageHref(f.href) || '/')}"${/^https?:/.test(f.href) ? ' target="_blank" rel="noopener"' : ''}>
          <span class="facet-name" aria-label="${escHtml(f.name)}">${f.name.split('').map((ch, i) =>
            `<span style="--i:${i}" aria-hidden="true">${ch === ' ' ? '&nbsp;' : escHtml(ch)}</span>`).join('')}</span>
        </a>`).join('')}
    </nav>` : ''}`;

}

// ---- PLAYER ----
// The still lifts out of the page and grows into the player; the film starts
// underneath and the still dissolves once it's actually playing. Closing puts
// it back. The open film is a step in the browser's history, so Back closes it.

let playerOpen = false;
let playerCard = null;     // the frame the film came out of
let playerStill = '';
let playerRun = 0;         // guards timers and listeners left over from an earlier film
let flight = null;

const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Move a copy of the still from one rectangle to another
function flyStill(from, to, ms, done) {
  if (flight) flight.remove();
  const el = flight = document.createElement('img');
  el.className = 'player-flight';
  el.alt = '';
  el.src = playerStill;
  document.body.appendChild(el);
  const at = (r) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  el.animate([at(from), at(to)], { duration: ms, easing: 'cubic-bezier(0.6, 0, 0.2, 1)', fill: 'forwards' });
  setTimeout(() => { if (flight === el) { flight = null; done(); } el.remove(); }, ms);
}

function openVideo(v, card) {
  if (!v || playerOpen) return;
  let embedUrl = '';
  if (v.youtube_id) {
    embedUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  } else if (v.vimeo_id) {
    embedUrl = `https://player.vimeo.com/video/${encodeURIComponent(v.vimeo_id)}?autoplay=1&title=0&byline=0&portrait=0`;
  }
  if (!embedUrl && !v.video) return;

  const run = ++playerRun;
  const modal = document.getElementById('video-modal');
  const stage = document.getElementById('modal-video');
  const img = card && card.querySelector('.video-thumb');
  playerOpen = true;
  playerCard = card || null;
  playerStill = img && img.naturalWidth ? img.currentSrc : '';
  history.pushState({ player: true }, '', location.href);

  modal.classList.toggle('vertical', !!v.vertical);   // Shorts play tall
  modal.setAttribute('aria-label', v.title || 'Film');
  // A file hosted with the site plays in the browser's own player; otherwise YouTube/Vimeo
  stage.innerHTML = (v.video
    ? `<video src="${escHtml(v.video)}" controls autoplay playsinline preload="auto" title="${escHtml(v.title)}"></video>`
    : `<iframe src="${escHtml(embedUrl)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen
            title="${escHtml(v.title)}"></iframe>`)
    + (playerStill ? `<img class="player-still" src="${escHtml(playerStill)}" alt="">` : '');

  hideCursorLabel();
  modal.classList.add('open');
  document.body.classList.add('modal-open');
  document.body.style.overflow = 'hidden';
  document.getElementById('modal-close').focus({ preventScroll: true });

  // The still dissolves when the film is running. If the browser won't let it start by
  // itself (Safari often won't, with sound), the still steps aside for YouTube's play button.
  const still = stage.querySelector('.player-still');
  const reveal = () => { if (run === playerRun && still) still.classList.add('gone'); };
  const media = stage.firstElementChild;
  // Out of patience — unless it's buffering, in which case the film is on its way
  let state = null;
  const opened = Date.now();
  const giveUp = () => {
    if (run !== playerRun) return;
    if (state === 3 && Date.now() - opened < 12000) setTimeout(giveUp, 400);
    else reveal();
  };
  if (v.video) {
    media.addEventListener('playing', reveal, { once: true });
    media.addEventListener('error', reveal, { once: true });
  } else {
    const heard = (e) => {
      if (run !== playerRun) { window.removeEventListener('message', heard); return; }
      if (e.source !== media.contentWindow || typeof e.data !== 'string') return;
      try {
        const d = JSON.parse(e.data);
        if (d.event === 'onReady') {
          media.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), 'https://www.youtube-nocookie.com');
          setTimeout(giveUp, 1200);
        }
        if (d.event === 'onError') reveal();
        const now = d.event === 'onStateChange' ? d.info : d.info && d.info.playerState;
        if (typeof now === 'number') state = now;
        if (state === 1) { window.removeEventListener('message', heard); reveal(); }
      } catch (_) { /* not a player message */ }
    };
    window.addEventListener('message', heard);
    media.addEventListener('load', () => {
      if (v.youtube_id && media.contentWindow) {
        media.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1 }), 'https://www.youtube-nocookie.com');
      }
      setTimeout(giveUp, 2000);
    }, { once: true });
  }
  setTimeout(giveUp, 4000);

  if (card && playerStill && !calmMotion()) {
    modal.classList.add('flying');
    card.classList.add('lifted');
    flyStill(card.getBoundingClientRect(), stage.getBoundingClientRect(), 620, () => modal.classList.remove('flying'));
  }
}

// Close button, backdrop and Escape step back through history, so Back and Close agree
function closePlayer() {
  if (!playerOpen) return;
  if (history.state && history.state.player) history.back();
  else shutPlayer();
}

function shutPlayer() {
  playerOpen = false;
  playerRun++;
  const modal = document.getElementById('video-modal');
  const stage = document.getElementById('modal-video');
  const card = playerCard;
  const from = (flight || stage).getBoundingClientRect();
  if (flight) { flight.remove(); flight = null; }
  stage.innerHTML = '';                                // stops the film
  modal.classList.remove('open', 'flying');
  document.body.classList.remove('modal-open');
  document.body.style.overflow = '';
  playerCard = null;
  if (!card) return;

  const to = card.getBoundingClientRect();
  const onScreen = card.isConnected && to.width && to.bottom > 0 && to.top < innerHeight;
  if (onScreen && playerStill && !calmMotion()) {
    flyStill(from, to, 480, () => {});
    setTimeout(() => card.classList.remove('lifted'), 470);
  } else card.classList.remove('lifted');
  if (card.isConnected) card.focus({ preventScroll: true });
}

// ---- TICKER ----
// Repeat the words until each loop is wider than the screen, so there's never a gap
// before the loop restarts. Speed stays constant regardless of screen width.

function initTicker() {
  const sets = document.querySelectorAll('.ticker-set');
  const inner = document.querySelector('.ticker-inner');
  if (sets.length < 2 || !inner) return;
  // On July 4th the ticker belongs to the holiday
  const unit = creekerDay().today
    ? '<span>HAPPY CREEKER DAY</span><span class="dot"> &middot; </span>'.repeat(3)
    : sets[0].innerHTML;

  function fill() {
    sets[0].innerHTML = unit;
    let guard = 0;
    while (sets[0].scrollWidth < innerWidth + 200 && guard++ < 20) sets[0].innerHTML += unit;
    sets[1].innerHTML = sets[0].innerHTML;
    inner.style.animationDuration = `${sets[0].scrollWidth / 40}s`;   // ~40px per second
  }
  fill();
  window.addEventListener('resize', fill);
}

// ---- CREEK ----
// A dozen faint wisps. Each drifts in, travels with a tail that fades to nothing,
// then dissolves completely before a new one appears. Nothing builds up.
// Now and then one warm "story thread" carries a tiny "Happy Creeker Day" — follow it there.

let creekSurge = () => {};

function initCreek() {
  const canvas = document.getElementById('creek');
  const tag = document.getElementById('story-thread');
  if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) { if (tag) tag.hidden = true; return; }
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, wisps = [], extras = [], story = null;
  let rgb = '168,196,208';
  const GOLD = '226,204,158';
  const readColor = () => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--wisp-rgb').trim();
    if (v) rgb = v.replace(/\s+/g, '');
  };

  const N = 12, BUCKETS = 8;
  const spawn = (fresh, opts = {}) => {
    const life = opts.life || 700 + Math.random() * 600;
    return { x: opts.x ?? Math.random() * w * 0.75, y: opts.y ?? Math.random() * h, pts: [],
             age: fresh ? Math.random() * life * 0.6 : 0, life,
             len: opts.len || 220 + Math.random() * 180, speed: opts.speed || 0.55 + Math.random() * 0.35 };
  };

  // Surge: many threads stream across at once (used for the way into Creeker Day)
  let surge = 0, surgeTarget = 0;
  creekSurge = (ms) => {
    surgeTarget = 1;
    extras = Array.from({ length: 46 }, () => spawn(false, {
      x: -Math.random() * w * 0.5, y: Math.random() * h, life: 400 + Math.random() * 200,
      len: 160 + Math.random() * 160, speed: 2.2 + Math.random() * 1.6 }));
    setTimeout(() => { surgeTarget = 0; }, ms);
  };

  // The story thread: appears every minute or so, carrying a "Happy Creeker Day" tag
  let nextStory = 12 + Math.random() * 10;   // seconds after load
  const spawnStory = () => {
    story = spawn(false, { x: Math.random() * w * 0.3, y: h * (0.25 + Math.random() * 0.5),
                           life: 1500, len: 420, speed: 0.6 });
    story.hover = false;
  };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wisps = Array.from({ length: N }, () => spawn(true));
    for (let i = 0; i < 300; i++) step(i / 60, false);    // start mid-flow
  }

  function advance(s, t, speedMul) {
    const a = Math.sin(s.y * 0.003 + s.x * 0.0016 + t * 0.012) * 0.5
            + Math.sin(s.x * 0.0022 - s.y * 0.001 - t * 0.01) * 0.3;
    s.x += (Math.cos(a) * s.speed + 0.25) * speedMul;
    s.y += Math.sin(a) * s.speed * 0.6 * speedMul;
    s.pts.push(s.x, s.y);
    if (s.pts.length > s.len * 2) s.pts.splice(0, 2);
    s.age += speedMul;
  }

  function paint(s, color, peak) {
    const env = Math.sin(Math.PI * Math.min(1, s.age / s.life)) ** 1.5;   // fade in, hold, fade out
    const n = s.pts.length / 2;
    if (n < 3) return env;
    for (let b = 0; b < BUCKETS; b++) {
      const i0 = Math.floor(b * (n - 1) / BUCKETS), i1 = Math.floor((b + 1) * (n - 1) / BUCKETS);
      const alpha = peak * env * ((b + 1) / BUCKETS) ** 1.6;            // tail fades into nothing
      if (alpha < 0.003) continue;
      ctx.strokeStyle = `rgba(${color},${alpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.moveTo(s.pts[i0 * 2], s.pts[i0 * 2 + 1]);
      for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(s.pts[i * 2], s.pts[i * 2 + 1]);
      ctx.stroke();
    }
    return env;
  }

  function step(t, draw = true) {
    surge += (surgeTarget - surge) * 0.03;
    if (draw) ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    const page = document.body.classList;
    const wispy = !page.contains('about-mode');            // About has its own texture: only the story thread there
    for (let k = 0; k < wisps.length; k++) {
      const s = wisps[k];
      advance(s, t, 1 + surge * 1.5);
      if (draw && wispy) paint(s, rgb, 0.13 + surge * 0.12);
      if (s.age >= s.life || s.x > w + 40) wisps[k] = spawn(false);
    }

    // Surge threads: many stories converging
    if (extras.length) {
      for (const s of extras) { advance(s, t, 1); if (draw) paint(s, rgb, 0.3 * surge + 0.02); }
      if (surge < 0.02 && surgeTarget === 0) extras = [];
    }

    // The story thread
    if (!draw) return;
    if (!page.contains('home-mode') && !page.contains('about-mode')) {   // it only visits these two pages
      story = null;
      if (tag) { tag.style.opacity = 0; tag.classList.remove('live'); }
      nextStory = Math.max(nextStory, t + 8);
      return;
    }
    if (!story && t > nextStory) spawnStory();
    if (story) {
      advance(story, t, story.hover ? 0.25 : 1);
      ctx.lineWidth = story.hover ? 1.5 : 1.2;
      const env = paint(story, GOLD, story.hover ? 0.75 : 0.48);
      ctx.lineWidth = 1;
      if (tag) {
        tag.style.transform = `translate3d(${story.x + 10}px, ${story.y - 22}px, 0)`;
        tag.style.opacity = (env * (story.hover ? 1 : 0.8)).toFixed(3);
        tag.classList.toggle('live', env > 0.25);
      }
      if (story.age >= story.life || story.x > w + 40) {
        story = null;
        if (tag) { tag.style.opacity = 0; tag.classList.remove('live'); }
        nextStory = t + 45 + Math.random() * 30;
      }
    }
  }

  if (tag) {
    tag.addEventListener('mouseenter', () => { if (story) story.hover = true; });
    tag.addEventListener('mouseleave', () => { if (story) story.hover = false; });
  }

  readColor();
  setInterval(readColor, 1000);
  window.addEventListener('resize', resize);
  resize();

  let t0 = null;
  function frame(now) {
    if (t0 === null) t0 = now;
    const b = document.body.classList;
    if (!b.contains('modal-open') && !b.contains('sink-mode') && !b.contains('spring-mode')) step((now - t0) * 0.001);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ---- THE WORLD WITHHOLDS ----
// The tagline sits at the bottom of the hole and only surfaces if you stay
// still for a while. Any movement and it sinks back out of sight.

function initWithhold() {
  let timer = 0;
  const hide = () => {
    const tag = document.getElementById('sk-tag');
    if (tag) tag.classList.remove('surfaced');
    clearTimeout(timer);
    if (document.body.classList.contains('sink-mode')) {
      timer = setTimeout(() => {
        const t = document.getElementById('sk-tag');
        if (t && window.scrollY < 40) t.classList.add('surfaced');
      }, 6500);
    }
  };
  ['pointermove', 'pointerdown', 'scroll', 'keydown', 'wheel', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, hide, { passive: true }));
  window.addEventListener('pagechange', () => setTimeout(hide, 50));
  setTimeout(hide, 50);
}

// ---- ABYSS (Sinkhole page) ----
// Hand-drawn rings emerge from a dark point and swell toward you, like falling
// slowly down a well. Only runs on the Sinkhole page.

function initAbyss() {
  const canvas = document.getElementById('abyss');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, dpr = 1, maxR = 0, rings = [];
  const N = 16;
  const grow = (r) => 0.06 + r * 0.0032;                  // perspective: faster as they near you
  const fresh = () => ({ r: 2, seed: Math.random() * 100, rose: Math.random() < 0.33 });

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maxR = Math.hypot(w, h) * 0.7;
    rings = [];
    // Spread rings along the tunnel by running time forward
    for (let i = 0; i < N; i++) {
      const g = fresh();
      for (let k = 0; k < i * 95; k++) g.r += grow(g.r);
      if (g.r < maxR) rings.push(g);
    }
  }

  let spawnClock = 0;
  function step(t) {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.66;
    if (!still) {
      if (++spawnClock > 95) { spawnClock = 0; rings.push(fresh()); }
      for (const g of rings) g.r += grow(g.r);
      rings = rings.filter((g) => g.r < maxR);
    }
    for (const g of rings) {
      const depth = g.r / maxR;                          // 0 deep in the hole, 1 at your eye
      const alpha = Math.min(1, depth * 9) * Math.min(1, (1 - depth) * 2.5) * 0.15;
      if (alpha < 0.004) continue;
      for (let pass = 0; pass < 2; pass++) {             // two offset strokes: a hand-drawn feel
        ctx.strokeStyle = `rgba(${g.rose ? '224,168,178' : '233,225,211'},${(alpha * (pass ? 0.5 : 1)).toFixed(4)})`;
        ctx.lineWidth = (pass ? 0.6 : 1) * (0.7 + depth * 0.9);
        ctx.beginPath();
        for (let k = 0; k <= 120; k++) {
          const th = (k / 120) * Math.PI * 2;
          const wob = 1 + 0.045 * Math.sin(3 * th + g.seed + t * 0.25)
                        + 0.02 * Math.sin(7 * th - g.seed - t * 0.4) + pass * 0.008;
          const x = cx + Math.cos(th) * g.r * wob * 1.15;
          const y = cy + Math.sin(th) * g.r * wob * 0.82;
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  window.addEventListener('resize', resize);
  resize();

  function frame(now) {
    const b = document.body.classList;
    if (b.contains('sink-mode') && !b.contains('modal-open')) step(now * 0.001);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ---- HELPERS ----

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, '');
}

function escHtml(str) {
  if (str == null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

init();

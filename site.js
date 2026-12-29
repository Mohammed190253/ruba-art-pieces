/* Shared behaviour for index.html and gallery.html */
const SUPABASE_URL = 'https://buxxsxnvoahxsgsuimvo.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_nVpxpdYZKdDKgyuWZA62mg_QMKx_qlO';
const db = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const WHATSAPP = '962790692555';
const HIDDEN_CATEGORIES = ['studio-moments', 'studio_moments', 'hero_showcase', 'hero-showcase', 'about_studio'];

/* ---------- custom icon set ---------- */
const ICONS = {
  bloom: '<path d="M12 21c-5 0-8.5-3.400-8.500-8.500 3.200 0 5.500 1 6.800 2.800C8 12 8.500 6.500 12 3c3.500 3.500 4 9 1.700 12.300 1.300-1.800 3.600-2.800 6.800-2.800C20.500 17.600 17 21 12 21Z"/>',
  chat: '<path d="M4 20l1.400-4.200A8 8 0 1 1 8.500 18.800L4 20Z"/><path d="M9 11.500h.01M12.500 11.500h.01M16 11.500h.01"/>',
  arrow: '<path d="M4 12h15M13.500 6.500 19 12l-5.500 5.500"/>',
  left: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
  right: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h11M4 17h16"/>',
  down: '<path d="M5.500 9.500 12 16l6.500-6.500"/>',
  lamp: '<path d="M8 3h8l3 8H5l3-8ZM12 11v9M8 21h8"/>',
  up: '<path d="M12 19V5M6.500 10.500 12 5l5.500 5.500"/>',
  pin: '<path d="M12 21s-6.500-5.800-6.500-11a6.500 6.500 0 0 1 13 0c0 5.200-6.500 11-6.500 11Z"/><circle cx="12" cy="10" r="2.200"/>',
  parcel: '<path d="M4 8l8-4 8 4v9l-8 4-8-4V8Z"/><path d="M4 8l8 4 8-4M12 12v9"/>'
};
const icon = (name, extra = '') => `<svg class="icon ${extra}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon, el.className); });

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const waLink = text => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
const within = (promise, ms = 6000) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
async function query(build) {
  if (!db) throw new Error('offline');
  const { data, error } = await within(build(db));
  if (error) throw error;
  return data;
}
function imageUrl(path) {
  const p = typeof path === 'string' ? path.trim() : '';
  if (!p) return '';
  if (/^(https?:|data:image|blob:|images\/|assets\/)/.test(p)) return p;
  return `${SUPABASE_URL}/storage/v1/object/public/${p.replace(/^\/+/, '').replace(/^(?!artworks\/)/, 'artworks/')}`;
}
const priceText = p => !p ? 'Price on request' : /^[\d.,\s]+$/.test(p) ? `${String(p).trim()} JOD` : String(p);
const titleCase = s => String(s || '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
const parseJson = v => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return null; } };

/* The three product types; artworks.category holds these slugs */
const PRODUCT_TYPES = { resin: 'Resin', canvas: 'Canvas', 'side-lamps': 'Side Lamps' };
const slugOf = c => { const s = String(c || '').trim().toLowerCase().replace(/[\s_]+/g, '-'); return /^side-?lamps?$/.test(s) ? 'side-lamps' : s; };
const categoryName = c => PRODUCT_TYPES[slugOf(c)] || titleCase(c);

/* Paintings from the studio, shown when the database cannot be reached */
const STUDIO_PICKS = [
  { img: 'peony', name: 'Pink peonies', alt: 'Large pink peony blooms on a deep blue background' },
  { img: 'city-night', name: 'City at night', alt: 'Black city skyline with gold windows above a pale street with small figures' },
  { img: 'horse', name: 'Colour horse', alt: 'Horse head painted in bright blue, orange and pink' },
  { img: 'white-flower', name: 'White bloom', alt: 'Cream flower petals on a dark background' },
  { img: 'gold', name: 'Gold and ochre', alt: 'Ochre canvas with vertical streaks of gold leaf' },
  { img: 'shore', name: 'Shore at dusk', alt: 'Grey sea and golden sky beside a dark headland' }
];

/* ---------- navigation ---------- */
const menu = $('menu');
$('menu-open')?.addEventListener('click', () => menu.showModal());
menu?.addEventListener('click', e => { if (e.target === menu || e.target.closest('a, [data-close]')) menu.close(); });

/* The phone dock hides while the form or footer is on screen */
const dock = document.querySelector('.dock');
if (dock) {
  const seen = new Set();
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
    dock.classList.toggle('is-away', seen.size > 0);
  });
  document.querySelectorAll('.hero, .hero-intro, #contact, .footer').forEach(el => io.observe(el));
}

/* ---------- artworks ---------- */
let artworksRequest;
const getArtworks = () => artworksRequest ||= query(d => d.from('artworks').select('*').order('created_at', { ascending: false }))
  .then(rows => rows.filter(r => !HIDDEN_CATEGORIES.includes(r.category)));

function workCard(a, i) {
  const title = a.title || a.name || 'Untitled';
  const src = imageUrl(a.image_url) || 'assets/img/studio-s.webp';
  const li = document.createElement('li');
  li.className = 'work';
  li.innerHTML = `
    <button type="button" class="work-open" aria-haspopup="dialog">
      <span class="work-frame"><img src="${esc(src)}" alt="${esc(a.alt || title)}" ${i > 2 ? 'loading="lazy"' : ''} decoding="async"></span>
      <h3>${esc(title)}</h3>
      ${a.category ? `<span class="meta">${esc(categoryName(a.category))}</span>` : ''}
    </button>`;
  li.querySelector('img').addEventListener('error', e => { e.target.src = 'assets/img/studio-s.webp'; }, { once: true });
  const img = li.querySelector('img'), frame = li.querySelector('.work-frame');
  if (!img.complete) {
    frame.classList.add('loading');
    ['load', 'error'].forEach(t => img.addEventListener(t, () => frame.classList.remove('loading'), { once: true }));
  }
  li.style.setProperty('--delay', `${Math.min(i, 5) * 50}ms`);
  li.querySelector('button').addEventListener('click', () => openArtwork(a));
  return li;
}
function showWorks(grid, list) {
  grid.replaceChildren(...list.map(workCard));
  grid.setAttribute('aria-busy', 'false');
}
function showPicks(grid, message) {
  const note = document.createElement('li');
  note.className = 'notice';
  note.innerHTML = `<p>${esc(message)}</p><a class="btn" target="_blank" rel="noopener" href="${waLink('Hello Ruba, which paintings are available now?')}">${icon('chat')}Ask what is available</a>`;
  showWorks(grid, STUDIO_PICKS.map(p => ({ pick: true, name: p.name, alt: p.alt, image_url: `assets/img/${p.img}.webp` })));
  grid.prepend(note);
}

function openArtwork(a) {
  const dlg = $('artwork');
  const title = a.title || a.name || 'Untitled';
  let extra = parseJson(a.secondary_images);
  const images = [a.image_url, ...(Array.isArray(extra) ? extra : [])].filter(x => typeof x === 'string').map(imageUrl).filter(Boolean);
  const main = $('art-img');
  main.src = images[0] || 'assets/img/studio-s.webp';
  main.alt = a.alt || title;
  $('art-title').textContent = title;
  $('art-price').textContent = a.price ? priceText(a.price) : '';
  $('art-price').hidden = !a.price;
  const facts = [['Size', a.size], ['Category', a.category && categoryName(a.category)], ['Availability', a.status]].filter(f => f[1]);
  $('art-facts').innerHTML = facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  $('art-facts').hidden = !facts.length;
  $('art-desc').textContent = a.description || '';
  const priced = /\d/.test(a.price || '') ? ` (listed price: ${priceText(a.price)})` : '';
  $('art-ask').href = waLink(`Hello, I'm interested in the artwork "${title}"${priced}. Could you please provide more information about its availability?`);
  const thumbs = $('art-thumbs');
  thumbs.replaceChildren(...(images.length > 1 ? images : []).map((src, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Show photo ${i + 1}`);
    b.setAttribute('aria-pressed', i === 0);
    b.innerHTML = `<img src="${esc(src)}" alt="">`;
    b.onclick = () => { main.src = src; [...thumbs.children].forEach(c => c.setAttribute('aria-pressed', c === b)); };
    return b;
  }));
  dlg.showModal();
  dlg.scrollTop = 0;
}
document.querySelectorAll('dialog.viewer').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));

/* ---------- back to top, and a gentle reveal as sections scroll into view ---------- */
const toTop = $('to-top');
if (toTop) {
  addEventListener('scroll', () => { toTop.hidden = scrollY < innerHeight * 1.5; }, { passive: true });
  toTop.addEventListener('click', () => scrollTo({ top: 0 }));
}
if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const reveal = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('seen'); reveal.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.section-head, .split > *, .steps li').forEach(el => {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('reveal'); reveal.observe(el); }
  });
}

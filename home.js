/* Home page only: hero and About from the admin panel, stories, featured works, inquiry form */
async function setting(key) {
  try {
    const row = await query(d => d.from('site_settings').select('value').eq('key', key).maybeSingle());
    if (row?.value) return parseJson(row.value);
  } catch { /* fall through to the artworks table, which admin.html also writes to */ }
  return null;
}
async function savedRow(category) {
  try { return await query(d => d.from('artworks').select('*').eq('category', category).order('created_at', { ascending: false }).limit(1).maybeSingle()); }
  catch { return null; }
}
const setText = (id, value) => { if (value) $(id).textContent = String(value).replace(/<[^>]*>/g, ''); };

/* Swap only once the photo has downloaded, so visitors never see it half drawn */
function frameHero(img, framing) {
  const within = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
  [['p', framing?.phone], ['w', framing?.computer]].forEach(([k, f]) => {
    img.style.setProperty(`--${k}x`, `${within(f?.x, 0, 100, 50)}%`);
    img.style.setProperty(`--${k}y`, `${within(f?.y, 0, 100, 40)}%`);
    img.style.setProperty(`--${k}z`, within(f?.z, 1, 3, 1));
  });
}
function showHeroImage(img, url, fallback, framing) {
  if (img.getAttribute('src') === url) return frameHero(img, framing);
  const next = new Image();
  next.onload = () => { img.removeAttribute('srcset'); frameHero(img, framing); img.alt = 'Featured photograph from Ruba Art Pieces'; img.src = url; };
  next.onerror = () => { try { localStorage.removeItem('hero-image'); } catch {} if (fallback) img.src = fallback; };
  next.src = url;
}
try {
  const remembered = localStorage.getItem('hero-image');
  if (remembered) showHeroImage($('hero-img'), remembered, null, parseJson(localStorage.getItem('hero-framing') || 'null'));
} catch { /* private browsing */ }

async function loadHero() {
  const s = await setting('hero_showcase');
  const row = await savedRow('hero_showcase');
  const fromRow = row && { imageUrl: row.image_url, headline: row.name, description: row.description, badgeTitle: row.price, badgeDesc: row.size, updated_at: row.created_at };
  const newer = (a, b) => new Date(a?.updated_at || 0) >= new Date(b?.updated_at || 0) ? a : b;
  const hero = s && fromRow ? newer(s, fromRow) : s || fromRow;
  if (!hero) return;
  setText('hero-title', hero.headline);
  setText('hero-tag', hero.tagline);
  setText('hero-badge-title', hero.badgeTitle);
  setText('hero-badge-desc', hero.badgeDesc);
  $('hero-tag').hidden = !hero.tagline;
  $('hero-badge').hidden = !(hero.badgeTitle || hero.badgeDesc);
  setText('hero-desc', hero.description);
  // Old bundled placeholder images are ignored; a photo uploaded in the admin panel is used.
  if (hero.imageUrl && !/hero_luxury_interior|collection_/.test(hero.imageUrl)) {
    const img = $('hero-img');
    const original = img.src;
    const url = imageUrl(hero.imageUrl);
    const framing = s && s.imageUrl === hero.imageUrl ? s.framing : null;
    showHeroImage(img, url, original, framing);
    try { localStorage.setItem('hero-image', url); localStorage.setItem('hero-framing', JSON.stringify(framing || null)); } catch { /* private browsing */ }
  }
}

async function loadAbout() {
  let about = await setting('about_studio');
  if (!about) {
    const row = await savedRow('about_studio');
    if (row) {
      let meta = parseJson(row.secondary_images);
      if (Array.isArray(meta)) meta = parseJson(meta[0]);
      about = { ...meta, image: row.image_url, subtitle: row.price, title: row.name, quote: row.size, description: row.description };
    }
  }
  if (!about) return;
  setText('about-title', about.title);
  setText('about-quote', about.quote);
  setText('about-desc', about.description);
  [0, 1].forEach(i => {
    setText(`pillar-title-${i + 1}`, about[`pillarTitle${i + 1}`] || about.pillars?.[i]?.title);
    setText(`pillar-desc-${i + 1}`, about[`pillarDesc${i + 1}`] || about.pillars?.[i]?.desc);
  });
  if (about.image && !/artist_studio_atwork/.test(about.image)) $('about-img').src = imageUrl(about.image);
}

/* Each type card shows the newest product photo of that type, when there is one */
async function loadTypeImages() {
  try {
    const list = await getArtworks();
    document.querySelectorAll('[data-type-img]').forEach(img => {
      const item = list.find(a => slugOf(a.category) === img.dataset.typeImg && a.image_url);
      if (!item) return;
      img.onload = () => { img.hidden = false; img.parentElement.querySelector('.type-empty')?.remove(); };
      img.alt = item.name || categoryName(item.category);
      img.src = imageUrl(item.image_url);
    });
  } catch { /* keep the studio photos */ }
}

/* Phones: the header turns solid once the hero photo has passed */
(function heroHeader() {
  const hero = document.querySelector('.hero');
  const update = () => document.documentElement.classList.toggle('past-hero', hero.getBoundingClientRect().bottom < 90);
  addEventListener('scroll', update, { passive: true });
  update();
})();

async function loadFeatured() {
  const grid = $('featured');
  try {
    const list = await getArtworks();
    if (list.length) showWorks(grid, list.slice(0, 6));
    else showPicks(grid, 'Nothing is listed for sale right now. Here are some recent paintings from the studio.');
  } catch {
    showPicks(grid, 'The shop list did not load. Here are some paintings from the studio, and you can ask about any of them.');
  }
}

/* ---------- stories ---------- */
const DEFAULT_STORIES = [
  { title: 'In the studio', media_url: 'images/VID-20250920-WA0016.mp4', poster: 'assets/img/video-poster.webp' },
  { title: 'Work table', media_url: 'assets/img/studio-desk.webp', poster: 'assets/img/studio-desk-s.webp' },
  { title: 'Canvases', media_url: 'assets/img/studio.webp', poster: 'assets/img/studio-s.webp' },
  { title: 'Six rounds', media_url: 'assets/img/discs.webp', poster: 'assets/img/discs-s.webp' }
];
const SHOW_STORIES = false; // Studio Moments is switched off for now; admin.html still manages them
let stories = DEFAULT_STORIES, current = 0, timer;
const isVideo = url => /\.(mp4|webm|mov)(\?|$)/i.test(url);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function renderStories() {
  $('stories-track').replaceChildren(...stories.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'story';
    const thumb = s.poster || (isVideo(s.media_url) ? 'assets/img/video-poster.webp' : imageUrl(s.media_url));
    b.innerHTML = `<img src="${esc(thumb)}" alt="" width="60" height="60" loading="lazy"><span>${esc(s.title)}</span>`;
    b.setAttribute('aria-label', `Open story: ${s.title}`);
    b.onclick = () => { $('story').showModal(); showStory(i); };
    return b;
  }));
}
async function loadStories() {
  renderStories();
  try {
    const now = new Date().toISOString();
    const rows = await query(d => d.from('studio_stories').select('*').or(`expires_at.is.null,expires_at.gt.${now}`).order('created_at', { ascending: false }));
    if (rows.length) { stories = rows; renderStories(); }
  } catch { /* keep the studio photos */ }
}
function showStory(i) {
  clearTimeout(timer);
  if (i >= stories.length) return $('story').close();
  current = Math.max(i, 0);
  const s = stories[current];
  const video = isVideo(s.media_url);
  const el = document.createElement(video ? 'video' : 'img');
  el.src = imageUrl(s.media_url);
  if (video) { el.playsInline = true; el.muted = true; el.controls = true; el.autoplay = !reduced; el.onended = () => showStory(current + 1); }
  else el.alt = s.title;
  $('story-media').replaceChildren(el);
  $('story-title').textContent = `${s.title} (${current + 1} of ${stories.length})`;
  const link = /^https:\/\//.test(s.link_url || '') ? s.link_url : waLink(`Hello Ruba, I saw your story "${s.title}".`);
  $('story-ask').href = link;
  $('story-prev').disabled = current === 0;
  if (!video && !reduced) timer = setTimeout(() => showStory(current + 1), 7000);
}
const storyDialog = $('story');
$('story-prev').onclick = () => showStory(current - 1);
$('story-next').onclick = () => showStory(current + 1);
$('story-close').onclick = () => storyDialog.close();
$('story-media').onclick = () => clearTimeout(timer); // tap to hold the picture
storyDialog.addEventListener('close', () => { clearTimeout(timer); $('story-media').replaceChildren(); });
storyDialog.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') showStory(current + 1);
  if (e.key === 'ArrowLeft') showStory(current - 1);
});

/* ---------- commission inquiry ---------- */
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = bmp.width * scale; c.height = bmp.height * scale;
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .82));
    return blob || file;
  } catch { return file; }
}
$('inquiry').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, button = form.querySelector('[type=submit]'), out = $('inquiry-status');
  const value = n => form.elements[n].value.trim();
  const lead = { name: value('name'), email: value('email'), country: value('country'), details: value('details') };
  const file = form.elements.photo.files[0];
  button.disabled = true;
  button.textContent = 'Saving your request…';
  out.hidden = true;
  let image = '', saved = false, photoFailed = false;
  if (file) {
    try {
      const body = await shrink(file);
      const path = `inquiries/${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
      const { error } = await within(db.storage.from('artworks').upload(path, body, { contentType: body.type || file.type }), 20000);
      if (error) throw error;
      image = db.storage.from('artworks').getPublicUrl(path).data.publicUrl;
    } catch { photoFailed = true; }
  }
  try {
    const { error } = await within(db.from('inquiries').insert([{ ...lead, image_url: image, status: 'New Lead', created_at: new Date().toISOString() }]));
    saved = !error;
  } catch { /* the WhatsApp message below still carries the request */ }

  const text = `Hello Ruba, I would like to commission a painting.\n\nName: ${lead.name}\nEmail: ${lead.email}${lead.country ? `\nCity or country: ${lead.country}` : ''}\n\n${lead.details}${image ? `\n\nReference photo: ${image}` : ''}`;
  out.innerHTML = `<h3 tabindex="-1">${saved ? 'Your request is saved' : 'One more step to send your request'}</h3>
    <p>${saved ? 'Send it on WhatsApp too, so you can talk it through with Ruba.' : 'It could not be saved on the website. Send it on WhatsApp so it reaches Ruba.'}${photoFailed ? ' Your photo did not upload, so please attach it in the chat.' : ''}</p>
    <a class="btn btn-primary" target="_blank" rel="noopener" href="${esc(waLink(text))}">${icon('chat')}Send on WhatsApp</a>`;
  out.hidden = false;
  out.querySelector('h3').focus();
  button.disabled = false;
  button.textContent = 'Send my request';
});

if (SHOW_STORIES) loadStories();
loadHero();
loadAbout();
loadFeatured();
loadTypeImages();

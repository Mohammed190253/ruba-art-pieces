/* Drag and zoom the hero photo in the admin panel. Phone and computer are framed separately.
   Nothing is stored until "Save Hero Settings" is pressed. */
window.heroFraming = (() => {
  const start = () => ({ x: 50, y: 40, z: 1 });
  const clamp = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
  const clean = f => ({ x: clamp(f?.x, 0, 100, 50), y: clamp(f?.y, 0, 100, 40), z: clamp(f?.z, 1, 3, 1) });
  let views = { phone: start(), computer: start() }, view = 'phone';
  const frame = document.getElementById('heroFrame'), img = document.getElementById('heroPreviewImg'),
    slider = document.getElementById('heroZoom'), title = document.getElementById('heroFrameTitle'),
    source = document.getElementById('heroPreviewTitle'), tabs = [...document.querySelectorAll('[data-view]')];

  function paint() {
    const f = views[view];
    img.style.objectPosition = img.style.transformOrigin = `${f.x}% ${f.y}%`;
    img.style.transform = `scale(${f.z})`;
    slider.value = f.z;
    document.getElementById('heroZoomValue').textContent = `${Math.round(f.z * 100)}%`;
    frame.dataset.shape = view;
    tabs.forEach(t => t.setAttribute('aria-pressed', t.dataset.view === view));
  }
  const zoom = z => { views[view].z = clamp(z, 1, 3, 1); paint(); };
  // move the photo with the finger: dx and dy are screen pixels
  function move(dx, dy) {
    const f = views[view], w = frame.clientWidth, h = frame.clientHeight;
    if (!img.naturalWidth || !w) return;
    const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const spareX = img.naturalWidth * cover * f.z - w, spareY = img.naturalHeight * cover * f.z - h;
    if (spareX > .5) f.x = clamp(f.x - dx / spareX * 100, 0, 100, 50);
    if (spareY > .5) f.y = clamp(f.y - dy / spareY * 100, 0, 100, 40);
    paint();
  }

  const fingers = new Map();
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  frame.addEventListener('pointerdown', e => { e.preventDefault(); frame.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  frame.addEventListener('pointermove', e => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    const before = fingers.size === 2 ? spread() : 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2 && before) zoom(views[view].z * spread() / before);
    else if (fingers.size === 1) move(e.clientX - last.x, e.clientY - last.y);
  });
  ['pointerup', 'pointercancel'].forEach(t => frame.addEventListener(t, e => fingers.delete(e.pointerId)));
  frame.addEventListener('wheel', e => { e.preventDefault(); zoom(views[view].z - Math.sign(e.deltaY) * .05); }, { passive: false });
  frame.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
    if (step) move(...step); else if (e.key === '+' || e.key === '=') zoom(views[view].z + .1); else if (e.key === '-') zoom(views[view].z - .1); else return;
    e.preventDefault();
  });
  slider.addEventListener('input', () => zoom(+slider.value));
  document.getElementById('heroZoomIn').addEventListener('click', () => zoom(views[view].z + .1));
  document.getElementById('heroZoomOut').addEventListener('click', () => zoom(views[view].z - .1));
  document.getElementById('heroReset').addEventListener('click', () => { views[view] = start(); paint(); });
  tabs.forEach(t => t.addEventListener('click', () => { view = t.dataset.view; paint(); }));
  new MutationObserver(() => { title.textContent = source.textContent; }).observe(source, { childList: true });

  const api = {
    get: () => ({ phone: clean(views.phone), computer: clean(views.computer) }),
    set: f => { views = { phone: clean(f?.phone), computer: clean(f?.computer) }; paint(); },
    reset: () => api.set(null)
  };
  // a different photo starts from the middle again
  document.getElementById('heroImgFile').addEventListener('change', api.reset);
  document.getElementById('heroImgUrl').addEventListener('change', api.reset);
  paint();
  return api;
})();

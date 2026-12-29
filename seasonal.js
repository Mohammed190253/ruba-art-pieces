/* Seasonal snow for the public pages. The switch lives in Supabase (site_settings: seasonal_theme)
   and is changed from the admin dashboard. If it cannot be read, no snow is shown. */
(() => {
  const URL_ = 'https://buxxsxnvoahxsgsuimvo.supabase.co/rest/v1/site_settings?key=eq.seasonal_theme&select=value';
  const KEY = 'sb_publishable_nVpxpdYZKdDKgyuWZA62mg_QMKx_qlO'; // public by design; row-level security protects the data
  const KEEP_CLEAR = 'main img:not(#hero-img), video, .type-media, .btn, .chip, .header .brand, .header nav, .menu-btn, html.past-hero .header, .dock, .to-top';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false, canvas, ctx, frame, flakes = [], clear = [], last = 0, scanned = 0, width = 0, height = 0;

  const flake = y => {
    const depth = Math.random();
    return { x: Math.random() * width, y, r: .9 + depth * 1.9, speed: 14 + depth * 30, sway: 6 + Math.random() * 14,
      phase: Math.random() * 6.3, alpha: .35 + depth * .45 };
  };
  function resize() {
    width = innerWidth; height = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * scale; canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(75, Math.round(width * height / 15000));
    flakes = Array.from({ length: count }, (_, i) => flakes[i] || flake(Math.random() * height));
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    const step = Math.min((now - last) / 1000, .05); last = now;
    ctx.clearRect(0, 0, width, height);
    if (document.querySelector('dialog[open]')) return;
    for (const f of flakes) {
      f.y += f.speed * step; f.phase += step * .8;
      if (f.y > height + 5) Object.assign(f, flake(-5));
      ctx.globalAlpha = f.alpha;
      ctx.beginPath(); ctx.arc(f.x + Math.sin(f.phase) * f.sway, f.y, f.r, 0, 6.3);
      ctx.fill(); ctx.stroke(); // white with a cool edge, so it shows on ivory as well as on photos
    }
    // keep the artwork and controls untouched
    if (now - scanned > 1000) { scanned = now; clear = [...document.querySelectorAll(KEEP_CLEAR)]; }
    for (const el of clear) {
      const box = el.getBoundingClientRect();
      if (box.bottom > 0 && box.top < height) ctx.clearRect(box.left, box.top, box.width, box.height);
    }
  }
  function start() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'snow'; canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40';
    ctx = canvas.getContext('2d');
    document.body.append(canvas);
    resize();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(120,140,165,.55)'; ctx.lineWidth = .8;
    addEventListener('resize', onResize);
    last = performance.now(); scanned = 0; frame = requestAnimationFrame(draw);
  }
  function onResize() { resize(); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(120,140,165,.55)'; ctx.lineWidth = .8; }
  function stop() {
    if (!canvas) return;
    cancelAnimationFrame(frame); removeEventListener('resize', onResize);
    canvas.remove(); canvas = null; flakes = [];
  }
  const apply = () => (enabled && !still.matches ? start() : stop());

  async function check() {
    try {
      const res = await fetch(URL_, { headers: { apikey: KEY }, cache: 'no-store', signal: AbortSignal.timeout?.(6000) });
      if (!res.ok) return;
      const rows = await res.json();
      enabled = rows[0]?.value?.snow === true;
      apply();
    } catch { /* offline or blocked: leave things as they are */ }
  }
  still.addEventListener?.('change', apply);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  setInterval(() => { if (!document.hidden) check(); }, 60000);
  check();
})();

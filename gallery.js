(async () => {
  const grid = $('grid'), bar = $('filters');
  let list;
  try { list = await getArtworks(); }
  catch { bar.hidden = true; return showPicks(grid, 'The shop list did not load. Here are some paintings from the studio, and you can ask about any of them.'); }

  // The three product types always show; older collections appear only while they hold products
  const others = [...new Set(list.map(a => slugOf(a.category)).filter(c => c && !PRODUCT_TYPES[c]))];
  const names = ['', ...Object.keys(PRODUCT_TYPES), ...others];
  const label = slug => slug ? categoryName(slug) : 'All Products';

  function show(slug) {
    const items = slug ? list.filter(a => slugOf(a.category) === slug) : list;
    showWorks(grid, items);
    if (!items.length) {
      const what = slug ? `in ${label(slug)}` : 'here';
      grid.innerHTML = `<li class="notice"><p>Nothing is listed ${esc(what)} yet.</p><a class="btn" target="_blank" rel="noopener" href="${esc(waLink(`Hello, could you tell me about your ${slug ? label(slug) : 'pieces'}?`))}">${icon('chat')}Ask on WhatsApp</a></li>`;
    }
    $('page-title').textContent = label(slug);
    document.title = `${label(slug)} | Ruba Art Pieces`;
    $('count').textContent = `${label(slug)}: ${items.length} shown`;
    [...bar.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.name === slug));
    history.replaceState(null, '', slug ? `?collection=${encodeURIComponent(slug)}` : location.pathname);
  }
  bar.replaceChildren(...names.map(slug => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.name = slug;
    b.textContent = label(slug);
    b.onclick = () => show(slug);
    return b;
  }));
  const asked = slugOf(new URLSearchParams(location.search).get('collection'));
  show(names.includes(asked) ? asked : '');
  bar.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
})();

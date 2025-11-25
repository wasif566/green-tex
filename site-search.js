(function(){
  // CONFIG: change these if your filenames/paths differ
  const JSON_PATHS = ["stiched35.json","unstitched35.json"];
  const PRODUCT_PAGE = "product.html"; // change if your product page filename/path different

  let ALL_PRODUCTS = [];

  // simple helpers
  const $ = (s) => document.querySelector(s);
  const safeLower = v => (v === null || v === undefined) ? '' : String(v).toLowerCase();

  // create suggestion box if missing
  function ensureSuggBox(input){
    let sb = document.getElementById('searchSuggestions');
    if(!sb){
      sb = document.createElement('div');
      sb.id = 'searchSuggestions';
      // ensure parent positioned for absolute placement (your CSS uses absolute)
      const parent = input.parentElement;
      if(parent) parent.style.position = parent.style.position || 'relative';
      parent.appendChild(sb);
    }
    return sb;
  }

  // load all JSONs (stitched + unstitched)
  async function loadAllProducts(){
    const products = [];
    for(const path of JSON_PATHS){
      try {
        const res = await fetch(path);
        if(!res.ok){ console.warn('Failed to fetch', path, res.status); continue; }
        const j = await res.json();
        if(Array.isArray(j.products)) products.push(...j.products);
      } catch(err){
        console.error('Error loading', path, err);
      }
    }
    ALL_PRODUCTS = products;
  }

  // escape for HTML insertion (very small sanitization)
  function escapeHtml(s){ return String(s || '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

  // highlight matched substring
  function highlight(text, q){
    if(!q) return escapeHtml(text);
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    return escapeHtml(text).replace(new RegExp('(' + esc + ')','ig'), '<mark>$1</mark>');
  }

  // render suggestions for query
  function renderSuggestions(query, suggBox, input){
    const q = String(query || '').trim().toLowerCase();
    if(!q){
      suggBox.style.display = 'none';
      return;
    }

    // filter safely: title, category, id, and optional tags/searchKeywords
    const matches = ALL_PRODUCTS.filter(p => {
      const title = safeLower(p.title);
      const cat = safeLower(p.category);
      const id = safeLower(String(p.id || ''));
      const tags = Array.isArray(p.tags) ? p.tags.map(t=>safeLower(t)).join(' ') : safeLower(String(p.searchKeywords || ''));
      return title.includes(q) || cat.includes(q) || id.includes(q) || tags.includes(q);
    }).slice(0, 10);

    if(matches.length === 0){
      suggBox.innerHTML = `<div class="sugg" role="option" aria-selected="false" style="padding:10px">No results</div>`;
      suggBox.style.display = 'block';
      return;
    }

    // build DOM
    suggBox.innerHTML = '';
    matches.forEach(p => {
      const id = p.id || '';
      const title = p.title || '';
      const cat = p.category || '';
      const img = p.img || '';

      const item = document.createElement('div');
      item.className = 'sugg';
      item.setAttribute('role','option');
      item.setAttribute('tabindex','0');
      item.dataset.pid = String(id);
      item.innerHTML = `
        ${img ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(title)}">` : ''}
        <div class="meta-w">
          <div class="label">${highlight(title, q)}</div>
          <div class="meta">${escapeHtml(cat)} · ${escapeHtml(String(id))}</div>
        </div>
      `;

      // avoid outside-click race
      item.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const dest = PRODUCT_PAGE + '?id=' + encodeURIComponent(String(id));
        window.location.href = dest;
      });

      item.addEventListener('keydown', (ev) => {
        if(ev.key === 'Enter' || ev.key === ' '){
          ev.preventDefault(); item.click();
        }
      });

      suggBox.appendChild(item);
    });

    suggBox.style.display = 'block';
  }

  // debounce helper
  function debounce(fn, wait=140){
    let t;
    return function(...args){
      clearTimeout(t);
      t = setTimeout(()=> fn.apply(this,args), wait);
    }
  }

  // attach logic to the input (waits for product data to be loaded first)
  async function attachSearch(){
    const input = document.getElementById('searchInput');
    if(!input) return; // header not injected yet

    const suggBox = ensureSuggBox(input);

    // load products once
    await loadAllProducts();

    // enable input handler
    const onInput = debounce(() => {
      renderSuggestions(input.value || '', suggBox, input);
    }, 120);

    input.addEventListener('input', onInput);

    // Enter: if suggestion exists open first; otherwise try to open best match
    input.addEventListener('keydown', (ev) => {
      if(ev.key === 'Enter'){
        ev.preventDefault();
        const first = suggBox.querySelector('.sugg');
        if(first) { first.click(); return; }

        // fallback: try to find first match from ALL_PRODUCTS and open
        const q = String(input.value || '').trim().toLowerCase();
        if(q){
          const fallback = ALL_PRODUCTS.find(p => {
            return safeLower(p.title).includes(q) || safeLower(p.category).includes(q) || String(p.id || '').toLowerCase().includes(q);
          });
          if(fallback && fallback.id) {
            window.location.href = PRODUCT_PAGE + '?id=' + encodeURIComponent(String(fallback.id));
          }
        }
      } else if(ev.key === 'ArrowDown'){
        const first = suggBox.querySelector('.sugg');
        if(first) first.focus();
      }
    });

    // hide suggestions when clicking outside (use mousedown to avoid race)
    document.addEventListener('mousedown', (e) => {
      if(!suggBox.contains(e.target) && e.target !== input) {
        suggBox.style.display = 'none';
      }
    });

    // optional: show suggestions when input focused (if it already has value)
    input.addEventListener('focus', () => {
      if(input.value && input.value.trim()) renderSuggestions(input.value, suggBox, input);
    });
  }

  // run attachSearch on DOM ready and when partialsLoaded event fires (partial loader)
  function whenReady(fn){
    if(document.readyState === 'complete' || document.readyState === 'interactive') fn();
    else document.addEventListener('DOMContentLoaded', fn);
    // some loaders dispatch this after injecting header/footer
    document.addEventListener('partialsLoaded', fn);
  }

  whenReady(() => {
    // call attach. If header not present yet, attachSearch will simply return and partialsLoaded will call again.
    attachSearch().catch(err => console.error('attachSearch error', err));
  });

})();

(function(){
  // ====== CONFIG: Replace with your number (international, no plus) ======
  const PHONE = '923148549885'; // <-- REPLACE with your WhatsApp number e.g. 92300XXXXXXX 
  const PREFILL = "Hello, I'm interested to place an order. Please assist."; // message
  // ======================================================================

  // build wa.me url safely
  function waUrl(phone, text){
    const t = encodeURIComponent(String(text || ''));
    return 'https://wa.me/' + encodeURIComponent(String(phone)) + '?text=' + t;
  }

  // attach behaviour when DOM ready (wait if partials loader injects header/footer)
  function attachWhatsapp() {
    const node = document.getElementById('whatsappContact');
    if(!node) return;
    const href = waUrl(PHONE, PREFILL);
    node.setAttribute('href', href);

    // open in new tab (we already set target=_blank in HTML)
    node.addEventListener('click', function(e){
      // no special prevention — link will open
      // Optional: track event or animate
    });

    // keyboard accessibility: enter/space should open link (anchor already supports)
    // add aria to label
    node.setAttribute('aria-label', 'Contact us on WhatsApp (opens in new tab)');
  }

  if(document.readyState === 'complete' || document.readyState === 'interactive'){
    attachWhatsapp();
  } else {
    document.addEventListener('DOMContentLoaded', attachWhatsapp);
  }

  // if you use partial loader which emits 'partialsLoaded', attach again after partials loaded
  document.addEventListener('partialsLoaded', attachWhatsapp);
})();
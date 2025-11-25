(function(){

  // small helper to run safely after DOM + paint
  function safeRun(fn){
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      requestAnimationFrame(fn);
    } else {
      document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(fn));
      window.addEventListener('load', () => requestAnimationFrame(fn));
    }
  }

  // ---- spacer/header logic (robust + debounced) ----
  safeRun(function(){
    const ticker = document.querySelector('.top-ticker');
    const header = document.querySelector('.site-header');
    const spacer = document.getElementById('headerSpacer');
    if (!header || !spacer) return;

    let rafId = null;
    function updateSpacer(){
      // measure using offsetHeight for stable layout measurements
      const tH = (ticker && ticker.offsetHeight) ? ticker.offsetHeight : 0;
      const hH = header.offsetHeight || 0;
      const total = tH + hH;
      // only update if different to avoid layout thrash
      const current = parseInt(spacer.style.height || '0', 10) || 0;
      if (current !== total) spacer.style.height = total + 'px';
      header.style.top = (tH) + 'px';
      header.classList.toggle('scrolled', window.scrollY > 6);
    }

    function scheduleUpdate(){
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateSpacer);
    }

    // initial measures: wait for load & pageshow to be safe with cached pages
    function initialMeasure(){
      scheduleUpdate();
      // run again a little later in case fonts/images cause reflow
      setTimeout(scheduleUpdate, 120);
      setTimeout(scheduleUpdate, 500);
    }
    if (document.readyState === 'complete') initialMeasure();
    else {
      window.addEventListener('load', initialMeasure, { once: true });
      // pageshow covers bfcache/Back-forward cache cases
      window.addEventListener('pageshow', initialMeasure);
    }

    // watch for resize and orientation changes
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('orientationchange', scheduleUpdate, { passive: true });

    // ResizeObserver for dynamic changes in header/ticker size
    if (window.ResizeObserver) {
      try {
        const ro = new ResizeObserver(scheduleUpdate);
        ro.observe(header);
        if (ticker) ro.observe(ticker);
      } catch (e) {
        // ignore if ResizeObserver throws
      }
    }
  });

  // ---- cart counter UI (reads localStorage.cartCount with fallback to clothify_cart_v1) ----
  safeRun(function(){
    const cartBtn = document.getElementById('cartBtn');
    const cartCountEl = document.getElementById('cartCount');
    const CART_KEY = 'clothify_cart_v1';

    function readCountFromCartArray(){
      try {
        const arr = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
        if (Array.isArray(arr)) return arr.reduce((s,i)=> s + (Number(i.qty) || 0), 0);
      } catch(e){/* ignore */}
      return 0;
    }

    function readCount(){
      try{
        const v = localStorage.getItem('cartCount');
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0) return Math.floor(n);
        return readCountFromCartArray();
      } catch(e){
        return readCountFromCartArray();
      }
    }

    function setCountUI(n, animate){
      if (!cartCountEl) return;
      const prev = Number(cartCountEl.textContent||0);
      cartCountEl.textContent = String(n);
      cartCountEl.setAttribute('aria-label', `${n} items in cart`);
      if (animate && n > prev) {
        cartCountEl.classList.remove('cart-pulse');
        void cartCountEl.offsetWidth;
        cartCountEl.classList.add('cart-pulse');
      }
    }

    // initialize
    setCountUI(readCount(), false);

    // click to open cart drawer (preserve existing behavior)
    cartBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.Clothify && typeof window.Clothify.openCartDrawer === 'function') {
        window.Clothify.openCartDrawer();
      } else {
        document.dispatchEvent(new CustomEvent('openCart'));
      }
    });

    // respond to storage changes (cartCount or cart array)
    window.addEventListener('storage', (ev) => {
      if (ev.key === 'cartCount' || ev.key === CART_KEY) {
        setCountUI(readCount(), true);
      }
    });

    // respond to app events
    document.addEventListener('cartUpdated', (e) => {
      const n = Number(e?.detail?.count);
      if (Number.isFinite(n)) setCountUI(Math.max(0, Math.floor(n)), true);
      else setCountUI(readCount(), true);
    });

    // expose setter used by other parts of the app
    window.Clothify = window.Clothify || {};
    window.Clothify.setCartCount = function(count, persist){
      const n = Math.max(0, Math.floor(Number(count) || 0));
      setCountUI(n, true);
      if (persist) {
        try { localStorage.setItem('cartCount', String(n)); } catch(e){}
        document.dispatchEvent(new CustomEvent('cartUpdated', { detail: { count: n } }));
      }
    };
  });

})();
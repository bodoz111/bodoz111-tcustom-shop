// The shop in the browser: the cart (kept in this browser) and the product page's choices. (The frame's menu and
// search, the lists' filters and the cards' colour dots are in src/site.js.)
(() => {
  const KEY = 'tcustom-basket';
  let memory = null; // used when the browser refuses to keep anything
  const blank = () => ({ items: [], country: '', code: '', firm: false, firma: '', cui: '', sure: '' });
  const read = () => {
    try { const kept = memory || JSON.parse(localStorage.getItem(KEY) || 'null') || {}; return { ...blank(), ...kept, items: Array.isArray(kept.items) ? kept.items : [] }; } catch { return memory || blank(); }
  };
  const write = (cart) => { memory = cart; try { localStorage.setItem(KEY, JSON.stringify(cart)); memory = null; } catch { /* stays in memory */ } count(); };
  const count = () => { const n = read().items.reduce((sum, i) => sum + (Number(i.q) || 0), 0); document.querySelectorAll('[data-cart-count]').forEach((el) => { el.textContent = n; el.hidden = !n; }); };
  // a link that carries a discount code (…/magazin?cod=…, as the importer sends it) puts the code in the cart and tidies the address
  const given = new URLSearchParams(location.search).get('cod');
  if (given) { write({ ...read(), code: given.trim().slice(0, 24) }); try { const to = new URL(location.href); to.searchParams.delete('cod'); history.replaceState(null, '', to); } catch { /* the address stays as it came */ } }
  const figure = (cents, lang, whole) => { const [units, part] = (cents / 100).toFixed(2).split('.'), u = units.replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : lang === 'fr' ? '\u202f' : '.'); return whole && !(cents % 100) ? u : `${u}${lang === 'en' ? '.' : ','}${part}`; };
  const money = (cents, lang, cur) => (cur === 'RON' ? `${figure(cents, lang, true)} lei` : lang === 'en' ? `€${figure(cents, lang, false)}` : `${figure(cents, lang, false)} €`);
  const stepped = (input, by) => { input.value = Math.min(20, Math.max(1, (parseInt(input.value, 10) || 1) + by)); };
  count();

  // The product page. Its choices are set up by initBuy, once when the page opens and again each time another colour
  // or design takes the page's place (swap, below).
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let noteTimer = 0;
  const initBuy = () => {
    const buy = document.querySelector('form[data-buy]');
    if (!buy) return;
    const lang = buy.dataset.lang, priceEl = buy.querySelector('[data-price]'), sizeEl = buy.querySelector('[data-size]'), qty = buy.querySelector('input[name=q]');
    const main = document.querySelector('[data-main]'), thumbs = () => [...document.querySelectorAll('.thumbs button')];
    const showPic = (button) => { if (!button) return; if (main) main.src = button.dataset.full; const small = document.querySelector('[data-bar-pic] img'); if (small) small.src = button.dataset.full; thumbs().forEach((b) => b.setAttribute('aria-pressed', String(b === button))); };
    const ticked = () => [...buy.querySelectorAll('input[name=o]:checked')];
    // a size is asked for beside the sizes themselves, where the buyer has to act
    const sizes = buy.querySelector('[data-sizes]'), need = sizes && sizes.querySelector('[data-need]');
    const askSize = (on) => { if (!sizes) return; sizes.classList.toggle('want', on); if (need) need.textContent = on ? need.dataset.pick : ''; };
    // A name and a race number of the buyer's own (src/merch/personal.js). What is written is read by the shop, which
    // answers with its outline in each place ticked, shown under the fields, or with what to change. The places
    // ticked add their prices, and a place that takes the text cannot take a logo too.
    const textBox = buy.querySelector('[data-text]'), tn = textBox && textBox.querySelector('[name=tn]'), td = textBox && textBox.querySelector('[name=td]');
    const textMsg = textBox && textBox.querySelector('[data-text-msg]'), textShow = textBox && textBox.querySelector('[data-show]');
    let textOk = null, textTurn = 0, textTimer = 0;
    const textAt = () => (textBox ? [...textBox.querySelectorAll('input[name=tat]:checked')] : []);
    const textWanted = () => Boolean(textBox && (tn.value.trim() || td.value.trim()));
    const textPlus = () => (textWanted() ? textAt().reduce((sum, o) => sum + Number(o.dataset.cents), 0) : 0);
    const fontOf = (name) => (textBox.querySelector(`input[name=${name}]:checked`) || {}).value || '';
    // a text on the chest stands where the product's logo was: a logo must then be ticked in another place
    const textNeedsLogo = () => textWanted() && textBox.dataset.own !== '1' && textAt().some((o) => o.dataset.type === 'front') && !ticked().length;
    // the price follows the size chosen and the prints ticked; "from" stays in front until a size is chosen
    const reprice = () => {
      if (!priceEl) return;
      const all = [...buy.querySelectorAll('input[name=v]')], chosen = all.find((v) => v.checked || v.type === 'hidden'), cents = all.map((v) => Number(v.dataset.cents));
      const base = chosen ? Number(chosen.dataset.cents) : Math.min(...cents), plus = ticked().reduce((sum, o) => sum + Number(o.dataset.cents), 0) + textPlus();
      priceEl.textContent = `${!chosen && new Set(cents).size > 1 ? `${buy.dataset.from} ` : ''}${money(base + plus, lang, buy.dataset.cur)}`;
      // the bar that follows the page on phones says the same price
      buy.querySelectorAll('[data-price-too]').forEach((el) => { el.textContent = priceEl.textContent; });
      // and the tenth of it that goes to a cause
      buy.querySelectorAll('[data-tenth]').forEach((el) => { el.textContent = money(Math.round((base + plus) / 10), lang, buy.dataset.cur); });
    };
    buy.addEventListener('change', (event) => {
      const el = event.target;
      if (el.name === 'v' && sizeEl) sizeEl.textContent = el.dataset.s || '';
      if (el.name === 'v') askSize(false);
      if (el.name === 'o') {
        // the pictures of a print show while it is ticked; ticking it shows the first of them
        const mine = thumbs().filter((b) => b.dataset.add === el.value);
        mine.forEach((b) => { b.hidden = !el.checked; });
        if (el.checked) showPic(mine[0]); else if (mine.some((b) => b.getAttribute('aria-pressed') === 'true')) showPic(thumbs()[0]);
      }
      if (el.name === 'v' || el.name === 'o') reprice();
      if (el.name === 'o' && textOk) textMsg.textContent = textNeedsLogo() ? textMsg.dataset.logo : '';
    });
    const checkText = async () => {
      const mine = ++textTurn, places = textAt(), taken = textWanted() ? places.map((o) => o.dataset.type) : [];
      textOk = null;
      buy.querySelectorAll('input[name=o]').forEach((o) => { const off = taken.includes(o.value); if (off && o.checked) { o.checked = false; o.dispatchEvent(new Event('change', { bubbles: true })); } o.disabled = off; });
      reprice();
      if (!textWanted()) { textShow.hidden = true; textMsg.textContent = ''; return null; }
      if (!places.length) { textShow.hidden = true; textMsg.textContent = textMsg.dataset.place; return null; }
      try {
        const asked = { n: tn.value, d: td.value, fn: fontOf('tfn'), fd: fontOf('tfd'), at: places.map((o) => o.value).join(''), a: Object.fromEntries(places.map((o) => [o.value, o.dataset.area])), lang };
        const got = await fetch(textBox.dataset.api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(asked) }).then((r) => r.json());
        if (mine !== textTurn) return null;
        if (!got.ok) { textShow.hidden = true; textMsg.textContent = got.error || ''; return null; }
        textOk = got; textMsg.textContent = textNeedsLogo() ? textMsg.dataset.logo : '';
        textShow.querySelectorAll('[data-shown]').forEach((f) => { const d = got.paths[f.dataset.shown]; f.hidden = !d; if (d) f.querySelector('path').setAttribute('d', d); });
        textShow.hidden = false;
        return got;
      } catch { return null; }
    };
    if (textBox) {
      // what is being written is read a moment after the last key; a font or a place chosen, at once
      textBox.addEventListener('input', (event) => { if (event.target !== tn && event.target !== td) return; if (event.target === td) td.value = td.value.replace(/\D/g, ''); textOk = null; clearTimeout(textTimer); textTimer = setTimeout(checkText, 300); });
      textBox.addEventListener('change', () => { clearTimeout(textTimer); checkText(); });
    }
    buy.addEventListener('click', (event) => { const step = event.target.closest('[data-step]'); if (step) stepped(qty, Number(step.dataset.step)); if (event.target.closest('[data-added-close]')) buy.querySelector('[data-added]').hidden = true; });
    buy.addEventListener('submit', async (event) => {
      event.preventDefault();
      const chosen = buy.querySelector('input[name=v]:checked') || buy.querySelector('input[type=hidden][name=v]');
      if (!chosen) {
        askSize(true);
        if (sizes) { sizes.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); const first = sizes.querySelector('input[name=v]'); if (first) first.focus({ preventScroll: true }); }
        return;
      }
      // a text goes into the cart as the shop read it, never as it was typed
      let text = '';
      if (textWanted()) {
        clearTimeout(textTimer);
        const got = textOk || await checkText();
        if (!got) { if (!textMsg.textContent) textMsg.textContent = textMsg.dataset.wait; (tn.value.trim() ? tn : td).focus(); return; }
        if (textNeedsLogo()) { textMsg.textContent = textMsg.dataset.logo; const adds = buy.querySelector('.opt.adds'); if (adds) adds.scrollIntoView({ block: 'center' }); return; }
        text = got.token;
      }
      const o = [...ticked().map((x) => x.value), ...(text ? [text] : [])], cart = read(), v = Number(chosen.value), q = Math.min(20, Math.max(1, parseInt(qty.value, 10) || 1));
      const same = cart.items.find((i) => i.k === buy.dataset.key && Number(i.v) === v && (i.o || []).join('+') === o.join('+'));
      if (same) same.q = Math.min(20, (Number(same.q) || 0) + q); else cart.items.push({ k: buy.dataset.key, v, q, ...(o.length ? { o } : {}) });
      write(cart);
      if (window.tcStat) window.tcStat('cos', buy.dataset.key); // counted without cookies (src/vizite.js)
      // said in place, with the way to the basket: the buyer stays on the page and may add something else
      const note = buy.querySelector('[data-added]'), title = document.querySelector('.pp-head h1');
      if (!note) { location.href = buy.dataset.cartAt; return; }
      note.querySelector('[data-added-what]').textContent = [title && title.firstChild ? title.firstChild.textContent.trim() : '', chosen.dataset.s || ''].filter(Boolean).join(', ');
      note.hidden = false;
      clearTimeout(noteTimer); noteTimer = setTimeout(() => { if (!note.matches(':hover, :focus-within')) note.hidden = true; }, 12000);
    });
    thumbs().forEach((button) => button.addEventListener('click', () => showPic(button)));
    // the design chooser: a collection that is opened gets its thumbnails in their full files (they came small)
    buy.querySelectorAll('input[name=dz]').forEach((tab) => tab.addEventListener('change', () => { const panel = document.getElementById(tab.id.replace('dz-', 'dzp-')); if (panel) panel.querySelectorAll('img[data-art]').forEach((img) => { img.src = img.getAttribute('src').replace('-s.webp', '.webp'); img.removeAttribute('data-art'); }); }));
    // the link beside the sizes opens the size guide lower on the page
    document.querySelectorAll('[data-guide]').forEach((link) => link.addEventListener('click', () => { const box = document.getElementById('marimi'); if (box) box.open = true; }));
    // another colour or design of the same thing takes this page's place without the screen moving (swap, below)
    document.querySelectorAll('.pp .chips.colours a.chip, .pp .dz-panel a.pick').forEach((link) => link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
      event.preventDefault();
      if (link.classList.contains('on')) return;
      const size = buy.querySelector('input[name=v]:checked');
      swap(link.href, { kind: link.classList.contains('pick') ? 'design' : 'colour', size: size ? size.dataset.s : '', q: qty.value });
    }));
    // on a phone the picture soon leaves the screen: a small copy of it stands in the bar at the bottom while the
    // choices are made, and leads back to the picture
    const small = buy.querySelector('[data-bar-pic]'), shot = document.querySelector('.pp-pics > .shot');
    if (small && shot) small.addEventListener('click', () => shot.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }));
  };
  // Another colour or another design of the same thing is shown in place: the page it leads to is fetched and takes
  // this one's place, the screen staying where it is, so that designs can be tried one after another. The size and
  // the quantity already chosen are kept. If anything fails, the link simply opens.
  let swapping = 0;
  const swap = async (href, kept = {}, push = true) => {
    const main = document.getElementById('main'), turn = ++swapping;
    main.setAttribute('aria-busy', 'true');
    try {
      const answer = await fetch(href, { headers: { accept: 'text/html' } });
      if (!answer.ok) throw new Error('no page');
      const page = new DOMParser().parseFromString(await answer.text(), 'text/html'), next = page.getElementById('main');
      if (!next || !next.querySelector('form[data-buy]')) throw new Error('not a product');
      if (turn !== swapping) return;
      main.innerHTML = next.innerHTML; document.title = page.title;
      // the header's language links lead to this product now
      const langs = page.querySelectorAll('.lang');
      document.querySelectorAll('.lang').forEach((el, n) => { if (langs[n]) el.innerHTML = langs[n].innerHTML; });
      if (push) history.pushState({ swapped: true }, '', href);
      initBuy();
      const buy = document.querySelector('form[data-buy]'), same = kept.size ? [...buy.querySelectorAll('input[name=v]')].find((v) => v.dataset.s === kept.size) : null, q = buy.querySelector('input[name=q]');
      if (same) { same.checked = true; same.dispatchEvent(new Event('change', { bubbles: true })); }
      if (kept.q && q) q.value = kept.q;
      const on = document.querySelector(kept.kind === 'design' ? '.dz-panel .pick.on' : '.chips.colours .chip.on');
      if (on) on.focus({ preventScroll: true });
    } catch { location.href = href; } finally { if (turn === swapping) main.removeAttribute('aria-busy'); }
  };
  window.addEventListener('popstate', () => { if (document.querySelector('form[data-buy]')) swap(location.href, {}, false); });
  initBuy();

  // the thank-you page: the order is placed, the cart is emptied
  if (document.querySelector('[data-paid]') && new URLSearchParams(location.search).get('s')) write({ ...read(), items: [] });

  // the cart
  const box = document.querySelector('[data-cart]');
  if (box) {
    const lang = box.dataset.lang;
    const say = (text) => { const el = box.querySelector('[data-msg]'); if (el) el.textContent = text; };
    const post = (to, body) => fetch(to, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, lang }) }).then((r) => r.json());
    let turn = 0;
    const show = async () => {
      const mine = ++turn, cart = read();
      box.setAttribute('aria-busy', 'true');
      try {
        const got = await post(box.dataset.api, cart);
        if (mine !== turn || !got.ok) return;
        if (JSON.stringify(got.items) !== JSON.stringify(cart.items)) write({ ...cart, items: got.items });
        box.innerHTML = got.html;
      } catch { /* the cart stays as it was */ } finally { if (mine === turn) box.removeAttribute('aria-busy'); }
    };
    const lineOf = (el) => { const [k, v, o = ''] = el.closest('[data-line]').dataset.line.split(':'); return read().items.findIndex((i) => i.k === k && Number(i.v) === Number(v) && (i.o || []).join('+') === o); };
    const setQty = (el, q) => { const cart = read(), n = lineOf(el); if (n < 0) return; if (q < 1) cart.items.splice(n, 1); else cart.items[n].q = Math.min(20, q); write(cart); show(); };
    box.addEventListener('click', async (event) => {
      const el = event.target;
      if (el.closest('[data-remove]')) return setQty(el, 0);
      // a discount code: written in its field and applied, or taken off; the shop answers with the cart as the code leaves it
      if (el.closest('[data-code-go]')) { write({ ...read(), code: (box.querySelector('[data-code]')?.value || '').trim() }); return show(); }
      if (el.closest('[data-code-off]')) { write({ ...read(), code: '' }); return show(); }
      const step = el.closest('[data-step]');
      if (step) return setQty(el, (parseInt(step.parentNode.querySelector('[data-qty]').value, 10) || 1) + Number(step.dataset.step));
      const pay = el.closest('[data-pay]');
      if (pay) {
        pay.disabled = true; say('');
        try {
          const got = await post(box.dataset.payApi, read());
          if (got.ok && got.url) { if (window.tcStat) window.tcStat('plata'); location.href = got.url; return; }
          if (got.again) await show();
          say(got.error || '');
        } catch { say(''); }
        pay.disabled = false;
      }
    });
    box.addEventListener('change', (event) => {
      const el = event.target, cart = read();
      if (el.matches('[data-qty]')) return setQty(el, parseInt(el.value, 10) || 1);
      if (el.matches('[data-country]')) { write({ ...cart, country: el.value }); return show(); }
      if (el.matches('[data-code]')) { write({ ...cart, code: el.value.trim() }); return show(); }
      // the buyer says a text to print was checked: kept with the cart, for exactly the texts it holds now
      if (el.matches('[data-sure]')) { write({ ...cart, sure: el.checked ? el.dataset.sure : '' }); return; }
      if (el.matches('[data-firm]')) { write({ ...cart, firm: el.checked }); box.querySelector('.firm').hidden = !el.checked; return; }
      if (el.matches('[data-firma]')) write({ ...cart, firma: el.value });
      if (el.matches('[data-cui]')) write({ ...cart, cui: el.value });
    });
    box.addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target.matches('[data-code]')) { event.preventDefault(); write({ ...read(), code: event.target.value.trim() }); show(); } });
    show();
  }
})();

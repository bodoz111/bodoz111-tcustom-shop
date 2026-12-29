// The frame's own script, and the lists': the phone's menu, the search, the houses' list, the filters, and the
// colour dots of a product's card. Every page works without it: the links and the filters' form lead where they say.
(() => {
  const bar = document.querySelector('.top'), drawer = document.getElementById('drawer');
  if (bar && drawer) {
    const btn = bar.querySelector('.menu-btn'), shut = drawer.querySelector('.drawer-x');
    const menu = (open) => { drawer.hidden = !open; btn.setAttribute('aria-expanded', String(open)); document.body.classList.toggle('menu-open', open); (open ? shut : btn).focus(); };
    btn.addEventListener('click', () => menu(drawer.hidden));
    shut.addEventListener('click', () => menu(false));
    // a click beside the sheet closes it
    drawer.addEventListener('click', (event) => { if (event.target === drawer) menu(false); });
    // the search, on phones, opens under the bar
    const seek = bar.querySelector('.find-btn'), field = bar.querySelector('.find input');
    if (seek && field) seek.addEventListener('click', () => { const open = !bar.classList.contains('seek'); bar.classList.toggle('seek', open); seek.setAttribute('aria-expanded', String(open)); if (open) field.focus(); });
    // the houses' list closes on a click elsewhere; Escape closes whatever is open
    const drop = bar.querySelector('.drop');
    document.addEventListener('click', (event) => { if (drop && drop.open && !drop.contains(event.target)) drop.open = false; });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!drawer.hidden) menu(false); else if (drop && drop.open) { drop.open = false; drop.querySelector('summary').focus(); }
    });
    // the department the page stands in is in view in its row, however narrow the screen
    const here = bar.querySelector('.depts [aria-current]'), row = here && here.parentNode;
    if (row && row.scrollWidth > row.clientWidth) row.scrollLeft += here.getBoundingClientRect().left - row.getBoundingClientRect().left - 20;
  }

  // The filters of a list. On a wide screen a choice applies at once; on a phone they open over the page and apply
  // with their button. The order applies at once everywhere.
  const form = document.querySelector('form[data-facets]');
  if (form) {
    const box = form.closest('.facets'), wide = () => window.matchMedia('(min-width: 1001px)').matches;
    const show = (open) => { box.classList.toggle('open', open); document.body.classList.toggle('menu-open', open); };
    // a choice made further down the filters keeps the screen where it was when the list comes back
    const KEPT = 'tcustom-list-y';
    form.addEventListener('change', () => { if (!wide()) return; try { sessionStorage.setItem(KEPT, String(window.scrollY)); } catch { /* the list comes back at its top */ } form.submit(); });
    try { const y = Number(sessionStorage.getItem(KEPT)); sessionStorage.removeItem(KEPT); if (y > 0) window.scrollTo(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight)); } catch { /* nothing kept */ }
    document.querySelectorAll('select[data-auto]').forEach((select) => select.addEventListener('change', () => form.submit()));
    document.querySelectorAll('[data-facets-open]').forEach((link) => link.addEventListener('click', (event) => { event.preventDefault(); show(true); box.querySelector('[data-facets-close]').focus(); }));
    box.querySelector('[data-facets-close]').addEventListener('click', (event) => { event.preventDefault(); show(false); const back = document.querySelector('[data-facets-open]'); if (back) back.focus(); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && box.classList.contains('open')) show(false); });
  }

  // A card's colours: a dot shows its colour's picture on the card and points the card's links at that colour
  const shade = (dot) => {
    const card = dot.closest('.card'), picture = card.querySelector('.shot img');
    if (picture && dot.dataset.pic && picture.getAttribute('src') !== dot.dataset.pic) picture.src = dot.dataset.pic;
    card.querySelectorAll('.dot').forEach((d) => d.classList.toggle('on', d === dot));
    card.querySelectorAll('[data-card-to]').forEach((a) => { a.href = dot.href; });
  };
  document.addEventListener('click', (event) => { const dot = event.target.closest && event.target.closest('.card .dot'); if (dot) { event.preventDefault(); shade(dot); } });
  if (window.matchMedia('(hover: hover)').matches) document.addEventListener('mouseover', (event) => { const dot = event.target.closest && event.target.closest('.card .dot'); if (dot) shade(dot); });
})();

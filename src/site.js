// The frame's own script: on phones the menu waits behind its button.
(() => {
  const bar = document.querySelector('.top'), btn = bar && bar.querySelector('.menu-btn');
  if (!btn) return;
  const set = (open) => { bar.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(!bar.classList.contains('open')));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && bar.classList.contains('open')) { set(false); btn.focus(); } });
  document.addEventListener('click', (event) => { if (bar.classList.contains('open') && !bar.contains(event.target)) set(false); });
})();

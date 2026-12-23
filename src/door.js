// The door of the closed site, in the visitor's browser. The password never leaves this page: the browser turns it
// into a key (PBKDF2 with SHA-256, 600 000 rounds, salted with the site and the user) and only that key is sent.
(function () {
  'use strict';
  var form = document.querySelector('[data-door]');
  if (!form) return;
  var said = JSON.parse(form.getAttribute('data-said') || '{}'), status = form.querySelector('[data-status]'), button = form.querySelector('button[type=submit]');
  var say = function (text) { status.textContent = text || ''; };
  var hex = function (buffer) { return Array.from(new Uint8Array(buffer), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); };
  var show = form.querySelector('[data-show]'), pass = form.querySelector('#pass'), user = form.querySelector('#user');
  if (show) show.addEventListener('change', function () { pass.type = show.checked ? 'text' : 'password'; });
  async function keyOf(name, password) {
    var text = new TextEncoder();
    var base = await crypto.subtle.importKey('raw', text.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('tcustom-door/v1/' + name), iterations: 600000 }, base, 256));
  }
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!window.crypto || !crypto.subtle) { say(said.old); return; }
    var name = String(user.value || '').trim().toLowerCase(), password = pass.value;
    if (!name || !password) { say(said.need); return; }
    button.disabled = true; say(said.busy);
    try {
      var answer = await fetch('/api/door', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ user: name, key: await keyOf(name, password) }) });
      var got = await answer.json();
      if (got.ok) { location.reload(); return; }
      say(got.error === 'wait' ? said.wait : got.error === 'wrong' ? said.wrong : said.fail);
    } catch (error) { say(said.fail); }
    button.disabled = false;
  });
})();

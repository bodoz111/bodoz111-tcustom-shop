// Signing in to the admin with a user and a password, choosing them, and giving a person a pass for the door. The password never leaves this page: the
// browser turns it into a key (PBKDF2 with SHA-256, 600 000 rounds, salted with the site and the user) and only that
// key is sent. The server keeps a hash of the key, so neither it nor anyone reading its database ever has the password.
(function () {
  'use strict';
  var ROUNDS = 600000;
  var hex = function (buffer) { return Array.from(new Uint8Array(buffer), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); };
  var tidy = function (user) { return String(user || '').trim().toLowerCase(); };

  async function keyOf(user, password, door) {
    var text = new TextEncoder();
    var base = await crypto.subtle.importKey('raw', text.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode((door ? 'tcustom-door/v1/' : 'tcustom-admin/v1/') + user), iterations: ROUNDS }, base, 256));
  }
  async function send(to, fields) {
    try {
      var answer = await fetch(to, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(fields), credentials: 'same-origin' });
      return await answer.json();
    } catch (error) { return { ok: false, error: 'net' }; }
  }
  function wire(form, run) {
    var status = form.querySelector('[data-status]'), button = form.querySelector('button[type=submit]');
    var say = function (text) { status.textContent = text; };
    var show = form.querySelector('[data-show]');
    if (show) show.addEventListener('change', function () { form.querySelectorAll('[data-secret]').forEach(function (field) { field.type = show.checked ? 'text' : 'password'; }); });
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (!window.crypto || !crypto.subtle) { say('Browserul acesta nu poate folosi parola. Intră cu link pe e-mail.'); return; }
      button.disabled = true;
      try { await run(say); } catch (error) { say('Nu a mers. Încearcă din nou.'); }
      button.disabled = false;
    });
  }

  var login = document.querySelector('[data-login]');
  if (login) wire(login, async function (say) {
    var user = tidy(login.querySelector('#user').value), password = login.querySelector('#parola').value;
    if (!user || !password) { say('Scrie utilizatorul și parola.'); return; }
    say('Se verifică…');
    var answer = await send('/admin/parola', { user: user, cheie: await keyOf(user, password) });
    if (answer.ok) { location.assign('/admin'); return; }
    say(answer.error === 'wait' ? 'Prea multe încercări greșite. Încearcă peste un sfert de oră sau intră cu link pe e-mail.'
      : answer.error === 'wrong' ? 'Utilizatorul sau parola nu sunt bune.' : 'Nu a mers. Încearcă din nou.');
  });

  var account = document.querySelector('[data-account]');
  if (account) wire(account, async function (say) {
    var user = tidy(account.querySelector('#user').value), first = account.querySelector('#parola').value, second = account.querySelector('#parola2').value;
    if (!/^[a-z0-9._@-]{3,40}$/.test(user)) { say('Utilizatorul are 3 până la 40 de caractere: litere fără diacritice, cifre, punct, liniuță, @.'); return; }
    if (first.length < 10) { say('Parola trebuie să aibă cel puțin 10 caractere.'); return; }
    if (first !== second) { say('Cele două parole nu sunt la fel.'); return; }
    if (tidy(first) === user) { say('Parola nu poate fi la fel cu utilizatorul.'); return; }
    say('Se salvează…');
    var answer = await send('/admin/cont', { user: user, cheie: await keyOf(user, first) });
    if (!answer.ok) { say(answer.error === 'user' ? 'Utilizatorul nu este bun.' : 'Nu s-a salvat. Încearcă din nou.'); return; }
    location.assign('/admin/cont?salvat=1');
  });

  // Admin → Acces: a person let in while the site is closed. The key is made here exactly as that person's browser
  // will make it at the door (src/door.js).
  var door = document.querySelector('[data-door-add]');
  if (door) wire(door, async function (say) {
    var user = tidy(door.querySelector('#d-user').value), password = door.querySelector('#d-parola').value, note = door.querySelector('#d-nota').value;
    if (!/^[a-z0-9._@-]{3,40}$/.test(user)) { say('Utilizatorul are 3 până la 40 de caractere: litere fără diacritice, cifre, punct, liniuță, @.'); return; }
    if (password.length < 8) { say('Parola trebuie să aibă cel puțin 8 caractere.'); return; }
    if (tidy(password) === user) { say('Parola nu poate fi la fel cu utilizatorul.'); return; }
    say('Se salvează…');
    var answer = await send('/admin/acces', { user: user, cheie: await keyOf(user, password, true), nota: note });
    if (!answer.ok) { say(answer.error === 'user' ? 'Utilizatorul nu este bun.' : 'Nu s-a salvat. Încearcă din nou.'); return; }
    location.assign('/admin/acces?spus=adaugat');
  });
})();

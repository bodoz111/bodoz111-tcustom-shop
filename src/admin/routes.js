// The owner's admin: signing in, the shop's own area (src/merch/admin.js), who is let in while the site is closed,
// the visits, and the owner's user and password.
import { account, closeSession, dropPassword, openSession, passwordSignIn, sendLink, setAccount, setupOffered, setupSignIn, signedIn } from './auth.js';
import { prepare } from './db.js';
import { aiReady } from './generate.js';
import { mailAdmin } from './mail.js';
import { morePage, page, panel, told } from './pages.js';
import { smartbillReady } from './smartbill.js';
import { statsPage } from './stats.js';
import { clean, esc, sameSite, when } from './util.js';
import { doorAdd, doorRemove, doorSwitch, doorUsers } from '../gate.js';
import { merchAdmin } from '../merch/admin.js';
import { kept } from '../merch/store.js';

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  // "same-origin" and not "no-referrer": under the latter a browser sends "Origin: null" with a form, and the
  // same-site check below would refuse it
  'referrer-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; font-src 'self'; script-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const html = (status, body, extra = {}) => new Response(body, { status, headers: { ...HEADERS, ...extra } });
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, 'content-type': 'application/json; charset=utf-8', ...extra } });
// what a page sent as JSON, or {} when it is not one
async function sentJson(request) {
  try { const raw = await request.text(); return raw.length > 4000 ? {} : JSON.parse(raw) || {}; } catch { return {}; }
}
const afterAnswer = (ctx, work) => (ctx?.waitUntil ? ctx.waitUntil(work) : work);
const go = (to, extra = {}) => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store', ...extra } });
const missing = () => html(404, page('Pagina nu există', '<h1>Pagina nu există</h1><p class="lead"><a href="/admin">Înapoi la admin</a></p>', { admin: true }));
const gate = (status, title, body, extra = {}) => html(status, page(title, body, { gate: true, ...extra }));

export async function adminError(request, env, path, error) {
  const mine = await signedIn(request, env).catch(() => false);
  if (!mine) return new Response('Pagina nu a putut fi afișată acum. Încearcă din nou peste un minut. / This page could not be shown right now. Please try again in a minute.', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  return html(500, page('Eroare', `<div class="top"><h1>Ceva nu a mers</h1></div><p class="lead">Pagina aceasta a dat o eroare. De cele mai multe ori trece la a doua încercare: <a href="${esc(path)}">încearcă din nou</a>. Dacă se repetă, trimite-i lui Claude textul de mai jos.</p><textarea readonly rows="8" class="mono">${esc(`${path}\n${String(error?.stack || error).slice(0, 1500)}`)}</textarea>`, { admin: true }));
}

// the pages a setting lives on, listed under "Cont"
const SETTINGS = [
  ['/admin/merch/setari', 'Setările magazinului', 'Deschis sau închis, legăturile cu Stripe, SmartBill și furnizorul, coduri de reducere'],
  ['/admin/acces', 'Acces cât site-ul e închis', 'Cine poate vedea site-ul înainte de deschidere, fiecare cu utilizatorul și parola lui'],
];
const accountPage = (mine, saved) => `<h1>Cont</h1>${mine && saved ? told('Salvat. De acum poți intra cu utilizatorul și parola alese.') : ''}
<section class="panel"><ul class="rows">
${SETTINGS.map(([to, name, about]) => `<li><a class="main" href="${to}"><span class="nr">${name}</span><span class="sum"></span><span class="sub">${about}</span><span class="sub"></span></a></li>`).join('\n')}
</ul></section>
${panel('Utilizator și parolă', `<p>${mine ? `Intri cu utilizatorul <b>${esc(mine.user)}</b> și cu parola aleasă pe ${esc(when(mine.set_at))}. Mai jos le poți schimba.` : 'Acum intri doar cu link pe e-mail. Alege un utilizator și o parolă, ca să intri și cu ele.'}</p>
<form class="narrow" data-account>
<label for="user">Utilizator</label>
<input type="text" id="user" value="${esc(mine?.user || '')}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40">
<label for="parola">Parolă nouă, cel puțin 10 caractere</label>
<input type="password" id="parola" autocomplete="new-password" data-secret>
<label for="parola2">Parola, încă o dată</label>
<input type="password" id="parola2" autocomplete="new-password" data-secret>
<label class="check"><input type="checkbox" data-show> Arată parolele</label>
<div class="acts"><button type="submit" class="btn lime">Salvează</button></div>
<p class="msg" role="status" data-status></p>
<noscript><p class="msg">Pentru alegerea parolei e nevoie de JavaScript.</p></noscript>
</form>
<p class="note" style="margin-top:20px">Parola nu pleacă de pe dispozitivul tău: browserul o transformă într-o cheie și doar cheia ajunge la site. Intrarea cu link pe e-mail rămâne, pentru când uiți parola. La salvare, celelalte dispozitive rămase intrate sunt scoase.</p>`)}${mine ? `
${panel('Fără parolă', `<p>Dacă renunți la parolă, intrarea rămâne doar cu link pe e-mail.</p>
<div class="acts"><form method="post" action="/admin/cont/fara-parola"><button class="btn ghost">Renunță la parolă</button></form></div>`, { state: 'later' })}` : ''}`;

// Admin → Acces: the people let in while the site is closed
const DOOR_SAID = { adaugat: 'Salvat. Persoana poate intra cu utilizatorul și parola alese.', oprit: 'Oprit. Persoana nu mai poate intra, iar unde era intrată a fost scoasă.', pornit: 'Pornit. Persoana poate intra din nou.', scos: 'Scos de tot.' };
async function doorPage(env, said) {
  const open = Boolean(await kept(env, 'deschis', false)), list = await doorUsers(env);
  const rows = list.map((u) => `<li><span class="main"><span class="nr">${esc(u.user)}</span><span class="sum">${u.active ? 'poate intra' : 'oprit'}</span><span class="sub">${esc(u.note || 'fără notă')}</span><span class="sub">${u.last_at ? `a intrat ultima dată pe ${esc(when(u.last_at))}` : 'nu a intrat încă'}</span></span>
<div class="acts"><form method="post" action="/admin/acces/${u.active ? 'opreste' : 'porneste'}"><input type="hidden" name="user" value="${esc(u.user)}"><button class="btn ghost">${u.active ? 'Oprește' : 'Pornește'}</button></form>
<form method="post" action="/admin/acces/scoate"><input type="hidden" name="user" value="${esc(u.user)}"><button class="btn ghost">Scoate</button></form></div></li>`).join('\n');
  return `<div class="top"><h1>Acces</h1></div>${told(DOOR_SAID[said] || '')}
<p class="lead">${open ? 'Magazinul este <b>deschis</b>: îl vede oricine, fără utilizator și parolă. Lista de mai jos contează doar cât e închis.' : 'Magazinul este <b>închis</b>: îl văd doar cei de mai jos, fiecare cu utilizatorul și parola lui, și tu, cât ești intrat în admin.'}</p>
${panel(`Cine poate intra (${list.length})`, list.length ? `<ul class="rows">\n${rows}\n</ul>` : '<p>Nimeni încă. Adaugă prima persoană mai jos.</p>')}
${panel('Adaugă o persoană sau schimbă-i parola', `<form class="narrow" data-door-add>
<label for="d-user">Utilizator</label>
<input type="text" id="d-user" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40">
<label for="d-parola">Parolă, cel puțin 8 caractere</label>
<input type="text" id="d-parola" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
<label for="d-nota">Notă pentru tine (cine e)</label>
<input type="text" id="d-nota" autocomplete="off" maxlength="120">
<div class="acts"><button type="submit" class="btn lime">Salvează</button></div>
<p class="msg" role="status" data-status></p>
<noscript><p class="msg">Pentru alegerea parolei e nevoie de JavaScript.</p></noscript>
</form>
<p class="note" style="margin-top:20px">Parola o vezi doar acum, cât o scrii: trimite-i-o persoanei pe un canal al vostru. Site-ul păstrează numai o amprentă a ei, din care parola nu se poate afla. Dacă cineva o uită, scrie aici același utilizator cu o parolă nouă.</p>`)}`;
}

export async function admin(request, env, ctx) {
  const url = new URL(request.url);
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol === 'http:' && !local) return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 308);
  if (!env.DB) return gate(503, 'Adminul nu e pornit', '<h1>Adminul nu e pornit încă</h1><p class="lead">Baza de date nu este legată de site.</p>');
  await prepare(env);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'POST' && !sameSite(request)) return gate(403, 'Cerere refuzată', '<h1>Cerere refuzată</h1>');
  // says only that the admin works and what is linked; never a key
  if (path === '/admin/stare') {
    return gate(200, 'Starea adminului', `<h1>Adminul funcționează</h1>
<p>${env.FILES ? 'Locul pentru pozele produselor este pornit.' : 'Locul pentru pozele produselor nu este pornit.'}</p>
<p>${smartbillReady(env) ? 'SmartBill este legat.' : 'SmartBill nu este legat.'}</p>
<p>${env.RESEND_API_KEY ? 'E-mailul este legat.' : 'E-mailul nu este legat.'}</p>
<p>${aiReady(env) ? 'Scrierea descrierilor este pornită.' : 'Scrierea descrierilor nu este pornită.'}</p>`);
  }

  // ---- signing in and out
  if (path === '/admin/login' && request.method === 'POST') {
    const state = await sendLink(request, env);
    const text = { sent: ['Verifică e-mailul', 'Ți-am trimis linkul de intrare pe adresa de e-mail a administratorului. E valabil 15 minute și o singură dată.'],
      busy: ['Prea multe cereri', 'S-au cerut prea multe linkuri în ultima oră. Folosește-l pe cel primit sau încearcă mai târziu.'],
      failed: ['Linkul nu a putut fi trimis', 'E-mailul nu a plecat. Încearcă din nou peste câteva minute.'] }[state];
    return gate(state === 'sent' ? 200 : state === 'busy' ? 429 : 502, text[0], `<h1>${text[0]}</h1><p class="lead">${text[1]}</p>`);
  }
  if (path === '/admin/intra') {
    // A GET only shows a button: programs that open links found in e-mails must not use the link up.
    if (request.method === 'GET') return gate(200, 'Intră în admin', `<h1>Intră în admin</h1>
<form method="post" action="/admin/intra" class="acts"><input type="hidden" name="t" value="${esc(url.searchParams.get('t') || '')}"><button class="btn lime">Intră</button></form>`);
    const cookie = await openSession(String((await request.formData()).get('t') || ''), request, env);
    return cookie ? go('/admin', { 'set-cookie': cookie }) : gate(403, 'Link expirat', '<h1>Linkul nu mai e bun</h1><p class="lead">A expirat sau a fost deja folosit. <a href="/admin">Cere altul.</a></p>');
  }
  // the first entry, with the key the owner keeps in Cloudflare (see setupSignIn)
  if (path === '/admin/pornire' && request.method === 'POST') {
    const tried = await setupSignIn(request, env, (await request.formData()).get('cheie'));
    if (tried.state === 'ok') return go('/admin/cont', { 'set-cookie': tried.cookie });
    return gate(tried.state === 'wait' ? 429 : 403, 'Cheia nu e bună', tried.state === 'wait' ? '<h1>Prea multe încercări</h1><p class="lead">Încearcă din nou peste un sfert de oră.</p>' : '<h1>Cheia nu e bună</h1><p class="lead">Verifică cheia de pornire din Cloudflare și <a href="/admin">încearcă din nou</a>.</p>');
  }
  if (path === '/admin/parola' && request.method === 'POST') {
    const sent = await sentJson(request), tried = await passwordSignIn(request, env, sent.user, sent.cheie);
    if (tried.flood) await afterAnswer(ctx, mailAdmin(env, 'Multe parole greșite la adminul Tcustom',
      'În ultima oră s-au încercat multe parole greșite la adminul Tcustom. Intrarea cu parolă este oprită pentru o oră. Intrarea cu link pe e-mail merge în continuare.\n\nDacă nu ai fost tu, nu e nimic de făcut. Dacă parola e una folosită și în alt loc, schimb-o din admin, de la Cont.'));
    return tried.state === 'ok' ? json(200, { ok: true }, { 'set-cookie': tried.cookie }) : json(tried.state === 'wait' ? 429 : 403, { ok: false, error: tried.state });
  }
  if (!(await signedIn(request, env))) {
    if (request.method !== 'GET') return go('/admin');
    const byLink = '<form method="post" action="/admin/login" class="acts">', mine = await account(env), first = await setupOffered(env);
    return gate(path === '/admin' ? 200 : 401, 'Admin Tcustom', mine ? `<h1>Admin Tcustom</h1>
${panel('Intră cu utilizator și parolă', `<form class="narrow" data-login>
<label for="user">Utilizator</label>
<input type="text" id="user" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40">
<label for="parola">Parolă</label>
<input type="password" id="parola" autocomplete="current-password" data-secret>
<label class="check"><input type="checkbox" data-show> Arată parola</label>
<div class="acts"><button type="submit" class="btn lime">Intră</button></div>
<p class="msg" role="status" data-status></p>
<noscript><p class="msg">Pentru intrarea cu parolă e nevoie de JavaScript. Poți intra cu link pe e-mail.</p></noscript>
</form>`)}
${panel('Ai uitat parola?', `<p>Primești un link de intrare pe adresa de e-mail a administratorului.</p>
${byLink}<button class="btn ghost">Trimite-mi linkul de intrare</button></form>`, { state: 'later' })}` : `<h1>Admin Tcustom</h1>
${panel('Intră cu link pe e-mail', `<p>Intrarea se face cu un link trimis pe adresa de e-mail a administratorului.</p>
${byLink}<button class="btn${first ? ' ghost' : ' lime'}">Trimite-mi linkul de intrare</button></form>`)}${first ? `
${panel('Prima intrare, cu cheia de pornire', `<p>Cât site-ul nu poate trimite încă e-mailuri, intri cu cheia pe care ai pus-o în Cloudflare (ADMIN_SETUP_KEY). După ce îți alegi utilizator și parolă, cheia nu mai deschide nimic.</p>
<form method="post" action="/admin/pornire" class="narrow">
<label for="cheie">Cheia de pornire</label>
<input type="password" id="cheie" name="cheie" autocomplete="off" required>
<div class="acts"><button class="btn lime">Intră</button></div>
</form>`)}` : ''}`, mine ? { script: 'intrare' } : {});
  }
  if (path === '/admin/iesire' && request.method === 'POST') return go('/admin', { 'set-cookie': await closeSession(request, env) });
  // the admin opens on the shop's orders
  if (path === '/admin') return go('/admin/merch');
  if (path === '/admin/mai-mult' && request.method === 'GET') return html(200, page('Mai mult', morePage(), { admin: true }));

  // ---- the shop: orders, products, range, settings
  if (path === '/admin/merch' || path.startsWith('/admin/merch/')) {
    let out;
    try { out = await merchAdmin(request, env, url, path); } catch (error) {
      console.log('the shop admin threw', path, String(error?.stack || error));
      return html(500, page('Magazin: eroare', `<div class="top"><h1>Ceva nu a mers</h1></div><p class="lead">Pagina aceasta a dat o eroare. Trimite-i lui Claude textul de mai jos.</p><textarea readonly rows="8" class="mono">${esc(`${path}\n${String(error?.stack || error).slice(0, 1500)}`)}</textarea>`, { admin: true, at: 'merch' }));
    }
    if (!out) return missing();
    if (out.raw) return html(200, out.raw);
    return out.go ? go(out.go) : html(200, page(out.title, out.body, { admin: true, at: 'merch', ...(out.script ? { script: out.script } : {}) }), out.refresh ? { refresh: `${Math.min(90, Math.max(1, Number(out.wait) || 1))};url=${out.refresh}` } : {});
  }

  // ---- who is let in while the site is closed
  if (path === '/admin/acces') {
    if (request.method === 'GET') return html(200, page('Acces', await doorPage(env, url.searchParams.get('spus') || ''), { admin: true, script: 'intrare', at: 'acces' }));
    if (request.method !== 'POST') return missing();
    const sent = await sentJson(request), state = await doorAdd(env, sent.user, sent.cheie, sent.nota);
    return json(state === 'ok' ? 200 : 422, { ok: state === 'ok', error: state === 'ok' ? undefined : state });
  }
  const door = /^\/admin\/acces\/(opreste|porneste|scoate)$/.exec(path);
  if (door && request.method === 'POST') {
    const user = clean((await request.formData()).get('user'), 40);
    if (door[1] === 'scoate') await doorRemove(env, user); else await doorSwitch(env, user, door[1] === 'porneste');
    return go(`/admin/acces?spus=${{ opreste: 'oprit', porneste: 'pornit', scoate: 'scos' }[door[1]]}`);
  }

  // ---- the owner's own user and password
  if (path === '/admin/cont') {
    if (request.method === 'GET') return html(200, page('Cont', accountPage(await account(env), url.searchParams.has('salvat')), { admin: true, script: 'intrare', at: 'cont' }));
    if (request.method !== 'POST') return missing();
    const sent = await sentJson(request), state = await setAccount(request, env, sent.user, sent.cheie);
    if (state === 'ok') await afterAnswer(ctx, mailAdmin(env, 'Utilizatorul și parola adminului Tcustom au fost schimbate',
      'Utilizatorul și parola de intrare în adminul Tcustom au fost schimbate chiar acum, din admin. Celelalte dispozitive rămase intrate au fost scoase.\n\nDacă nu ai făcut tu schimbarea, intră cu link pe e-mail și alege altă parolă, de la Cont.'));
    return json(state === 'ok' ? 200 : 422, { ok: state === 'ok', error: state === 'ok' ? undefined : state });
  }
  if (path === '/admin/cont/fara-parola' && request.method === 'POST') {
    await dropPassword(env);
    await afterAnswer(ctx, mailAdmin(env, 'Parola adminului Tcustom a fost scoasă', 'Intrarea cu utilizator și parolă în adminul Tcustom a fost scoasă chiar acum, din admin. Intrarea se face din nou doar cu link pe e-mail.'));
    return go('/admin/cont');
  }
  if (path === '/admin/statistici' && request.method === 'GET') return html(200, page('Statistici', await statsPage(env, url.searchParams), { admin: true, at: 'statistici' }));
  return missing();
}

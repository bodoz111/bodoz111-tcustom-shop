// The withdrawal function the law asks of an online shop since 19 June 2026 (OUG 34/2014, as changed by
// OUG 18/2026): a buyer says here, in two steps, that he withdraws from a contract. The statement is kept, the
// importer is told, and the buyer gets an acknowledgement with what he declared and when.
// The page answers whether the shop is open or not: it is linked from the footer of every page.
import { prepare } from '../admin/db.js';
import { mailAdmin, mailCustomer } from '../admin/mail.js';
import { clean, esc, now, sameSite } from '../admin/util.js';
import { dress } from './letter.js';
import { MORE, PAGES, WITHDRAW, contactOf } from './words.js';

export { WITHDRAW };
const PER_HOUR = 30;     // statements taken in an hour, all in all: more than that is not buyers

// "mail" is the address customers write to (CONTACT_EMAIL); a sentence that would name it does without while there is none
const T = {
  ro: { title: 'Retrage-te din contract aici', lead: 'Dacă ai cumpărat de la Tcustom în calitate de consumator, te poți retrage din contract în 14 zile de la primirea produselor, fără să spui de ce. Excepție fac piesele făcute cu un nume pe ele. Completează datele de mai jos; la pasul următor confirmi.',
    name: 'Numele tău', order: 'Numărul comenzii', orderHint: 'Este în e-mailul de confirmare, de exemplu M-12.', email: 'Adresa de e-mail cu care ai comandat', what: 'Ce produse (lasă gol pentru toată comanda)', next: 'Continuă',
    bad: 'Scrie numele, numărul comenzii și o adresă de e-mail validă.', check: 'Verifică declarația', checkP: 'Aceasta este declarația pe care o trimiți. Dacă e în regulă, confirmă.', confirm: 'Confirmă retragerea', back: 'Schimbă datele',
    says: (order, what) => `Declar că mă retrag din contractul de vânzare a produselor din comanda M-${order}. ${what ? `Retragerea privește: ${what}.` : 'Retragerea privește toată comanda.'}`,
    done: 'Am primit declarația ta', doneP: (at) => `Declarația de retragere a fost primită pe ${at}.`, doneNext: (mail) => `Îți scriem pe e-mail adresa la care trimiți produsele. Confirmarea vine pe adresa de e-mail cu care ai făcut comanda; dacă nu o primești într-o zi, scrie-ne${mail ? ` la ${mail}` : ''}.`,
    busy: (mail) => (mail ? `Nu am putut primi declarația acum. Trimite-o, te rugăm, pe e-mail la ${mail}: este la fel de valabilă.` : 'Nu am putut primi declarația acum. Încearcă din nou peste câteva minute.'), more: 'Cum decurge returul și când primești banii, în pagina „Retragere și retur”.', moreAt: PAGES.ro.returns,
    subject: (order) => `Am primit declarația ta de retragere, comanda M-${order}`, hello: (n) => `Bună, ${n},`, got: (at) => `Am primit pe ${at} declarația ta de retragere din contract:`,
    steps: ['Îți scriem, tot pe e-mail, adresa la care trimiți produsele.', 'Le trimiți în cel mult 14 zile de la data declarației.', 'Îți dăm banii înapoi în cel mult 14 zile de la declarație; putem aștepta până primim produsele sau dovada că le-ai trimis.'],
    headline: 'Am primit declarația ta.', lead2: 'Păstrează acest e-mail: este dovada retragerii tale din contract.', chip: (order) => `Comanda M-${order}`, sign: 'Tcustom' },
  en: { title: 'Withdraw from a contract here', lead: 'If you bought from Tcustom as a consumer, you may withdraw from the contract within 14 days of receiving the products, without giving a reason. Pieces made with a name on them are the exception. Fill in the details below; you confirm at the next step.',
    name: 'Your name', order: 'Order number', orderHint: 'It is in the confirmation e-mail, for example M-12.', email: 'The e-mail address you ordered with', what: 'Which products (leave empty for the whole order)', next: 'Continue',
    bad: 'Write your name, the order number and a valid e-mail address.', check: 'Check your statement', checkP: 'This is the statement you are sending. If it is right, confirm.', confirm: 'Confirm withdrawal', back: 'Change the details',
    says: (order, what) => `I declare that I withdraw from the contract of sale of the products of order M-${order}. ${what ? `The withdrawal concerns: ${what}.` : 'The withdrawal concerns the whole order.'}`,
    done: 'We received your statement', doneP: (at) => `Your withdrawal statement was received on ${at}.`, doneNext: (mail) => `We will e-mail you the address to send the products to. The acknowledgement goes to the e-mail address you ordered with; if you do not receive it within a day, write to us${mail ? ` at ${mail}` : ''}.`,
    busy: (mail) => (mail ? `We could not take your statement right now. Please send it by e-mail to ${mail}: it is just as valid.` : 'We could not take your statement right now. Please try again in a few minutes.'), more: 'How the return goes and when you get your money back is on the “Withdrawal and returns” page.', moreAt: PAGES.en.returns,
    subject: (order) => `We received your withdrawal statement, order M-${order}`, hello: (n) => `Hello ${n},`, got: (at) => `On ${at} we received your statement of withdrawal from the contract:`,
    steps: ['We will e-mail you the address to send the products to.', 'You send them within 14 days of the date of your statement.', 'We refund you within 14 days of your statement; we may wait until we receive the products or proof that you sent them.'],
    headline: 'We received your statement.', lead2: 'Keep this e-mail: it is the proof of your withdrawal from the contract.', chip: (order) => `Order M-${order}`, sign: 'Tcustom' },
};
for (const [l, m] of Object.entries(MORE)) T[l] = { ...T.en, ...m.withdraw };

const stamp = (iso, lang) => new Intl.DateTimeFormat(lang === 'ro' ? 'ro-RO' : MORE[lang]?.locale || 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest', timeZoneName: 'short' }).format(new Date(iso));
const fieldsOf = (form) => ({ name: clean(form?.get('nume'), 120), order: Number(String(form?.get('comanda') || '').replace(/\D/g, '').slice(0, 9)) || 0, email: clean(form?.get('email'), 160).toLowerCase(), what: clean(form?.get('ce'), 600) });
const valid = (f) => f.name.length >= 3 && f.order > 0 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email);
const hidden = (f) => `<input type="hidden" name="nume" value="${esc(f.name)}"><input type="hidden" name="comanda" value="${f.order}"><input type="hidden" name="email" value="${esc(f.email)}"><input type="hidden" name="ce" value="${esc(f.what)}">`;

// The acknowledgement the buyer gets: { subject, text, html }
export function acknowledgement(lang, f, at, origin, contact = '') {
  const t = T[lang], when = stamp(at, lang), says = t.says(f.order, f.what);
  const text = [t.hello(f.name), '', t.got(when), '', `„${says}”`, '', ...t.steps.map((s, n) => `${n + 1}. ${s}`), '', t.lead2, '', t.sign].join('\n');
  const cell = "font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#14213D";
  const rows = `<tr><td style="padding:30px 32px 0;${cell}">${esc(t.got(when))}</td></tr>
<tr><td style="padding:16px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-left:6px solid #B23817;padding:6px 0 6px 16px;${cell};font-weight:bold">${esc(says)}</td></tr></table></td></tr>
<tr><td style="padding:22px 32px 0;${cell}">${t.steps.map((s, n) => `${n + 1}. ${esc(s)}`).join('<br>')}</td></tr>`;
  return { subject: t.subject(f.order), text, html: dress(origin, lang, { pre: t.got(when), headline: t.headline, lead: t.lead2, chip: t.chip(f.order), date: when, rows, contact }) };
}

// The page, as { title, desc, paths, robots, main }, for a GET or for one of the two steps of the form
export async function withdrawPage(request, env, lang) {
  const t = T[lang], post = request.method === 'POST', contact = contactOf(env);
  const form = post && sameSite(request) ? await request.formData().catch(() => null) : null, f = fieldsOf(form), step = form ? String(form.get('pas') || '1') : '';
  const page = (main) => ({ title: `${t.title} | Tcustom`, desc: t.lead, at: '', paths: WITHDRAW, robots: false, main: `<section class="wrap shop-cart withdraw">\n${main}\n</section>` });
  const ask = (error = '') => page(`<h1 class="display">${t.title}</h1>
<p class="shop-lead">${t.lead}</p>${error ? `\n<p class="msg" role="alert">${error}</p>` : ''}
<form method="post" action="${WITHDRAW[lang]}" class="withdraw-form">
<input type="hidden" name="pas" value="1">
<label>${t.name}<input type="text" name="nume" value="${esc(f.name)}" maxlength="120" autocomplete="name" required></label>
<label>${t.order}<input type="text" name="comanda" value="${f.order ? `M-${f.order}` : ''}" maxlength="12" inputmode="text" required aria-describedby="comanda-ajutor"><small id="comanda-ajutor">${t.orderHint}</small></label>
<label>${t.email}<input type="email" name="email" value="${esc(f.email)}" maxlength="160" autocomplete="email" required></label>
<label>${t.what}<textarea name="ce" rows="3" maxlength="600">${esc(f.what)}</textarea></label>
<button class="btn big">${t.next}</button>
</form>
<p class="s"><a class="u" href="${t.moreAt}">${t.more}</a></p>`);
  if (!post) return ask();
  if (!form || !valid(f)) return ask(t.bad);
  if (step === '0') return ask();
  if (step !== '2') return page(`<h1 class="display">${t.check}</h1>
<p class="shop-lead">${t.checkP}</p>
<blockquote class="statement"><p><strong>${esc(f.name)}</strong>, ${esc(f.email)}</p><p>${esc(t.says(f.order, f.what))}</p></blockquote>
<form method="post" action="${WITHDRAW[lang]}" class="withdraw-form">${hidden(f)}<input type="hidden" name="pas" value="2"><button class="btn big">${t.confirm}</button></form>
<form method="post" action="${WITHDRAW[lang]}" class="withdraw-form">${hidden(f)}<input type="hidden" name="pas" value="0"><button class="u">${t.back}</button></form>`);

  // ---- confirmed: kept, told to the importer, acknowledged to the buyer
  const at = now(), origin = new URL(request.url).origin;
  try {
    await prepare(env);
    const recent = await env.DB.prepare(`SELECT COUNT(*) AS n FROM merch_withdrawals WHERE at > ?`).bind(new Date(Date.now() - 3600000).toISOString()).first('n');
    if (recent >= PER_HOUR) return ask(t.busy(contact));
    // the order it names, and whether the e-mail is the one the order was made with: only then does the site write to
    // that address by itself, so that the form cannot be used to send e-mails to strangers
    const row = await env.DB.prepare(`SELECT data FROM merch_orders WHERE id = ? AND status NOT IN ('inceputa', 'neinceputa')`).bind(f.order).first('data');
    const order = row ? JSON.parse(row) : null, matched = Boolean(order?.customer?.email && order.customer.email.toLowerCase() === f.email);
    await env.DB.prepare(`INSERT INTO merch_withdrawals (at, order_id, name, email, what, lang, matched) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(at, f.order, f.name, f.email, f.what, lang, matched ? 1 : 0).run();
    const note = acknowledgement(lang, f, at, origin, contact);
    if (matched) await mailCustomer(env, { to: f.email, ...note }).catch(() => null);
    await mailAdmin(env, `Merch: retragere din contract, comanda M-${f.order}`, [`${f.name} (${f.email}) a declarat pe ${stamp(at, 'ro')} că se retrage din contract.`, '', `Comanda: M-${f.order}${order ? '' : ' (nu există o comandă plătită cu acest număr)'}`, `Produse: ${f.what || 'toată comanda'}`, '',
      matched ? 'Clientul a primit singur confirmarea pe e-mail. Scrie-i adresa la care trimite produsele.' : 'Adresa de e-mail NU este cea a comenzii, așa că site-ul nu i-a scris. Verifică și răspunde-i tu, cu confirmarea primirii declarației.',
      '', 'Banii se dau înapoi în cel mult 14 zile de la declarație; poți aștepta până primești produsele sau dovada trimiterii.', ...(order ? ['', `${origin}/admin/merch/comanda/${f.order}`] : [])].join('\n')).catch(() => false);
  } catch (error) {
    console.log('a withdrawal could not be kept', String(error?.message || error));
    return ask(t.busy(contact));
  }
  return page(`<h1 class="display">${t.done}</h1>
<p class="shop-lead">${esc(t.doneP(stamp(at, lang)))}</p>
<blockquote class="statement"><p><strong>${esc(f.name)}</strong>, ${esc(f.email)}</p><p>${esc(t.says(f.order, f.what))}</p></blockquote>
<p>${esc(t.doneNext(contact))}</p>
<p class="s"><a class="u" href="${t.moreAt}">${t.more}</a></p>`);
}

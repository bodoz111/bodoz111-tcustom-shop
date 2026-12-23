// E-mail through Resend, with the same key as the quote form. Attachments are { filename, content }, content in base64.
// One message handed to Resend: { ok, status }.
async function hand(env, payload) {
  try {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'user-agent': 'tcustom-shop/1.0 (+https://tcustom.shop)' },
      body: JSON.stringify(payload),
    });
    if (!sent.ok) console.log('resend refused a message', sent.status, (await sent.text()).slice(0, 300));
    return { ok: sent.ok, status: sent.status };
  } catch (error) {
    console.log('resend could not be reached', String(error));
    return { ok: false, status: 0 };
  }
}
// The same sender on the spare domain: "Name <local@domain>" -> "Name <local@spare>" ('' when there is none, or the
// sender is already on it). The spare domain is MAIL_SPARE_DOMAIN, else the domain of the quote form's sender.
function spareOf(env, sender) {
  const domain = env.MAIL_SPARE_DOMAIN || (/@([^>\s]+)/.exec(env.FORM_FROM || '') || [])[1] || '', m = /^(.*)<([^@>\s]+)@([^>\s]+)>\s*$/.exec(sender || '');
  return domain && m && m[3] !== domain ? `${m[1]}<${m[2]}@${domain}>` : '';
}
// One message, from "sender"; when Resend does not take that sender because its domain is not verified in the
// account (403 or 422), from the same sender on the spare domain. So the site keeps sending while the importer moves
// his Resend account from one of the two domains to the other. Gives { ok, status, sender, spare }.
export async function sendFrom(env, sender, message) {
  const first = await hand(env, { from: sender, ...message }), spare = spareOf(env, sender);
  if (first.ok) return { ok: true, status: first.status, sender, spare: false };
  if ((first.status === 403 || first.status === 422) && spare && (await hand(env, { from: spare, ...message })).ok) return { ok: true, status: 200, sender: spare, spare: true };
  return { ok: false, status: first.status, sender, spare: false };
}
// to the importer, from the quote form's sender; true only when Resend took the message
const post = async (env, message) => (await sendFrom(env, env.MAIL_FROM || env.FORM_FROM, { to: [env.ADMIN_EMAIL || env.FORM_TO], ...message })).ok;

// An e-mail to a customer, in the importer's name: { to, subject, text, html, attachments }. It is sent as MAIL_FROM
// (else as the importer's own address), with replies pointed at the importer's address, who also gets a hidden copy.
// MAIL_FROM is an address on a domain verified in Resend; replies go to the address customers write to (CONTACT_EMAIL).
// Gives { ok, sender, spare } ("spare" is true when that second try was the one that left) or { ok: false }.
export const senderOf = (env) => (/<([^>\s]+)>/.exec(env.MAIL_FROM || '') || [])[1] || env.ADMIN_EMAIL || env.FORM_TO || '';
export async function mailCustomer(env, { to, subject, text, html = '', attachments = [] }, alone = false) {
  if (!env.RESEND_API_KEY) return { ok: false };
  const admin = env.ADMIN_EMAIL || env.FORM_TO, wanted = env.MAIL_FROM || `Tcustom <${admin}>`;
  // "alone": a trial for the importer, with no hidden copy
  const sent = await sendFrom(env, wanted, { to: [to], ...(alone ? {} : { bcc: [admin] }), reply_to: env.CONTACT_EMAIL || admin, subject, text, ...(html ? { html } : {}), ...(attachments.length ? { attachments } : {}) });
  return sent.ok ? { ok: true, sender: sent.sender, spare: sent.spare } : { ok: false };
}

export async function mailAdmin(env, subject, text, attachments = []) {
  if (!env.RESEND_API_KEY) return false;
  if (!attachments.length) return post(env, { subject, text });
  // a message that fails with its attachment is sent again without it: the text alone still has to arrive
  return (await post(env, { subject, text, attachments })) || post(env, { subject, text });
}

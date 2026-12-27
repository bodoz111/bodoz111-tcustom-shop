// The production partner's whole catalogue, read into the shop. The shop sells every product the partner makes in
// Europe that takes a design in a print area; this is where they are found.
// The list of products comes in one call. What each one is in Europe (which variants, at what price, where it prints)
// takes a call of its own, so the products are read a few at a time: no reading outlasts a page's time, and the calls
// stay under what the partner allows in a minute. A product's heavier data (print areas, size guide) is read later,
// only for the products the shop will sell.
import { clean } from '../admin/util.js';
import { printful, summary } from './printful.js';
import { keep, kept } from './store.js';

// How a product takes a design: "print" in a print area the site can place a design in, "sewn" embroidered, "cut"
// cut and sewn (or knitted) from cloth printed all over, "other" anything else (engraving, no technique said).
const PRINTED = new Set(['DTG', 'DTFILM', 'SUBLIMATION', 'UV', 'DIGITAL']);
export function kindOf(techniques) {
  const keys = (techniques || []).map((t) => String(t).toUpperCase());
  if (keys.some((k) => /CUT|KNIT/.test(k))) return 'cut';
  if (keys.some((k) => PRINTED.has(k))) return 'print';
  if (keys.some((k) => /EMBROID/.test(k))) return 'sewn';
  return 'other';
}
const now = () => new Date().toISOString();
const TRIES = 3;

// Step one: every product of the catalogue by name, and the partner's categories. { ok, n, error }
// Every product is then read again (step two): prices and what is made in Europe change. What was known about a
// product stays until its new reading replaces it.
export async function listCatalog(env) {
  // the partner's documentation shows the whole list in one answer; should it come in pages, they are all read, and a
  // list that did not come whole changes nothing
  const all = new Map();
  for (let page = 0; page < 40; page++) {
    const got = await printful(env, `/products${all.size ? `?offset=${all.size}` : ''}`);
    if (!got.ok || !Array.isArray(got.result)) return { ok: false, n: 0, error: got.error || 'Printful a răspuns fără lista de produse.' };
    const before = all.size, total = Number(got.paging?.total) || 0;
    for (const p of got.result) if (Number.isInteger(p?.id)) all.set(p.id, p);
    if (all.size === before || all.size >= total) break;
  }
  if (!all.size) return { ok: false, n: 0, error: 'Printful a răspuns cu o listă goală de produse.' };
  const at = now(), put = env.DB.prepare(`INSERT INTO bases (pf, title, brand, model, type, category, kind, techniques, image, gone, listed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(pf) DO UPDATE SET title = excluded.title, brand = excluded.brand, model = excluded.model, type = excluded.type, category = excluded.category, kind = excluded.kind, techniques = excluded.techniques, image = excluded.image, gone = excluded.gone, listed_at = excluded.listed_at, read_at = NULL, tries = 0, error = NULL`);
  const rows = [...all.values()].map((p) => {
    const keys = (p.techniques || []).map((t) => clean(t?.key, 20)).filter(Boolean);
    return put.bind(p.id, clean(p.title, 120), clean(p.brand, 40), clean(p.model, 80), clean(p.type_name || p.type, 60), Number(p.main_category_id) || 0, kindOf(keys), keys.join(','), clean(p.image, 300), p.is_discontinued ? 1 : 0, at);
  });
  for (let i = 0; i < rows.length; i += 40) await env.DB.batch(rows.slice(i, i + 40));
  // a product the partner no longer lists is no longer one the shop can sell
  await env.DB.prepare(`UPDATE bases SET gone = 1 WHERE listed_at < ?`).bind(at).run();
  const cats = await printful(env, '/categories'), list = cats.ok ? (Array.isArray(cats.result) ? cats.result : cats.result?.categories || []) : [];
  const cat = env.DB.prepare(`INSERT INTO base_categories (id, parent, title) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET parent = excluded.parent, title = excluded.title`);
  const named = list.filter((c) => Number.isInteger(c?.id)).map((c) => cat.bind(c.id, Number(c.parent_id) || 0, clean(c.title, 80)));
  for (let i = 0; i < named.length; i += 40) await env.DB.batch(named.slice(i, i + 40));
  await keep(env, 'catalog', { on: true, listed: rows.length, at, error: cats.ok ? '' : `Categoriile nu au putut fi citite: ${cats.error}` });
  return { ok: true, n: rows.length, error: '' };
}

// Step two, a few products at a time: what each product is in Europe. Returns { left } products still unread.
// "ms" is how long this reading may last, "most" how many products it may read (the partner allows 120 calls a minute).
// A product the partner does not answer for is tried again after the others, three times in all, and then marked
// with what went wrong: one product cannot stop the reading, and a moment's fault does not lose a product.
export async function readCatalog(env, ms = 6000, most = 12) {
  const until = Date.now() + ms;
  for (let done = 0; done < most && Date.now() < until; done++) {
    const row = await env.DB.prepare(`SELECT pf, tries FROM bases WHERE gone = 0 AND read_at IS NULL ORDER BY tries, pf LIMIT 1`).first();
    if (!row) break;
    const got = await printful(env, `/products/${row.pf}`, { wait: 20000 });
    // too many calls in this minute: the next reading carries on
    if (!got.ok && got.status === 429) break;
    if (!got.ok || !got.result?.product) {
      // "not found" will not change by asking again; anything else may
      const last = got.status === 404 || Number(row.tries) + 1 >= TRIES;
      await env.DB.prepare(`UPDATE bases SET tries = tries + 1, error = ?, read_at = ?, europe = CASE WHEN ? THEN 0 ELSE europe END WHERE pf = ?`).bind(clean(got.error || 'răspuns fără produs', 200), last ? now() : null, last ? 1 : 0, row.pf).run();
      continue;
    }
    const s = summary(got.result), mine = s.variants, uniq = (list) => [...new Set(list.filter(Boolean))];
    await env.DB.prepare(`UPDATE bases SET europe = ?, low = ?, read_at = ?, error = NULL, data = ? WHERE pf = ?`).bind(mine.length, mine.length ? Math.min(...mine.map((v) => v.p)) : null, now(),
      JSON.stringify({ all: s.all, away: s.out.length, files: s.files, colours: uniq(mine.map((v) => v.c)).slice(0, 80), sizes: uniq(mine.map((v) => v.s)).slice(0, 60) }), row.pf).run();
  }
  const left = Number(await env.DB.prepare(`SELECT COUNT(*) AS n FROM bases WHERE gone = 0 AND read_at IS NULL`).first('n')) || 0;
  if (!left) await keep(env, 'catalog', { ...(await kept(env, 'catalog', {})), on: false, read: now() });
  return { left };
}

// What the catalogue holds, for the admin: how far the reading is, and the products made in Europe counted by the
// partner's category, by how they take a design, and (those with a print area) by the partner's type of product.
// The products themselves are read a category at a time (catalogRows): the page never carries the whole catalogue.
export async function catalogSeen(env) {
  const state = await kept(env, 'catalog', null);
  const total = await env.DB.prepare(`SELECT COUNT(*) AS n, SUM(read_at IS NOT NULL) AS read, SUM(europe > 0) AS europe, SUM(europe > 0 AND kind = 'print') AS print, SUM(europe > 0 AND kind = 'sewn') AS sewn, SUM(europe > 0 AND kind = 'cut') AS cut, SUM(europe > 0 AND kind = 'other') AS other, SUM(read_at IS NOT NULL AND error IS NOT NULL) AS failed FROM bases WHERE gone = 0`).first();
  const { results: cats } = await env.DB.prepare(`SELECT id, parent, title FROM base_categories`).all();
  const { results: groups } = await env.DB.prepare(`SELECT category, kind, COUNT(*) AS n FROM bases WHERE gone = 0 AND europe > 0 GROUP BY category, kind`).all();
  const { results: types } = await env.DB.prepare(`SELECT type, COUNT(*) AS n FROM bases WHERE gone = 0 AND europe > 0 AND kind = 'print' GROUP BY type ORDER BY n DESC, type`).all();
  return { state, total: total || {}, cats, groups, types };
}

// The products made in Europe of one of the partner's categories
export async function catalogRows(env, category) {
  const { results } = await env.DB.prepare(`SELECT pf, title, type, category, kind, techniques, europe, low, data FROM bases WHERE gone = 0 AND europe > 0 AND category = ? ORDER BY title LIMIT 400`).bind(Number(category) || 0).all();
  return results;
}

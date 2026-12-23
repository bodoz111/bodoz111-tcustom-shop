// What the merch shop keeps in the database: its settings (in "meta", under keys that start with "merch-"), Printful's
// catalogue products as last read (merch_catalog), and later its own products and orders.
import { now } from '../admin/util.js';

export async function kept(env, key, otherwise = null) {
  try { const raw = await env.DB.prepare(`SELECT value FROM meta WHERE key = ?`).bind(`merch-${key}`).first('value'); return raw === null || raw === undefined ? otherwise : JSON.parse(raw); } catch { return otherwise; }
}
// Where the shop delivers: 'ro' (Romania alone, the way it starts) or 'ue' (the whole Union), as the importer set it
export const deliversTo = async (env) => (await kept(env, 'tari', null)) || env.SHOP_DELIVERS_TO || 'ro';
export const keep = (env, key, value) => env.DB.prepare(`INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(`merch-${key}`, JSON.stringify(value)).run();

// Printful's catalogue products as last read: { <id>: { at, product } }
export async function catalogKept(env) {
  const rows = (await env.DB.prepare(`SELECT id, at, data FROM merch_catalog`).all()).results;
  return Object.fromEntries(rows.map((r) => [r.id, { at: r.at, product: JSON.parse(r.data) }]));
}
export const keepCatalog = (env, product) => env.DB.prepare(`INSERT INTO merch_catalog (id, at, data) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET at = excluded.at, data = excluded.data`).bind(product.id, now(), JSON.stringify(product)).run();
// a catalogue product whose description alone was written again: the day it was read stays
export const keepAbout = (env, product) => env.DB.prepare(`UPDATE merch_catalog SET data = ? WHERE id = ?`).bind(JSON.stringify(product), product.id).run();
// one catalogue product as last read, or null
export const catalogOne = async (env, id) => { const raw = await env.DB.prepare(`SELECT data FROM merch_catalog WHERE id = ?`).bind(id).first('data'); return raw ? JSON.parse(raw) : null; };

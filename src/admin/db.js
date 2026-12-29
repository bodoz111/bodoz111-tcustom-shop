// The site's tables in Cloudflare D1 (binding DB), made on first use.
const SCHEMA = [
  // signing in to the admin (src/admin/auth.js): one-time links, sessions, wrong passwords, and what was changed
  `CREATE TABLE IF NOT EXISTS logins (hash TEXT PRIMARY KEY, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT, ip TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, offer_id TEXT, at TEXT NOT NULL, what TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS tries (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, ip TEXT NOT NULL, ok INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  // the shop (src/merch/): the maker's catalogue products as last read, the shop's own products and its orders
  `CREATE TABLE IF NOT EXISTS merch_catalog (id INTEGER PRIMARY KEY, at TEXT NOT NULL, data TEXT NOT NULL)`,
  // the partner's whole catalogue (src/merch/catalog.js): a row for each of its products, and its categories
  `CREATE TABLE IF NOT EXISTS bases (pf INTEGER PRIMARY KEY, title TEXT NOT NULL, brand TEXT, model TEXT, type TEXT, category INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'other', techniques TEXT, image TEXT,
gone INTEGER NOT NULL DEFAULT 0, europe INTEGER, low INTEGER, listed_at TEXT NOT NULL, read_at TEXT, tries INTEGER NOT NULL DEFAULT 0, error TEXT, data TEXT)`,
  `CREATE TABLE IF NOT EXISTS base_categories (id INTEGER PRIMARY KEY, parent INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL)`,
  // what the shop sells of that catalogue (src/merch/wares.js), and each product with each design on it, with the
  // pictures the partner made of it (src/merch/looks.js)
  `CREATE TABLE IF NOT EXISTS wares (pf INTEGER PRIMARY KEY, section TEXT NOT NULL DEFAULT '', places TEXT, sold INTEGER NOT NULL DEFAULT 0, rank INTEGER NOT NULL DEFAULT 9999, single INTEGER NOT NULL DEFAULT 0, read_at TEXT, error TEXT)`,
  `CREATE TABLE IF NOT EXISTS looks (pf INTEGER NOT NULL, design TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'todo', rank INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, error TEXT, at TEXT, data TEXT, PRIMARY KEY (pf, design))`,
  `CREATE INDEX IF NOT EXISTS looks_turn ON looks (state, rank)`,
  // what a card says of a partner's product: by colour, its least and greatest cost and its sizes (src/merch/sold.js)
  `CREATE TABLE IF NOT EXISTS ware_facts (pf INTEGER PRIMARY KEY, at TEXT NOT NULL, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS merch_products (key TEXT PRIMARY KEY, at TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1, data TEXT NOT NULL)`,
  // the variants of a catalogue product that are out of stock in Europe now, as a JSON list (src/merch/stock.js)
  `CREATE TABLE IF NOT EXISTS merch_stock (pf INTEGER PRIMARY KEY, at TEXT NOT NULL, out TEXT NOT NULL DEFAULT '[]')`,
  // what the maker asks to carry one piece of a catalogue product to Romania, in euro cents without VAT, and to the
  // other countries as JSON (src/merch/carry.js)
  `CREATE TABLE IF NOT EXISTS merch_carry (pf INTEGER PRIMARY KEY, at TEXT NOT NULL, net INTEGER NOT NULL, rest TEXT NOT NULL DEFAULT '{}')`,
  // the shop's discount codes (src/merch/codes.js): "pct" so many per cent off, "cost" the maker's price plus so many
  // per cent; good between two days or, the days left empty, with no end; switched off, never deleted
  `CREATE TABLE IF NOT EXISTS merch_codes (code TEXT PRIMARY KEY, at TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, active INTEGER NOT NULL DEFAULT 1, from_day TEXT NOT NULL DEFAULT '', until_day TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', client_id TEXT NOT NULL DEFAULT '')`,
  // a buyer's statement that he withdraws from a contract, made through the shop's withdrawal function
  `CREATE TABLE IF NOT EXISTS merch_withdrawals (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, order_id INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, what TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT 'en', matched INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS merch_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, status TEXT NOT NULL, session TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', total INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL DEFAULT '{}')`,
  // the site's own count of visits (src/admin/stats.js): one row per day, kind (page, source, landing, campaign, shop event) and key
  `CREATE TABLE IF NOT EXISTS stats (day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind, key))`,
  // The door of the site while it is closed (src/gate.js): the people let in, each with a user and the salted hash of
  // the key his browser makes of the password; their sessions; and the wrong passwords, so that they can be rationed.
  `CREATE TABLE IF NOT EXISTS gate_users (user TEXT PRIMARY KEY, salt TEXT NOT NULL, verifier TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, last_at TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS gate_sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS gate_tries (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, ip TEXT NOT NULL, ok INTEGER NOT NULL)`,
];

// The tables are made once for each database this Worker meets (in tests, one for each test).
const done = new WeakSet();
export async function prepare(env) {
  if (!env.DB) throw new Error('the D1 binding DB is missing');
  if (done.has(env.DB)) return;
  await env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)));
  done.add(env.DB);
}
// What was done in the admin, for the record
export const log = (env, what, detail = '') => env.DB.prepare(`INSERT INTO events (offer_id, at, what, detail) VALUES (NULL, ?, ?, ?)`).bind(new Date().toISOString(), what, detail).run();

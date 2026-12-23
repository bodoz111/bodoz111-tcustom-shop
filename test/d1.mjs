// A stand-in for Cloudflare D1 in tests, on Node's own SQLite: prepare().bind().first()/all()/run() and batch(),
// with the same answers the admin's code reads (first() gives a row or null, run() gives meta.changes).
import { DatabaseSync } from 'node:sqlite';

export function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const statement = (sql, args = []) => ({
    bind: (...values) => {
      for (const v of values) if (v === undefined || (typeof v === 'object' && v !== null)) throw new TypeError(`D1 cannot bind ${typeof v}: ${sql}`);
      return statement(sql, values);
    },
    first: async (column) => { const row = db.prepare(sql).get(...args); return row === undefined ? null : column ? row[column] : { ...row }; },
    all: async () => ({ success: true, results: db.prepare(sql).all(...args).map((row) => ({ ...row })) }),
    run: async () => { const r = db.prepare(sql).run(...args); return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
  });
  return {
    prepare: (sql) => statement(sql),
    // all or nothing, as on D1
    batch: async (list) => {
      db.exec('BEGIN');
      try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    raw: db,
  };
}

// Piste & Podium – version Cloudflare Workers.
// Sert l'API (/api/*) ; tout le reste est servi par les fichiers statiques du dossier public/.
// Les données de chaque club (et de chaque page publique) vivent dans un Durable Object SQLite :
// les requêtes d'un même club sont traitées une par une, ce qui garantit une synchronisation fiable.

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ALPHA[b % ALPHA.length]).join('');
const same = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const PID = /^[a-z0-9]{12}$/, CID = /^[a-z0-9]{6}$/;
const call = async (env, name, body) => {
  const r = await env.STORE.get(env.STORE.idFromName(name)).fetch('https://store/', { method: 'POST', body: JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const act = url.pathname.split('/').pop();

    // Page publique : lecture seule, sans compte
    if (act === 'pub' && req.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      if (!PID.test(id)) return J({ error: 'introuvable' }, 404);
      const r = await call(env, 'pub:' + id, { op: 'pubget' });
      return J(r.data, r.status);
    }
    if (req.method !== 'POST') return J({ error: 'POST uniquement' }, 405);
    const b = await req.json().catch(() => ({}));

    if (act === 'create') {
      const name = String(b.name || '').trim().slice(0, 80);
      if (!name) return J({ error: 'nom requis' }, 400);
      for (let i = 0; i < 5; i++) {
        const id = rnd(6), r = await call(env, 'club:' + id, { op: 'create', name, edit: rnd(10), view: rnd(10) });
        if (r.data.ok) return J({ id, edit: r.data.edit, view: r.data.view });
      }
      return J({ error: 'réessayez' }, 409);
    }

    const id = String(b.club || ''), code = String(b.code || '');
    if (!CID.test(id)) return J({ error: 'club' }, 404);

    if (act === 'sync') {
      const changes = Array.isArray(b.changes) ? b.changes.slice(0, 3000) : [];
      const r = await call(env, 'club:' + id, { op: 'sync', code, since: +b.since || 0, changes });
      return J(r.data, r.status);
    }

    if (act === 'publish' || act === 'unpublish') {
      const a = await call(env, 'club:' + id, { op: 'role', code });
      if (a.status !== 200) return J(a.data, a.status);
      if (a.data.role !== 'edit') return J({ error: 'droits insuffisants' }, 403);
      let pid = PID.test(String(b.pid || '')) ? String(b.pid) : null;
      if (act === 'unpublish') { if (pid) await call(env, 'pub:' + pid, { op: 'pubdel', club: id }); return J({ ok: true }); }
      if (!b.data || JSON.stringify(b.data).length > 400000) return J({ error: 'données trop volumineuses' }, 413);
      for (let i = 0; i < 3; i++) {
        const p = pid || rnd(12), r = await call(env, 'pub:' + p, { op: 'pubput', club: id, data: b.data });
        if (r.data.ok) return J({ pid: p });
        pid = null;
      }
      return J({ error: 'réessayez' }, 409);
    }
    return J({ error: 'inconnu' }, 404);
  }
};

export class Store {
  constructor(state) {
    this.st = state.storage; this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS recs(k TEXT PRIMARY KEY, t REAL, v TEXT, d INTEGER, s INTEGER)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS recs_s ON recs(s)');
  }
  get(k) { const r = this.sql.exec('SELECT v FROM meta WHERE k=?', k).toArray(); return r.length ? JSON.parse(r[0].v) : null; }
  put(k, v) { this.sql.exec('INSERT OR REPLACE INTO meta(k, v) VALUES(?, ?)', k, JSON.stringify(v)); }
  async fetch(req) {
    const b = await req.json();
    switch (b.op) {
      case 'create': {
        if (this.get('club')) return J({ ok: false });
        this.put('club', { name: b.name, edit: b.edit, view: b.view, seq: 0 });
        return J({ ok: true, edit: b.edit, view: b.view });
      }
      case 'role': case 'sync': {
        const c = this.get('club'); if (!c) return J({ error: 'club introuvable' }, 404);
        const role = same(b.code, c.edit) ? 'edit' : same(b.code, c.view) ? 'view' : null;
        if (!role) return J({ error: 'code invalide' }, 403);
        if (b.op === 'role') return J({ role });
        if (role === 'edit' && b.changes.length) {
          this.st.transactionSync(() => {
            for (const ch of b.changes) {
              if (!ch || typeof ch.k !== 'string' || ch.k.length > 200 || !(+ch.t > 0)) continue;
              const cur = this.sql.exec('SELECT t FROM recs WHERE k=?', ch.k).toArray()[0];
              if (!cur || ch.t > cur.t) {
                c.seq++;
                this.sql.exec('INSERT OR REPLACE INTO recs(k, t, v, d, s) VALUES(?, ?, ?, ?, ?)', ch.k, +ch.t, ch.d ? null : JSON.stringify(ch.v ?? null), ch.d ? 1 : 0, c.seq);
              }
            }
            this.put('club', c);
          });
        }
        const recs = {};
        for (const r of this.sql.exec('SELECT k, t, v, d, s FROM recs WHERE s > ?', b.since || 0)) recs[r.k] = { t: r.t, v: r.v == null ? null : JSON.parse(r.v), d: r.d, s: r.s };
        return J({ role, name: c.name, seq: c.seq, now: Date.now(), recs, codes: role === 'edit' ? { edit: c.edit, view: c.view } : null });
      }
      case 'pubget': { const d = this.get('pub'); return d ? J(d.data) : J({ error: 'introuvable' }, 404); }
      case 'pubput': { const d = this.get('pub'); if (d && d.club !== b.club) return J({ ok: false }); this.put('pub', { club: b.club, data: b.data }); return J({ ok: true }); }
      case 'pubdel': { const d = this.get('pub'); if (d && d.club === b.club) this.sql.exec('DELETE FROM meta WHERE k=?', 'pub'); return J({ ok: true }); }
    }
    return J({ error: 'op' }, 400);
  }
}

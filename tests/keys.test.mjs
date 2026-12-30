// Uji keys.js dengan SQLite bawaan Node sebagai pengganti D1. Jalankan: node --no-warnings tests/keys.test.mjs
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { keysApi, authKey, takeUse, totp, b32enc } from '../src/keys.js';

const sql = new DatabaseSync(':memory:');   // tabel dibuat sendiri oleh ensure()
const mk = (q) => { const st = { get: (...x) => sql.prepare(q).get(...x), all: (...x) => sql.prepare(q).all(...x), run: (...x) => sql.prepare(q).run(...x) }; let a = []; const o = { bind: (...x) => { a = x; return o; }, first: () => st.get(...a) ?? null, all: () => ({ results: [...st.all(...a)].map((r) => ({ ...r })) }), run: () => ({ meta: { changes: st.run(...a).changes } }) }; return o; };
const DB = { prepare: mk, batch: async (xs) => xs.map((x) => x.run()) };
const SECRET = b32enc(new Uint8Array(20).fill(7));
let old = [{ id: 'oldk0001', name: 'lama', hash: '', created: 1 }], done = null;
const env = { DB, OWNER_PHRASE: 'frasa-rahasia-panjang', OWNER_TOTP: SECRET, OWNER_WA: '62812', USAGE: { get: async (k) => (k === 'apikeys' ? old : done), put: async (k, v) => { done = v; } } };
let n = 0;
const call = async (body, { ip = '1.1.1.1', token } = {}) => { const r = await keysApi(new Request('https://x/api/k', { method: 'POST', headers: { 'cf-connecting-ip': ip, ...(token ? { 'x-otoken': token } : {}) }, body: JSON.stringify(body) }), env); return { s: r.status, ...(await r.json()) }; };
const code6 = async () => totp(SECRET, Math.floor(Date.now() / 30000));

// TOTP: vektor uji RFC 6238 (T=59 -> 287082)
assert.equal(await totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082');

// Key baru: gratis, maksimal 2 per jaringan
const a = await call({ action: 'create', name: 'A' }); assert.equal(a.s, 200); assert.match(a.key, /^airif_[0-9a-f]{64}$/); assert.equal(a.info.tier, 'free'); assert.equal(a.info.limit, 20);
const b = await call({ action: 'create', name: 'B' }); assert.equal(b.s, 200);
assert.equal((await call({ action: 'create' })).s, 429);
assert.equal((await call({ action: 'create' }, { ip: '2.2.2.2' })).s, 200);
assert.equal(sql.prepare('SELECT count(*) c FROM keys WHERE hash=?').get(a.key).c, 0);   // key utuh tidak disimpan

// Paket free: model kecil saja; pemakaian dibatasi tanpa balapan
const fa = await authKey(env, a.key); assert.ok(fa.allow.has('groq-gpt-oss-20b') && !fa.allow.has('gemini'));
assert.equal(await takeUse(env, fa.id, 2), true); assert.equal(await takeUse(env, fa.id, 2), true); assert.equal(await takeUse(env, fa.id, 2), false);
assert.equal((await call({ action: 'info', keys: [a.key, 'salah'] })).keys[1], null);

// Owner: frasa salah, tanpa token, kunci setelah 5 kali salah
assert.equal((await call({ action: 'o_keys' })).s, 401);
for (let i = 0; i < 5; i++) assert.equal((await call({ action: 'owner_login', phrase: 'salah', code: '000000' }, { ip: '9.9.9.9' })).s, 401);
assert.equal((await call({ action: 'owner_login', phrase: env.OWNER_PHRASE, code: await code6() }, { ip: '9.9.9.9' })).s, 429);
assert.equal((await call({ action: 'owner_login', phrase: env.OWNER_PHRASE, code: '123456' }, { ip: '8.8.8.8' })).s, 401);   // frasa benar, kode 2FA salah
assert.equal((await call({ action: 'tiers' })).totp, true);
const lg = await call({ action: 'owner_login', phrase: '  ' + env.OWNER_PHRASE + ' ', code: await code6() }, { ip: '8.8.8.8' });   // spasi di ujung diabaikan
 assert.equal(lg.s, 200); assert.equal(lg.totpSetup, null);
const T = lg.token;
assert.equal((await call({ action: 'o_keys' }, { token: 'x.y' })).s, 401);
// Key lama dari KV ikut pindah sebagai Ultra
const ks = (await call({ action: 'o_keys' }, { token: T })).keys; assert.equal(ks.find((k) => k.id === 'oldk0001').tier, 'ultra');

// Kode redeem: acak, hanya hash disimpan, sekali pakai
assert.equal((await call({ action: 'o_code_new', tier: 'pro' })).s, 401);
const cn = await call({ action: 'o_code_new', tier: 'pro', count: 2, note: 'Budi' }, { token: T }); assert.match(cn.codes[0], /^AIRIF(-[A-Z2-9]{4}){5}$/);
assert.equal(sql.prepare('SELECT count(*) c FROM codes WHERE hash LIKE ?').get('%' + cn.codes[0].slice(-4) + '%').c, 0);
// tebak salah berkali-kali: terkunci walau lalu pakai kode benar
const d = await call({ action: 'create' }, { ip: '7.7.7.8' });
for (let i = 0; i < 5; i++) assert.equal((await call({ action: 'redeem', key: d.key, code: 'AIRIF-AAAA-AAAA-AAAA-AAAA-AAAA' }, { ip: '7.7.7.7' })).s, 400);
assert.equal((await call({ action: 'redeem', key: a.key, code: cn.codes[0] }, { ip: '7.7.7.7' })).s, 429);
const ok = await call({ action: 'redeem', key: a.key, code: cn.codes[0].toLowerCase() }, { ip: '6.6.6.6' }); assert.equal(ok.s, 200); assert.equal(ok.tier, 'pro');
assert.equal((await authKey(env, a.key)).limit, 150);
assert.equal((await call({ action: 'redeem', key: a.key, code: 'AIRIF-AAAA-AAAA-AAAA-AAAA-AAAA' }, { ip: '6.6.6.6' })).s, 400);   // salah -> pesan seragam

// Pindah premium: jeda 24 jam, key lama dicabut, maksimal 2 kali, lalu terkunci
const p1 = await call({ action: 'redeem', key: b.key, code: cn.codes[0] }, { ip: '5.5.5.5' }); assert.equal(p1.pending, true);
assert.equal((await call({ action: 'info', keys: [a.key] })).keys[0].move > Date.now(), true);   // pemilik lama melihat peringatan
assert.equal((await call({ action: 'redeem', key: b.key, code: cn.codes[0] }, { ip: '5.5.5.5' })).pending, true);
sql.prepare('UPDATE codes SET pending_at=pending_at-90000000').run();
const mv = await call({ action: 'redeem', key: b.key, code: cn.codes[0] }, { ip: '5.5.5.5' }); assert.equal(mv.moved, true);
assert.equal(await authKey(env, a.key), null); assert.equal((await authKey(env, b.key)).tier, 'pro');
const c2 = await call({ action: 'o_code_new', tier: 'max' }, { token: T }); // key baru untuk pindah ke-2 dan ke-3
const x = await call({ action: 'create' }, { ip: '4.4.4.4' }), y = await call({ action: 'create' }, { ip: '3.3.3.3' }), z = await call({ action: 'create' }, { ip: '3.3.3.4' });
assert.equal((await call({ action: 'redeem', key: x.key, code: c2.codes[0] }, { ip: '4.4.4.4' })).tier, 'max');
for (const [from, to] of [[x, y], [y, z]]) { await call({ action: 'redeem', key: to.key, code: c2.codes[0] }, { ip: '2.1.1.1' }); sql.prepare('UPDATE codes SET pending_at=pending_at-90000000').run(); assert.equal((await call({ action: 'redeem', key: to.key, code: c2.codes[0] }, { ip: '2.1.1.1' })).moved, true); }
const w = await call({ action: 'create' }, { ip: '3.3.3.5' });
assert.equal((await call({ action: 'redeem', key: w.key, code: c2.codes[0] }, { ip: '2.1.1.2' })).s, 403);   // sudah 2 kali pindah
// Pemilik lama bisa membatalkan permintaan pindah
const c3 = await call({ action: 'o_code_new', tier: 'pro' }, { token: T }); const q = await call({ action: 'create' }, { ip: '1.2.3.4' }), r = await call({ action: 'create' }, { ip: '1.2.3.5' });
await call({ action: 'redeem', key: q.key, code: c3.codes[0] }, { ip: '1.2.3.4' }); await call({ action: 'redeem', key: r.key, code: c3.codes[0] }, { ip: '1.2.3.5' });
await call({ action: 'cancel_move', key: q.key }); assert.equal((await call({ action: 'info', keys: [q.key] })).keys[0].move, null);

// Paket habis jadi free; kode kedaluwarsa ditolak; kode dicabut ditolak
sql.prepare("UPDATE keys SET tier_until=1 WHERE id=?").run(fa.id.replace(fa.id, (await authKey(env, b.key)).id));
assert.equal((await authKey(env, b.key)).tier, 'free');
const c4 = await call({ action: 'o_code_new', tier: 'pro', expDays: 1 }, { token: T }); sql.prepare('UPDATE codes SET expires=1 WHERE hint=?').run(c4.codes[0].slice(-4).replace(/-/g, ''));
assert.equal((await call({ action: 'redeem', key: w.key, code: c4.codes[0] }, { ip: '0.1.1.1' })).s, 400);
const c5 = await call({ action: 'o_code_new', tier: 'pro' }, { token: T }); const id5 = sql.prepare('SELECT id FROM codes WHERE hint=?').get(c5.codes[0].slice(-4)).id;
await call({ action: 'o_code_revoke', id: id5 }, { token: T }); assert.equal((await call({ action: 'redeem', key: w.key, code: c5.codes[0] }, { ip: '0.1.1.2' })).s, 400);
assert.ok((await call({ action: 'o_audit' }, { token: T })).audit.length > 3);
console.log('semua uji lolos');

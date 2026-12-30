// Airif API key: paket (tier), kode redeem, statistik, dan akses owner. Data di D1 (binding DB).
// Key dan kode redeem tidak pernah disimpan utuh, hanya hash SHA-256.
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const same = (a, b) => {   // perbandingan waktu-tetap
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};
const out = (status, o) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const DAY = 864e5, WIN = 4 * 3600e3;
const win = () => Math.floor(Date.now() / WIN);   // jendela 4 jam, sama dengan jatah chat

// Skema D1. Dibuat otomatis saat pertama dipakai (CREATE ... IF NOT EXISTS), jadi tidak ada langkah manual.
// keys.tier_until NULL = tanpa kedaluwarsa; codes.status = new | used | revoked.
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS keys ( id TEXT PRIMARY KEY, name TEXT, hash TEXT UNIQUE NOT NULL, hint TEXT, tier TEXT NOT NULL DEFAULT 'free', tier_until INTEGER, created INTEGER, ip_hash TEXT, revoked INTEGER NOT NULL DEFAULT 0, code_id TEXT )`,
  `CREATE INDEX IF NOT EXISTS keys_ip ON keys(ip_hash, revoked)`,
  `CREATE TABLE IF NOT EXISTS codes ( id TEXT PRIMARY KEY, hash TEXT UNIQUE NOT NULL, hint TEXT, tier TEXT NOT NULL, days INTEGER NOT NULL, note TEXT, created INTEGER, expires INTEGER, status TEXT NOT NULL DEFAULT 'new', key_id TEXT, used_at INTEGER, moves INTEGER NOT NULL DEFAULT 0, pending_key TEXT, pending_at INTEGER )`,
  `CREATE TABLE IF NOT EXISTS usage (key_id TEXT, win INTEGER, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (key_id, win))`,
  `CREATE TABLE IF NOT EXISTS attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, until INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, who TEXT, action TEXT, detail TEXT)`,
];
let ready;
const ensure = (env) => (ready ||= env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q))).catch((e) => { ready = null; throw e; }));

const FREE = ['groq-gpt-oss-20b', 'plugsky-micro', 'mixlayer-qwen'];
const PRO = [...FREE, 'groq-gpt-oss', 'openrouter-free', 'zai-glm-4.7-flash', 'pollinations-gpt-oss'];
const MAX = [...PRO, 'gemini', 'or-intellect-4', 'zai-glm-4.6v-flash'];
// Satu tempat untuk harga, limit per key per 4 jam, dan model yang boleh dipakai (null = semua).
export const TIERS = {
  free: { name: 'Free', price: 0, limit: 20, days: 0, models: FREE },
  pro: { name: 'Pro', price: 15000, limit: 150, days: 30, models: PRO },
  max: { name: 'Max', price: 50000, limit: 500, days: 30, models: MAX },
  ultra: { name: 'Ultra', price: 100000, limit: 1500, days: 30, models: null },
};
const eff = (k) => (TIERS[k.tier] && (k.tier === 'free' || !k.tier_until || k.tier_until > Date.now()) ? k.tier : 'free');

// ---------- TOTP (kode 6 digit authenticator) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const b32enc = (u8) => { let bits = '', o = ''; for (const x of u8) bits += x.toString(2).padStart(8, '0'); for (let i = 0; i + 5 <= bits.length; i += 5) o += B32[parseInt(bits.slice(i, i + 5), 2)]; return o; };
const b32dec = (s) => { let bits = ''; for (const c of s.toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const o = []; for (let i = 0; i + 8 <= bits.length; i += 8) o.push(parseInt(bits.slice(i, i + 8), 2)); return new Uint8Array(o); };
export async function totp(secret, step) {
  const k = await crypto.subtle.importKey('raw', b32dec(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const m = new Uint8Array(8); new DataView(m.buffer).setUint32(4, step);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, m)), o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
}
const totpOk = async (secret, code) => { const s = Math.floor(Date.now() / 30000); for (const d of [-1, 0, 1]) if (same(await totp(secret, s + d), String(code || '').trim())) return true; return false; };

// ---------- Pembatas percobaan: 5 salah gratis, lalu kunci 15 menit yang berlipat (maks 24 jam) ----------
async function lockedFor(env, k) {
  const r = await env.DB.prepare('SELECT until FROM attempts WHERE k=?').bind(k).first();
  return r && r.until > Date.now() ? Math.ceil((r.until - Date.now()) / 60000) : 0;
}
async function addFail(env, k) {
  const now = Date.now();
  const r = await env.DB.prepare('INSERT INTO attempts(k,n,ts) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN ts<? THEN 1 ELSE n+1 END, ts=? RETURNING n').bind(k, now, now - DAY, now).first();
  if (r.n >= 5) await env.DB.prepare('UPDATE attempts SET until=? WHERE k=?').bind(now + Math.min(15 * 60e3 * 2 ** (r.n - 5), DAY), k).run();
}
const clearFails = (env, k) => env.DB.prepare('DELETE FROM attempts WHERE k=?').bind(k).run();
const log = (env, who, action, detail) => env.DB.prepare('INSERT INTO audit(ts,who,action,detail) VALUES(?,?,?,?)').bind(Date.now(), who, action, String(detail || '').slice(0, 300)).run();

// ---------- Token sesi owner (12 jam), ikut batal kalau frasa atau kunci 2FA diganti ----------
async function sign(env, exp) {
  const k = await crypto.subtle.importKey('raw', enc.encode(`otoken:${env.OWNER_PHRASE}:${env.OWNER_TOTP || ''}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(String(exp))));
}
async function ownerOk(request, env) {
  if (!env.OWNER_PHRASE) return false;
  const [exp, sig] = (request.headers.get('x-otoken') || '').split('.');
  return Number(exp) > Date.now() && same(sig, await sign(env, exp));
}

// ---------- Key ----------
const byKey = async (env, key) => (key ? env.DB.prepare('SELECT * FROM keys WHERE hash=? AND revoked=0').bind(await sha(String(key).trim())).first() : null);

export async function authKey(env, bearer) {   // dipakai /v1/*: kembalikan paket key atau null
  await ensure(env);
  let k = await byKey(env, bearer);
  if (!k && env.USAGE && !(await env.USAGE.get('apikeys_done'))) { await migrateOld(env); k = await byKey(env, bearer); }   // key lama langsung tetap jalan
  if (!k) return null;
  const t = TIERS[eff(k)];
  return { id: k.id, tier: eff(k), limit: t.limit, allow: t.models && new Set(t.models) };
}
export async function takeUse(env, id, limit) {   // true kalau masih ada jatah; hitung sekali, tanpa balapan
  const r = await env.DB.prepare('INSERT INTO usage(key_id,win,n) VALUES(?,?,1) ON CONFLICT(key_id,win) DO UPDATE SET n=n+1 WHERE n<? RETURNING n').bind(id, win(), limit).first();
  return !!r;
}

async function info(env, k) {
  const t = eff(k), w = win();
  const rows = (await env.DB.prepare('SELECT win,n FROM usage WHERE key_id=? AND win>? ORDER BY win').bind(k.id, w - 42).all()).results;   // 7 hari
  const mv = await env.DB.prepare('SELECT pending_at FROM codes WHERE key_id=? AND pending_key IS NOT NULL').bind(k.id).first();
  return {
    id: k.id, name: k.name, hint: k.hint, created: k.created, tier: t, until: t === 'free' ? null : k.tier_until, expired: t !== k.tier,
    limit: TIERS[t].limit, used: (rows.find((r) => r.win === w) || {}).n || 0, models: TIERS[t].models, history: rows,
    move: mv ? mv.pending_at + DAY : null,   // ada yang minta memindahkan premium ke key lain
  };
}

const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 huruf tanpa 0/O/1/I
const newCode = () => [...rnd(20)].map((b) => CODE_CH[b & 31]).join('');   // 20 x 5 bit = 100 bit
const showCode = (c) => 'AIRIF-' + c.match(/.{4}/g).join('-');
const normCode = (s) => { let c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.startsWith('AIRIF')) c = c.slice(5); return c; };

async function grant(env, k, tier, days) {   // paket sama diperpanjang, paket lain diganti
  const now = Date.now(), base = k.tier === tier && k.tier_until > now ? k.tier_until : now;
  const until = days > 0 ? base + days * DAY : null;
  await env.DB.prepare('UPDATE keys SET tier=?, tier_until=? WHERE id=?').bind(tier, until, k.id).run();
  return until;
}

export async function keysApi(request, env) {
  if (!env.DB) return out(500, { error: 'Database D1 (binding DB) belum dipasang.' });
  await ensure(env);
  let b; try { b = await request.json(); } catch { return out(400, { error: 'Permintaan tidak valid.' }); }
  const ip = request.headers.get('cf-connecting-ip') || 'unknown', iph = await sha(`ip:${env.OWNER_PHRASE || ''}:${ip}`);   // dikunci dengan rahasia server, jadi tidak bisa ditebak dari hash
  const cf = request.cf || {}, geo = `${cf.country || '?'} ${String(cf.asOrganization || '').slice(0, 40)}`.trim();   // negara dan jaringan, bukan IP
  const now = Date.now(), a = String(b.action || '');
  const wait = async (...ks) => { for (const k of ks) { const m = await lockedFor(env, k); if (m) return out(429, { error: `Terlalu banyak percobaan. Coba lagi sekitar ${m} menit lagi.` }); } };

  if (a === 'tiers') return out(200, { tiers: TIERS, wa: env.OWNER_WA || '', totp: !!env.OWNER_TOTP, pay: env.PAY_URL || 'https://saweria.co/AirifPunyaArif' });

  if (a === 'create') {
    const owner = await ownerOk(request, env);
    if (!owner && (await env.DB.prepare('SELECT count(*) c FROM keys WHERE ip_hash=? AND revoked=0').bind(iph).first()).c >= 2) return out(429, { error: 'Maksimal 2 key per jaringan. Hapus key lama atau hubungi owner.' });
    const key = 'airif_' + hex(rnd(32)), id = hex(rnd(4));
    await env.DB.prepare("INSERT INTO keys(id,name,hash,hint,tier,created,ip_hash) VALUES(?,?,?,?, 'free',?,?)").bind(id, String(b.name || 'Proyek').trim().slice(0, 40) || 'Proyek', await sha(key), key.slice(-4), now, iph).run();
    return out(200, { key, info: await info(env, await byKey(env, key)) });   // key utuh hanya muncul sekali ini
  }

  if (a === 'info') {   // keys: daftar key yang diingat browser
    const list = [];
    for (const key of (Array.isArray(b.keys) ? b.keys : []).slice(0, 10)) { const k = await byKey(env, key); list.push(k ? await info(env, k) : null); }
    return out(200, { keys: list });
  }

  if (a === 'remove' || a === 'cancel_move') {
    const k = await byKey(env, b.key);
    if (!k) return out(404, { error: 'Key tidak ditemukan.' });
    if (a === 'remove') { await env.DB.prepare('UPDATE keys SET revoked=1 WHERE id=?').bind(k.id).run(); await log(env, 'user', 'hapus key', k.id); }
    else { await env.DB.prepare('UPDATE codes SET pending_key=NULL, pending_at=NULL WHERE key_id=?').bind(k.id).run(); await log(env, 'user', 'batal pindah', k.id); }
    return out(200, { ok: true });
  }

  if (a === 'redeem') {
    const k = await byKey(env, b.key), kl = 'r:key:' + (k ? k.id : 'x'), il = 'r:ip:' + iph;
    const blocked = await wait(il, kl); if (blocked) return blocked;
    const code = normCode(b.code);
    const c = k && code.length === 20 ? await env.DB.prepare('SELECT * FROM codes WHERE hash=?').bind(await sha('code:' + code)).first() : null;
    if (!c || c.status === 'revoked' || (c.status === 'new' && c.expires && c.expires < now)) {   // pesan selalu sama supaya tidak bisa ditebak
      await addFail(env, il); if (k) await addFail(env, kl);
      return out(400, { error: 'Key atau kode tidak valid, atau kode sudah tidak berlaku.' });
    }
    await clearFails(env, il);
    if (c.status === 'new') {
      const r = await env.DB.prepare("UPDATE codes SET status='used', key_id=?, used_at=? WHERE id=? AND status='new'").bind(k.id, now, c.id).run();
      if (r.meta.changes !== 1) return out(400, { error: 'Key atau kode tidak valid, atau kode sudah tidak berlaku.' });   // keduluan permintaan lain
      const until = await grant(env, k, c.tier, c.days);
      await env.DB.prepare('UPDATE keys SET code_id=? WHERE id=?').bind(c.id, k.id).run();
      await log(env, 'user', 'redeem', `${c.id} -> ${k.id} ${c.tier}`);
      return out(200, { ok: true, tier: c.tier, until });
    }
    if (c.key_id === k.id) return out(200, { ok: true, tier: k.tier, until: k.tier_until, same: true });
    // Kode sudah dipakai key lain: ini permintaan PINDAH premium (key lama hilang/dicuri)
    if (c.moves >= 2) return out(403, { error: 'Kode ini sudah dipindah 2 kali. Hubungi owner lewat WhatsApp.', locked: true });
    if (c.pending_key && c.pending_key !== k.id) return out(409, { error: 'Sudah ada permintaan pindah lain untuk kode ini. Pemilik key lama bisa membatalkannya, atau hubungi owner.' });
    if (!c.pending_key) {
      await env.DB.prepare('UPDATE codes SET pending_key=?, pending_at=? WHERE id=? AND pending_key IS NULL').bind(k.id, now, c.id).run();
      await log(env, 'user', 'minta pindah', `${c.id} ${c.key_id} -> ${k.id} ip:${iph.slice(0, 8)} ${geo}`);
      return out(200, { pending: true, at: now + DAY });
    }
    if (now < c.pending_at + DAY) return out(200, { pending: true, at: c.pending_at + DAY });
    const old = await env.DB.prepare('SELECT * FROM keys WHERE id=?').bind(c.key_id).first();
    await env.DB.batch([
      env.DB.prepare('UPDATE keys SET tier=?, tier_until=?, code_id=? WHERE id=?').bind(old ? old.tier : c.tier, old ? old.tier_until : null, c.id, k.id),
      env.DB.prepare('UPDATE keys SET revoked=1 WHERE id=?').bind(c.key_id),
      env.DB.prepare('UPDATE codes SET key_id=?, pending_key=NULL, pending_at=NULL, moves=moves+1 WHERE id=?').bind(k.id, c.id),
    ]);
    await log(env, 'user', 'pindah selesai', `${c.id} ${c.key_id} -> ${k.id} ip:${iph.slice(0, 8)} ${geo}`);
    return out(200, { ok: true, moved: true, tier: old ? old.tier : c.tier });
  }

  // ---------- Owner ----------
  if (a === 'owner_login') {
    const blocked = await wait('o:' + iph); if (blocked) return blocked;
    const real = String(env.OWNER_PHRASE || '').trim();   // spasi di ujung (keyboard HP) tidak boleh membuat frasa benar ditolak
    const ok = real && same(String(b.phrase || '').trim(), real) && (!env.OWNER_TOTP || await totpOk(env.OWNER_TOTP, b.code));
    if (!ok) { await addFail(env, 'o:' + iph); await log(env, 'ip:' + iph.slice(0, 8), 'login owner gagal', geo); return out(401, { error: 'Frasa atau kode salah.' }); }
    await clearFails(env, 'o:' + iph);
    const exp = now + 12 * 3600e3;
    await migrateOld(env);
    return out(200, { token: `${exp}.${await sign(env, exp)}`, exp, totpSetup: env.OWNER_TOTP ? null : b32enc(rnd(20)) });   // belum ada 2FA: tawarkan kunci baru
  }
  if (!a.startsWith('o_')) return out(400, { error: 'Aksi tidak dikenal.' });
  if (!(await ownerOk(request, env))) return out(401, { error: 'Sesi owner habis. Masuk lagi.' });

  if (a === 'o_keys') {
    const rows = (await env.DB.prepare('SELECT id,name,hint,tier,tier_until,created,revoked,code_id,(SELECT sum(n) FROM usage u WHERE u.key_id=keys.id AND u.win>?) week,(SELECT max(win) FROM usage u WHERE u.key_id=keys.id) lastwin FROM keys ORDER BY created DESC LIMIT 300').bind(win() - 42).all()).results;
    return out(200, { keys: rows.map((r) => ({ ...r, tier: eff(r), tier_raw: r.tier, last: r.lastwin ? r.lastwin * WIN : null })) });
  }
  if (a === 'o_revoke') { await env.DB.prepare('UPDATE keys SET revoked=? WHERE id=?').bind(b.undo ? 0 : 1, String(b.id)).run(); await log(env, 'owner', b.undo ? 'pulihkan key' : 'cabut key', b.id); return out(200, { ok: true }); }
  if (a === 'o_tier') {
    const t = String(b.tier); if (!TIERS[t]) return out(400, { error: 'Paket tidak dikenal.' });
    const days = Math.max(0, Math.min(3650, Number(b.days) || 0));
    await env.DB.prepare('UPDATE keys SET tier=?, tier_until=? WHERE id=?').bind(t, t !== 'free' && days ? now + days * DAY : null, String(b.id)).run();
    await log(env, 'owner', 'ubah paket', `${b.id} ${t} ${days}h`); return out(200, { ok: true });
  }
  if (a === 'o_transfer') {
    const f = await env.DB.prepare('SELECT * FROM keys WHERE id=?').bind(String(b.from)).first(), t = await env.DB.prepare('SELECT id FROM keys WHERE id=? AND revoked=0').bind(String(b.to)).first();
    if (!f || !t) return out(404, { error: 'Key asal atau tujuan tidak ditemukan.' });
    await env.DB.batch([
      env.DB.prepare('UPDATE keys SET tier=?, tier_until=?, code_id=? WHERE id=?').bind(f.tier, f.tier_until, f.code_id, t.id),
      env.DB.prepare("UPDATE keys SET revoked=1, tier='free', tier_until=NULL WHERE id=?").bind(f.id),
      env.DB.prepare('UPDATE codes SET key_id=?, pending_key=NULL, pending_at=NULL WHERE key_id=?').bind(t.id, f.id),
    ]);
    await log(env, 'owner', 'pindah premium', `${f.id} -> ${t.id}`); return out(200, { ok: true });
  }
  if (a === 'o_code_new') {
    const t = String(b.tier); if (!TIERS[t] || t === 'free') return out(400, { error: 'Pilih paket berbayar.' });
    const n = Math.max(1, Math.min(20, Number(b.count) || 1)), days = Math.max(0, Math.min(3650, Number(b.days) || TIERS[t].days));
    const exp = Number(b.expDays) > 0 ? now + Number(b.expDays) * DAY : null, codes = [];
    for (let i = 0; i < n; i++) {
      const c = newCode(); codes.push(showCode(c));
      await env.DB.prepare('INSERT INTO codes(id,hash,hint,tier,days,note,created,expires) VALUES(?,?,?,?,?,?,?,?)').bind(hex(rnd(4)), await sha('code:' + c), c.slice(-4), t, days, String(b.note || '').slice(0, 80), now, exp).run();
    }
    await log(env, 'owner', 'buat kode', `${n}x ${t} ${days}h ${String(b.note || '').slice(0, 40)}`);
    return out(200, { codes });   // kode utuh hanya muncul sekali ini
  }
  if (a === 'o_codes') return out(200, { codes: (await env.DB.prepare('SELECT id,hint,tier,days,note,created,expires,status,key_id,used_at,moves,pending_key,pending_at FROM codes ORDER BY created DESC LIMIT 300').all()).results });
  if (a === 'o_code_revoke') { await env.DB.prepare("UPDATE codes SET status='revoked' WHERE id=? AND status='new'").bind(String(b.id)).run(); await log(env, 'owner', 'cabut kode', b.id); return out(200, { ok: true }); }
  if (a === 'o_code_unlock') { await env.DB.prepare('UPDATE codes SET moves=0, pending_key=NULL, pending_at=NULL WHERE id=?').bind(String(b.id)).run(); await log(env, 'owner', 'buka kunci kode', b.id); return out(200, { ok: true }); }
  if (a === 'o_audit') return out(200, { audit: (await env.DB.prepare('SELECT ts,who,action,detail FROM audit ORDER BY id DESC LIMIT 100').all()).results });
  if (a === 'o_stats') {
    const r = await env.DB.prepare('SELECT (SELECT count(*) FROM keys WHERE revoked=0) keys,(SELECT count(*) FROM keys WHERE revoked=0 AND tier!=\'free\') paid,(SELECT coalesce(sum(n),0) FROM usage WHERE win>?) day,(SELECT coalesce(sum(n),0) FROM usage WHERE win>?) week').bind(win() - 6, win() - 42).first();
    return out(200, r);
  }
  return out(400, { error: 'Aksi tidak dikenal.' });
}

// Key lama dari KV (versi sebelumnya) dipindah ke D1 sebagai Ultra tanpa kedaluwarsa. Aman diulang.
async function migrateOld(env) {
  if (!env.USAGE) return;
  for (const k of (await env.USAGE.get('apikeys', 'json')) || []) {
    await env.DB.prepare("INSERT OR IGNORE INTO keys(id,name,hash,hint,tier,created) VALUES(?,?,?,?, 'ultra',?)").bind(k.id, k.name, k.hash, '----', k.created).run();
  }
  await env.USAGE.put('apikeys_done', '1');
}

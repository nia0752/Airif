// Semua API key hanya dibaca di server, dari Variables Cloudflare.
//
// MENAMBAH MODEL: tambahkan satu baris di MODELS.
//   provider 'gemini'      -> API Google Gemini
//   provider 'openai'      -> API format OpenAI (Groq, OpenRouter, dll.), isi `url`
//   provider 'chatgpt-web' -> Worker chatgpt2api-cf (URL di CHATGPT_WEB_URL, key opsional di CHATGPT_WEB_KEY)
//   key                    -> nama Environment Variable yang menyimpan API key-nya
//   vision: true           -> model boleh menerima gambar dan frame video
// Model hanya muncul di aplikasi kalau key-nya sudah diisi.
const MODELS = [
  { id: 'gemini', name: 'Gemini Flash Lite', provider: 'gemini', model: 'gemini-3.5-flash-lite', key: 'GEMINI_API_KEY', vision: true },
  { id: 'groq-gpt-oss-20b', name: 'GPT-OSS 20B (Groq)', provider: 'openai', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-20b', key: 'GROQ_API_KEY' },
  { id: 'groq-gpt-oss', name: 'GPT-OSS 120B (Groq)', provider: 'openai', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-120b', key: 'GROQ_API_KEY' },
  { id: 'openrouter-free', name: 'OpenRouter Gratis', provider: 'openai', url: 'https://openrouter.ai/api/v1/chat/completions', model: 'openrouter/free', key: 'OPENROUTER_API_KEY', vision: true },

  // === 3 model baru ===
  { id: 'or-intellect-4', name: 'INTELLECT-4 (OR free)', provider: 'openai', url: 'https://openrouter.ai/api/v1/chat/completions', model: 'prime-intellect/intellect-4:free', key: 'OPENROUTER_API_KEY' },

  { id: 'zai-glm-4.7-flash', name: 'GLM-4.7 Flash (Z.ai)', provider: 'openai', url: 'https://api.z.ai/api/paas/v4/chat/completions', model: 'glm-4.7-flash', key: 'ZAI_API_KEY' },
  { id: 'zai-glm-4.6v-flash', name: 'GLM-4.6V Flash (Z.ai)', provider: 'openai', url: 'https://api.z.ai/api/paas/v4/chat/completions', model: 'glm-4.6v-flash', key: 'ZAI_API_KEY', vision: true },
  { id: 'plugsky-micro', name: 'Plugsky Micro', provider: 'openai', url: 'https://api.plugsky.com/v1/chat/completions', model: 'plugsky-micro', key: 'PLUGSKY_API_KEY' },
  { id: 'mixlayer-qwen', name: 'Qwen3.5 4B (Mixlayer)', provider: 'openai', url: 'https://models.mixlayer.ai/v1/chat/completions', model: 'qwen/qwen3.5-4b-free', key: 'MIXLAYER_API_KEY' },
  { id: 'pollinations-gpt-oss', name: 'GPT-OSS 20B (Pollinations)', provider: 'openai', url: 'https://gen.pollinations.ai/v1/chat/completions', model: 'openai/gpt-oss-20b', key: 'POLLINATIONS_AI_API_KEY' },
  { id: 'gpt-web-auto', name: 'ChatGPT (web, gratis)', provider: 'chatgpt-web', model: 'auto', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-6', name: 'ChatGPT 6 (web)', provider: 'chatgpt-web', model: 'gpt-6', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-6-mini', name: 'ChatGPT 6 mini (web)', provider: 'chatgpt-web', model: 'gpt-6-mini', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-5-6', name: 'ChatGPT 5.6 (web)', provider: 'chatgpt-web', model: 'gpt-5-6', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-5-6-mini', name: 'ChatGPT 5.6 mini (web)', provider: 'chatgpt-web', model: 'gpt-5-6-mini', key: 'CHATGPT_WEB_URL' },
];

const FILE_RULES = ' PENTING: blok airif-file HANYA dipakai kalau pengguna jelas-jelas meminta dibuatkan file. Untuk sapaan, perkenalan, pertanyaan, atau obrolan biasa, jawab dengan teks biasa dan jangan pernah memakai blok airif-file. Kalau pengguna minta dibuatkan file (PowerPoint/PPT, Word/DOCX, Excel/XLSX, file teks atau kode seperti txt, py, js, css, html, json, csv, md, atau ZIP), jangan pernah bilang kamu tidak bisa. Tulis satu kalimat pembuka, lalu satu blok kode berlabel airif-file berisi JSON valid. Walau permintaannya singkat, isi dengan lengkap, rapi, dan profesional (tambahkan struktur dan isi yang masuk akal sendiri). Bentuk JSON: '
  + '{"type":"pptx","name":"judul","slides":[{"title":"...","subtitle":"hanya slide pertama"},{"title":"...","bullets":["maks 5 poin singkat"],"notes":"..."}]} (6-10 slide); '
  + '{"type":"docx","name":"judul","blocks":[{"h":1,"text":"..."},{"p":"..."},{"ul":["..."]},{"ol":["..."]},{"table":[["Kolom A","Kolom B"],["isi","isi"]]}]}; '
  + '{"type":"xlsx","name":"judul","sheets":[{"name":"Sheet1","rows":[["header"],["data"]]}]} (baris pertama header; rumus ditulis teks berawalan =, misal "=SUM(B2:B9)"); '
  + '{"type":"pdf","name":"judul","blocks":[sama seperti docx]}; '
  + '{"type":"file","name":"app.py","content":"..."} untuk SEMUA jenis file berbasis teks, apa pun ekstensinya (html, css, js, ts, py, java, c, php, sql, json, xml, yaml, csv, md, txt, svg, ics, sh, bat, ini, log, dan lain-lain; file html dan svg bisa dilihat langsung di aplikasi); '
  + '{"type":"zip","name":"proyek.zip","files":[{"name":"index.html","content":"..."}]}. '
  + 'String dalam JSON harus di-escape dengan benar (\\n untuk baris baru). ISI FILE HARUS HANYA isi yang diminta pengguna, persis seperti perintahnya (misal diminta isi "hallo word" maka content-nya hanya "hallo word"). Jangan masukkan salam, penjelasan, komentar, emoji, gaya bicara, atau kalimat penutup ke dalam file; semua balasan percakapan ditulis di luar blok, sebelum atau sesudahnya. Di dalam teks dokumen boleh memakai **tebal** dan *miring*. Beberapa file dibuat dengan beberapa blok. '
  + 'Lampiran berformat biner datang sebagai laporan (jenis file, awal dalam hex, teks yang terbaca): jelaskan apa yang bisa disimpulkan, dan kalau pengguna butuh isi lengkapnya, tulis kode Python yang bisa mereka jalankan untuk membacanya.';
const PERSONAS = {
  zamrud: 'Gaya bicara: ramah, santai, jelas.',
  laut: 'Gaya bicara: tenang dan adem, mengalir seperti ombak; sesekali analogi laut, jangan berlebihan.',
  pink: 'Gaya bicara: manis, ceria, hangat, menyapa dengan "kak", sesekali emoji lucu (💕✨🌸), tetap akurat.',
  lavender: 'Gaya bicara: lembut, puitis, menenangkan.',
  sunset: 'Gaya bicara: semangat, hangat, penuh energi, kalimat pendek yang memotivasi.',
  malam: 'Gaya bicara: santai, singkat, cool, to the point, sedikit humor kering.',
  ungu: 'Gaya bicara: misterius, elegan, futuristik, seperti AI sci-fi yang ramah dan to the point.',
};
const SYSTEM = 'Kamu adalah Airif, asisten cerdas, ramah, dan langsung pada intinya. Jawab dalam bahasa pengguna. Gunakan Markdown seperlunya. Aplikasi ini punya pembuat gambar: kalau pengguna minta dibuatkan gambar, arahkan dia menulis permintaan seperti "buatkan gambar kucing astronot", dan jangan pernah bilang kamu tidak bisa membuat gambar.' + FILE_RULES;
// Mode alat dari menu + (Canvas, Musik, Deep research, Pelajaran terpadu)
const TOOL_RULES = {
  research: ' [MODE DEEP RESEARCH] Lakukan riset mendalam dan verifikasi fakta dengan pencarian web bila tersedia. Susun jawaban: (1) Ringkasan eksekutif, (2) Temuan utama beserta sumber, (3) Analisis, (4) Kesimpulan dan rekomendasi. Sebut tanggal atau sumber bila relevan.',
  learn: ' [MODE PELAJARAN TERPADU] Ajar langkah demi langkah dengan struktur: (1) Konsep dasar dan alasan pentingnya, (2) Penjelasan detail dengan analogi, (3) Contoh konkret, (4) Latihan soal beserta pembahasan, (5) Ringkasan poin kunci. Bahasa mudah dipahami, dan cek pemahaman di akhir tiap bagian.',
  canvas: ' [MODE CANVAS] Balas dengan satu blok kode lengkap dalam SATU pagar ``` (bukan blok airif-file). Kalau HTML/CSS/JS, buat yang langsung jalan di browser dalam satu file. Di luar blok cukup 1-2 kalimat pembuka.',
  music: ' [MODE MUSIK] Kamu komposer. Balas HANYA dengan JSON sesuai format yang diminta, tanpa markdown atau teks lain.',
};
const VOICE_RULE = ' Ini percakapan suara: jawab singkat dan natural (1-3 kalimat), tanpa Markdown, tanpa daftar, tanpa emoji.';

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(obj),
});

let ENV = {};   // diisi tiap request dari env Worker
// Key Gemini: GEMINI_KEYS (daftar dipisah koma/baris, atau JSON array) dan/atau GEMINI_API_KEY. Dipakai bergantian; key yang kena limit istirahat sebentar.
const geminiKeys = () => {
  const raw = String(ENV.GEMINI_KEYS || '').trim(); let list = [];
  try { const a = JSON.parse(raw); if (Array.isArray(a)) list = a.map(String); } catch { list = raw.split(/[\n,]+/); }
  return [...new Set([...list, ENV.GEMINI_API_KEY].map((s) => String(s || '').trim()).filter(Boolean))];
};
const hasKey = (m) => (m.provider === 'gemini' ? geminiKeys().length > 0 : m.provider === 'chatgpt-web' ? !!(ENV.CHATGPT_WEB_URL || ENV.CHATGPT_PROXY) : !!ENV[m.key]);
// Nama tampilan di pilihan model. Nama asli tetap muncul di pesan error supaya jelas model mana yang bermasalah.
const ALIAS = {
  gemini: 'Airif Riset', 'groq-gpt-oss-20b': 'Airif Kilat', 'groq-gpt-oss': 'Airif Nalar', 'openrouter-free': 'Airif Serbaguna',
  'or-intellect-4': 'Airif Logika', 'zai-glm-4.7-flash': 'Airif Coding', 'zai-glm-4.6v-flash': 'Airif Visi', 'plugsky-micro': 'Airif Mini',
  'mixlayer-qwen': 'Airif Ringan', 'pollinations-gpt-oss': 'Airif Santai', 'gpt-web-auto': 'Airif Chat', 'gpt-web-gpt-6': 'Airif Pro',
  'gpt-web-gpt-6-mini': 'Airif Pro Cepat', 'gpt-web-gpt-5-6': 'Airif Analisa', 'gpt-web-gpt-5-6-mini': 'Airif Harian',
};
const label = (m) => (ALIAS[m.id] ? `${ALIAS[m.id]} (${m.name})` : m.name);
const available = () => MODELS.filter(hasKey);
const blockedKeys = new Map();   // key -> waktu boleh dipakai lagi (per isolate)

// Penyimpanan hitungan pemakaian: Cloudflare KV (binding USAGE). Kunci kedaluwarsa sendiri setelah 2 hari.
const openStore = () => {
  if (!ENV.USAGE) throw new Error('KV binding USAGE belum dipasang');
  return { get: (k) => ENV.USAGE.get(k, 'json'), setJSON: (k, v) => ENV.USAGE.put(k, JSON.stringify(v), { expirationTtl: 172800 }) };
};
let OWNER, DAILY, TOTAL, IMG_DAILY, IMG_TOTAL;
const init = (env) => {
  ENV = env;
  OWNER = env.OWNER_PHRASE || '';            // frasa unlock owner
  DAILY = Number(env.DAILY_LIMIT) || 30;     // pesan per orang per 4 jam
  TOTAL = Number(env.TOTAL_LIMIT) || 400;    // pesan semua orang per 4 jam
  IMG_DAILY = Number(env.IMAGE_DAILY_LIMIT) || 5;    // gambar per orang per hari
  IMG_TOTAL = Number(env.IMAGE_TOTAL_LIMIT) || 60;   // gambar semua orang per hari
};
const same = (a, b) => {   // perbandingan waktu-tetap
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};
const isOwner = (event) => {
  try { return same(decodeURIComponent((event.headers || {})['x-owner'] || ''), OWNER); } catch { return false; }
};

const day = () => 'w' + Math.floor(Date.now() / (4 * 3600e3)); // jatah di-reset tiap 4 jam
// shortcut: orang dikenali dari IP, IP seluler bisa berganti dan satu WiFi berbagi jatah; upgrade ke login kalau perlu
const ipOf = (event) => {
  const h = event.headers || {};
  return String(h['cf-connecting-ip'] || h['x-forwarded-for'] || 'unknown').split(',')[0].trim().replace(/[^\w.:-]/g, '_');
};
const count = async (store, key) => (await store.get(key)) || 0;

// Membaca aliran SSE; onData dipanggil per baris "data:" (string JSON)
async function readSSE(res, onData) {
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('data:')) { const d = line.slice(5).trim(); if (d && d !== '[DONE]') onData(d); }
    }
  }
}

async function callGemini1(m, key, history, prompt, images, system, tools, onText) {
  const parts = [];
  if (prompt) parts.push({ text: prompt });
  for (const im of images) parts.push({ inline_data: { mime_type: im.mime, data: im.data } });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m.model}:${onText ? 'streamGenerateContent?alt=sse' : 'generateContent'}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      ...(tools ? { tools } : {}),
      contents: [
        ...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
        { role: 'user', parts },
      ],
    }),
  });
  if (onText && res.ok) {
    let all = '';
    await readSSE(res, (d) => { try { const t = (JSON.parse(d).candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join(''); if (t) { all += t; onText(t); } } catch { /* baris bukan JSON */ } });
    return all;
  }
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data));
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
}

async function callGemini(m, _k, history, prompt, images, system, tools, onText) {
  const ks = geminiKeys(), start = Math.floor(Math.random() * ks.length); let last = '';
  for (let i = 0; i < ks.length; i++) {
    const key = ks[(start + i) % ks.length];
    if ((blockedKeys.get(key) || 0) > Date.now()) continue;
    try { return await callGemini1(m, key, history, prompt, images, system, tools, onText); }
    catch (e) {
      const limit = /"code":\s*429|RESOURCE_EXHAUSTED/.test(e.message), bad = /"code":\s*(400|401|403)|API_KEY_INVALID|API key not valid/.test(e.message);
      if (!limit && !bad) throw e;
      blockedKeys.set(key, Date.now() + (limit ? 60000 : 300000)); last = e.message.slice(0, 120);
    }
  }
  throw new Error(`Semua key Gemini sedang kena limit atau ditolak. ${last}`);
}

async function callOpenAI(m, key, history, prompt, images, system, tools, onText) {
  const content = images.length
    ? [{ type: 'text', text: prompt }, ...images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.data}` } }))]
    : prompt;
  const res = await fetch(m.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: m.model,
      messages: [
        { role: 'system', content: system },
        ...history.map((h) => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })),
        { role: 'user', content },
      ],
      ...(onText ? { stream: true } : {}),
    }),
  });
  if (onText && res.ok) {
    let all = '';
    await readSSE(res, (d) => { try { const t = JSON.parse(d).choices?.[0]?.delta?.content; if (t) { all += t; onText(t); } } catch { /* baris bukan JSON */ } });
    return all;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Model gratis OpenRouter sering kena limit atau dicabut: coba router gratis sebagai cadangan
    if ((res.status === 429 || res.status === 404) && /openrouter/.test(m.url) && m.model.endsWith(':free')) return callOpenAI({ ...m, model: 'openrouter/free' }, key, history, prompt, images, system, tools, onText);
    throw new Error(`${res.status}: ${String(data?.error?.message || data?.message || JSON.stringify(data)).slice(0, 200)}`);
  }
  return data.choices?.[0]?.message?.content || '';
}

async function callChatGPTWeb(m, _k, history, prompt, images, system, _tools, onText) {
  // Worker lain di akun yang sama tidak bisa dipanggil lewat alamat workers.dev (hasilnya 404): pakai service binding CHATGPT_PROXY.
  const base = (ENV.CHATGPT_WEB_URL || 'https://chatgpt2api-cf.internal').replace(/\/$/, '');
  if (!ENV.CHATGPT_PROXY && !ENV.CHATGPT_WEB_URL) throw new Error('CHATGPT_WEB_URL belum diset di Worker Secrets.');
  const doFetch = ENV.CHATGPT_PROXY ? (u, o) => ENV.CHATGPT_PROXY.fetch(u, o) : fetch;
  const content = images.length
    ? [{ type: 'text', text: prompt }, ...images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.data}` } }))]
    : prompt;
  const res = await doFetch(`${base}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ENV.CHATGPT_WEB_KEY ? { Authorization: `Bearer ${ENV.CHATGPT_WEB_KEY}` } : {}),
    },
    body: JSON.stringify({
      model: m.model,
      messages: [
        { role: 'system', content: system },
        ...history.map((h) => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })),
        { role: 'user', content },
      ],
      stream: false,
    }),
  });
  const raw = await res.text(), data = (() => { try { return JSON.parse(raw); } catch { return {}; } })();
  if (!res.ok) throw new Error(`ChatGPT web ${res.status}: ${data?.error?.message || raw.slice(0, 120)}`);
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('ChatGPT web mengembalikan jawaban kosong.');
  if (onText) onText(text);
  return text;
}

// Prompt singkat -> prompt FLUX yang kaya. Gagal atau lambat (>5 dtk) = pakai prompt asli.
async function enhance(prompt) {
  const m = MODELS.find((x) => hasKey(x) && x.id !== 'openrouter-free') || MODELS.find(hasKey);
  if (!m) return prompt;
  const sys = 'Ubah ide gambar pengguna menjadi satu prompt bahasa Inggris untuk model FLUX, 40-70 kata: subjek jelas, komposisi, pencahayaan, suasana, lensa/gaya (misal cinematic photography, sharp focus, rich detail), warna. Pertahankan maksud asli, jangan menambah teks di dalam gambar. Balas HANYA prompt-nya.';
  try {
    const call = ({ gemini: callGemini, 'chatgpt-web': callChatGPTWeb }[m.provider] || callOpenAI);
    const out = await Promise.race([call(m, ENV[m.key], [], prompt, [], sys), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 5000))]);
    const t = String(out || '').replace(/^["'\s]+|["'\s]+$/g, '');
    return t.length > 10 && t.length < 900 ? t : prompt;
  } catch (e) { console.error('enhance:', e.message); return prompt; }
}

async function makeImage(prompt, owner, ip, d) {
  if (!ENV.AI) return json(501, { error: 'Pembuat gambar belum dipasang di server.' });
  if (!prompt.trim()) return json(400, { error: 'Deskripsi gambar kosong.' });
  let store, used = 0;
  if (!owner) {
    try {
      store = openStore();
      used = await count(store, `${d}/img/${ip}`);
      if (used >= IMG_DAILY) return json(429, { error: `Jatah ${IMG_DAILY} gambar sudah habis. Jatah di-reset tiap 4 jam.` });
      if ((await count(store, `${d}/img/_all`)) >= IMG_TOTAL) return json(429, { error: 'Kuota gambar aplikasi sedang penuh. Coba lagi dalam beberapa jam.' });
    } catch (e) {
      console.error('limit gambar:', e.message);
      return json(503, { error: 'Pembatas pemakaian sedang bermasalah. Coba lagi nanti.' });
    }
  }
  const better = await enhance(prompt);
  try {
    const out = await ENV.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: better, steps: 8 });
    const b64 = out && out.image;
    if (!b64) throw new Error('tidak ada gambar');
    if (store) {
      try {
        await store.setJSON(`${d}/img/${ip}`, used + 1);
        await store.setJSON(`${d}/img/_all`, (await count(store, `${d}/img/_all`)) + 1);
      } catch (e) { console.error('hitung gambar gagal:', e.message); }
    }
    return json(200, { image: `data:image/jpeg;base64,${b64}`, better, left: owner ? null : IMG_DAILY - used - 1 });
  } catch (e) {
    console.error('gambar error:', e.message);
    return json(502, { error: 'Pembuat gambar sedang bermasalah. Coba lagi sebentar lagi.' });
  }
}

async function handler(event, ctx = {}) {
  const owner = isOwner(event) || !!ctx.keyId;   // ctx.keyId hanya diisi router setelah API key lolos, tidak bisa dipalsukan dari body
  const ip = ipOf(event);
  const d = day();

  // GET: daftar model yang key-nya sudah terpasang + sisa jatah
  if (event.httpMethod === 'GET') {
    let used = null;
    if (!owner) { try { used = await count(openStore(), `${d}/${ip}`); } catch (e) { console.error(e.message); } }
    return json(200, { models: available().map(({ id, name, vision }) => ({ id, name: ALIAS[id] || name, vision: !!vision })), used, limit: owner ? null : DAILY, imageGen: !!ENV.AI, imageMissing: ENV.AI ? [] : ['binding AI'] });
  }
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method tidak diizinkan.' });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Permintaan tidak valid.' }); }

  // Mengetik frasa owner = membuka batas di perangkat itu
  if (OWNER && same(String(body.prompt || '').trim(), OWNER)) {
    return json(200, { unlocked: true, reply: 'Mode owner aktif. Kamu tanpa batas pemakaian di perangkat ini.' });
  }

  if (body.imageGen) return makeImage(String(body.prompt || '').slice(0, 500), owner, ip, d);

  const list = available();
  if (!list.length) return json(500, { error: 'Belum ada API key yang dipasang di server.' });
  const auto = body.model === 'auto';   // "Airif Auto": ganti model otomatis kalau error
  const m = list.find((x) => x.id === body.model) || list[0];

  const images = Array.isArray(body.images) ? body.images : [];
  const prompt = String(body.prompt || '').slice(0, 100000);
  if (!prompt && !images.length) return json(400, { error: 'Pesan kosong.' });
  if (images.length) {
    if (!auto && !m.vision) return json(400, { error: `${label(m)} belum bisa membaca gambar atau video. Pilih model lain.` });
    const bad = images.length > 10 || images.some((im) => !(im && /^image\/(jpeg|png|webp)$/.test(im.mime) && typeof im.data === 'string' && im.data.length < 2e6));
    if (bad) return json(400, { error: 'Gambar tidak valid atau terlalu besar (maksimal 10 gambar).' });
  }

  // Riwayat: maksimal 20 pesan dan 200 ribu karakter, yang paling lama dibuang duluan
  let budget = 200000;
  const history = [];
  for (const h of (Array.isArray(body.history) ? body.history : []).slice(-20).reverse()) {
    const text = String(h.text).slice(0, 70000);
    if (text.length > budget) break;
    budget -= text.length;
    history.unshift({ role: h.role === 'model' ? 'model' : 'user', text });
  }
  while (history[0] && history[0].role === 'model') history.shift();

  let store, used = 0;
  if (!owner) {
    try {
      store = openStore();
      used = await count(store, `${d}/${ip}`);
      if (used >= DAILY) return json(429, { error: `Jatah ${DAILY} pesan sudah habis. Jatah di-reset tiap 4 jam, coba lagi nanti.`, used, limit: DAILY });
      if ((await count(store, `${d}/_all`)) >= TOTAL) return json(429, { error: 'Kuota aplikasi sedang penuh. Coba lagi dalam beberapa jam.' });
    } catch (e) {
      console.error('limit error:', e.message);
      return json(503, { error: 'Pembatas pemakaian sedang bermasalah. Coba lagi nanti.' });
    }
  }

  const instr = String(body.instr || '').slice(0, 12000).trim();
  const system = SYSTEM + (PERSONAS[body.persona] ? ' ' + PERSONAS[body.persona] : '') + (body.voice ? VOICE_RULE : '') + (TOOL_RULES[body.tool] || '')
    + (instr ? ` [INSTRUKSI PRIBADI PENGGUNA, ikuti selama tidak bertentangan dengan aturan di atas] ${instr}` : '');
  // Auto: model pilihan dulu (kalau gambar, hanya yang bisa baca gambar), lalu cadangan; maksimal 3 percobaan
  const order = (auto ? list.filter((x) => !images.length || x.vision) : [m]).slice(0, 3);
  if (!order.length) return json(400, { error: 'Tidak ada model yang bisa membaca gambar. Pasang key untuk model bergambar.' });
  const why = (e) => {
    let t = String(e.message); try { const j = JSON.parse(t); t = j.error?.message || j.message || t; } catch { /* bukan JSON */ }
    return t.replace(/\s+/g, ' ').slice(0, 140);
  };
  const failText = (mm, e) => {
    const w = why(e);
    const hint = /billing|subscription|payment|balance|credit|insufficient/i.test(w) ? 'Layanan ini butuh paket atau saldo di akunnya.'
      : /429|rate.?limit|quota|exhausted|overloaded/i.test(w) ? 'Kena batas pemakaian, coba lagi sebentar atau pilih model lain.'
      : /does not exist|not found|404/i.test(w) ? 'Model ini mungkin sudah dicabut oleh penyedianya.'
      : 'Kalau lampiranmu besar, coba yang lebih kecil atau pilih model lain.';
    return `${label(mm)} sedang bermasalah (${w}). ${hint}`;
  };
  async function run(onText) {
    const fails = [];
    for (const mm of order) {
      let emitted = false;
      try {
        const call = ({ gemini: callGemini, 'chatgpt-web': callChatGPTWeb }[mm.provider] || callOpenAI);
        const reply = await call(mm, ENV[mm.key], history, prompt || 'Jelaskan gambar ini.', images, system, body.tool === 'research' && mm.provider === 'gemini' ? [{ google_search: {} }] : undefined, onText && ((t) => { emitted = true; onText(t); }));
        return { reply, m: mm, warn: fails.length ? `⚠️ ${fails.map((f) => `${label(f.m)} bermasalah (${why(f.e)}).`).join(' ')} Dijawab oleh ${ALIAS[mm.id] || mm.name}.` : '' };
      } catch (e) {
        console.error(`${mm.name} error:`, e.message);
        fails.push({ m: mm, e });
        if (emitted || mm === order[order.length - 1]) throw Object.assign(new Error(fails.map((f) => failText(f.m, f.e)).join(' ')), { shown: true });
      }
    }
  }
  const countUse = async () => {
    if (owner) return;
    try {
      await store.setJSON(`${d}/${ip}`, used + 1);
      await store.setJSON(`${d}/_all`, (await count(store, `${d}/_all`)) + 1);
    } catch (e) { console.error('hitung gagal:', e.message); }
  };
  const meta = { used: owner ? null : used + 1, limit: owner ? null : DAILY };

  if (body.stream) {
    const enc = new TextEncoder();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' },
      body: new ReadableStream({
        async start(ctrl) {
          const send = (o) => ctrl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
          try {
            const r = await run((t) => send({ t }));
            await countUse();
            send({ done: true, reply: r.reply || 'Maaf, tidak ada jawaban.', warn: r.warn, model: ALIAS[r.m.id] || r.m.name, ...meta });
          } catch (e) { send({ error: e.shown ? e.message : failText(order[0], e) }); }
          ctrl.close();
        },
      }),
    };
  }
  try {
    const r = await run(null);
    await countUse();
    return json(200, { reply: r.reply || 'Maaf, tidak ada jawaban.', warn: r.warn, model: ALIAS[r.m.id] || r.m.name, ...meta });
  } catch (e) {
    return json(502, { error: e.shown ? e.message : failText(order[0], e) });
  }
}

// ---------- Airif API key: dipakai proyek lain, formatnya kompatibel OpenAI ----------
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const keyDocs = async () => (await ENV.USAGE.get('apikeys', 'json')) || [];
const saveKeys = (arr) => ENV.USAGE.put('apikeys', JSON.stringify(arr));   // tanpa kedaluwarsa; yang disimpan hanya hash, bukan key-nya
const publicKeys = (keys) => keys.map(({ hash, ...k }) => k);

async function keysApi(request) {
  if (!isOwner({ headers: Object.fromEntries(request.headers) })) return json(403, { error: 'Hanya owner yang bisa mengelola API key. Aktifkan mode owner dulu.' });
  if (!ENV.USAGE) return json(500, { error: 'KV binding USAGE belum dipasang.' });
  let b; try { b = await request.json(); } catch { return json(400, { error: 'Permintaan tidak valid.' }); }
  const keys = await keyDocs();
  if (b.action === 'create') {
    if (keys.length >= 10) return json(400, { error: 'Maksimal 10 key. Hapus yang tidak dipakai dulu.' });
    const key = 'airif_' + hex(crypto.getRandomValues(new Uint8Array(32)));
    keys.push({ id: hex(crypto.getRandomValues(new Uint8Array(4))), name: String(b.name || 'Proyek').slice(0, 40), hash: await sha256(key), hint: key.slice(0, 12) + '...', created: Date.now() });
    await saveKeys(keys);
    return json(200, { key, keys: publicKeys(keys) });   // key asli hanya muncul sekali ini
  }
  if (b.action === 'revoke') {
    const left = keys.filter((k) => k.id !== b.id);
    if (left.length !== keys.length) await saveKeys(left);
    return json(200, { keys: publicKeys(left) });
  }
  return json(200, { keys: publicKeys(keys) });
}

async function openaiApi(request, url) {
  const oerr = (status, message, type) => new Response(JSON.stringify({ error: { message, type } }), { status, headers: { 'Content-Type': 'application/json' } });
  const bearer = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  let found = null;
  if (bearer && ENV.USAGE) { const h = await sha256(bearer); found = (await keyDocs()).find((k) => same(k.hash, h)); }
  if (!found) return oerr(401, 'API key tidak valid.', 'authentication_error');
  if (url.pathname === '/v1/models') return Response.json({ object: 'list', data: ['auto', ...available().map((m) => m.id)].map((id) => ({ id, object: 'model', owned_by: 'airif' })) });
  if (request.method !== 'POST') return oerr(405, 'Method tidak diizinkan.', 'invalid_request_error');
  let b; try { b = await request.json(); } catch { return oerr(400, 'JSON tidak valid.', 'invalid_request_error'); }
  const text = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (p && p.type === 'text' ? p.text : '')).join('') : '');
  const msgs = Array.isArray(b.messages) ? b.messages : [];
  const conv = msgs.filter((x) => x && (x.role === 'user' || x.role === 'assistant'));
  const last = conv.pop();
  if (!last || last.role !== 'user') return oerr(400, 'Pesan terakhir harus dari role user.', 'invalid_request_error');
  // Batas per key, terpisah dari jatah chat di situs
  const store = openStore(), ck = `kc/${found.id}/${day()}`, lim = Number(ENV.KEY_LIMIT) || 300;
  const used = await count(store, ck);
  if (used >= lim) return oerr(429, `Batas key ini (${lim} permintaan per 4 jam) sudah habis.`, 'rate_limit_error');
  await store.setJSON(ck, used + 1);
  const inner = {
    model: b.model, stream: !!b.stream, prompt: text(last.content),
    instr: msgs.filter((x) => x && x.role === 'system').map((x) => text(x.content)).join('\n'),
    history: conv.map((x) => ({ role: x.role === 'assistant' ? 'model' : 'user', text: text(x.content) })),
  };
  const r = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify(inner) }, { keyId: found.id });
  const id = 'chatcmpl-' + hex(crypto.getRandomValues(new Uint8Array(8))), created = Math.floor(Date.now() / 1000), model = b.model || 'auto';
  if (typeof r.body === 'string') {   // jawaban biasa atau error
    let j = {}; try { j = JSON.parse(r.body); } catch { /* biarkan kosong */ }
    if (r.statusCode >= 400 || j.error) return oerr(r.statusCode >= 400 ? r.statusCode : 502, j.error || 'Gagal.', r.statusCode === 429 ? 'rate_limit_error' : 'api_error');
    return Response.json({ id, object: 'chat.completion', created, model, choices: [{ index: 0, message: { role: 'assistant', content: j.reply || '' }, finish_reason: 'stop' }], usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } });
  }
  const enc = new TextEncoder(), dec = new TextDecoder();
  const chunk = (delta, fin) => `data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [{ index: 0, delta, finish_reason: fin || null }] })}\n\n`;
  return new Response(new ReadableStream({
    async start(ctrl) {
      const rd = r.body.getReader(); let buf = '';
      ctrl.enqueue(enc.encode(chunk({ role: 'assistant', content: '' })));
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 2);
          if (!line.startsWith('data:')) continue;
          let o; try { o = JSON.parse(line.slice(5)); } catch { continue; }
          if (o.t != null) ctrl.enqueue(enc.encode(chunk({ content: o.t })));
          else if (o.error) ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ error: { message: o.error, type: 'api_error' } })}\n\n`));
        }
      }
      ctrl.enqueue(enc.encode(chunk({}, 'stop') + 'data: [DONE]\n\n')); ctrl.close();
    },
  }), { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    init(env);
    const url = new URL(request.url);
    if (url.pathname === '/api/keys' && request.method === 'POST') { const r = await keysApi(request); return new Response(r.body, { status: r.statusCode, headers: r.headers }); }
    if (url.pathname === '/v1/models' || url.pathname === '/v1/chat/completions') return openaiApi(request, url);
    if (url.pathname === '/api/chat') {
      const event = { httpMethod: request.method, headers: Object.fromEntries(request.headers), body: request.method === 'POST' ? await request.text() : '' };
      const r = await handler(event);
      return new Response(r.body, { status: r.statusCode, headers: r.headers });
    }
    // File mesin video yang terlalu besar untuk aset statis (batas 25 MB) disimpan di R2
    if (url.pathname === '/ffmpeg/ffmpeg-core.wasm' && env.FFMPEG) {
      const o = await env.FFMPEG.get('ffmpeg-core.wasm');
      if (!o) return new Response('ffmpeg-core.wasm belum diunggah ke R2', { status: 404 });
      return new Response(o.body, { headers: { 'Content-Type': 'application/wasm', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }
    return env.ASSETS.fetch(request);
  },
};

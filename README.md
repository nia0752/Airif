# Airif

Chat AI dengan banyak model gratis. Backend: Cloudflare Worker (`src/worker.js`). API key hanya ada di Variables and Secrets Cloudflare.

## Fitur

- Chat dengan beberapa model (pilih di pojok atas)
- Tombol **+**: lampirkan file, buat gambar, ngobrol suara
- Lampiran: gambar, video (dibaca per frame, maks 8), PDF, Word (.docx), Excel (.xlsx/.xls/.ods), PowerPoint (.pptx), ZIP, teks dan kode. Yang tidak didukung: format lama seperti .doc dan .ppt, PDF hasil scan, suara dalam video.
- Buat gambar: ketik "buatkan gambar ..." di chat. Memakai Cloudflare Workers AI kalau terpasang, kalau tidak memakai Pollinations
- Batas pemakaian per orang dan total per hari

## Environment variables

| Nama | Fungsi |
|---|---|
| `GEMINI_API_KEY` | Model Gemini (aistudio.google.com/apikey) |
| `GEMINI_KEYS` | Opsional: beberapa key Gemini dipisah koma, dipakai bergantian |
| `GROQ_API_KEY` | Llama dan GPT-OSS (console.groq.com/keys) |
| `OPENROUTER_API_KEY` | OpenRouter Gratis (openrouter.ai/keys) |
| `IMAGE_DAILY_LIMIT` / `IMAGE_TOTAL_LIMIT` | Gambar per orang (bawaan 5) dan total (bawaan 60) per hari |
| `OWNER_PHRASE` | Frasa rahasia: kalau diketik di chat, batas pemakaian hilang di perangkat itu |
| `DAILY_LIMIT` | Pesan per orang per hari (bawaan 15) |
| `TOTAL_LIMIT` | Pesan semua orang per hari (bawaan 100) |

Isi minimal satu key model. Isi sebagai Secret di Cloudflare (Settings, Variables and Secrets).

## Menambah model

Buka `src/worker.js`, salin satu baris di daftar `MODELS`, lalu ubah `id`, `name`, `model`, dan `key`.
Tambahkan `vision: true` hanya kalau modelnya bisa membaca gambar.

## Deploy di Cloudflare (Workers + aset statis)

File: `wrangler.jsonc`, `src/worker.js`.

1. Buat KV: `npx wrangler kv namespace create USAGE`, lalu tulis `"id"` yang keluar ke `kv_namespaces` di `wrangler.jsonc`.
2. (Tanpa R2) Mesin video ffmpeg-core.wasm dimuat dari CDN saat dipakai. Kalau mau dari situs sendiri: aktifkan R2, unggah file itu, dan pasang binding `FFMPEG` (sudah didukung di `src/worker.js`).
4. Di dashboard: Workers & Pages, Create, Import repo. Build command `npm run build`, deploy command `npx wrangler deploy`.
5. Settings, Variables and Secrets: isi `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `OWNER_PHRASE`, dan opsional `DAILY_LIMIT`, `TOTAL_LIMIT`, `IMAGE_DAILY_LIMIT`, `IMAGE_TOTAL_LIMIT`. Pembuat gambar memakai binding Workers AI, tidak perlu `CLOUDFLARE_API_TOKEN`.

## API key, paket, dan kode redeem (`/keys`)
- Halaman `/keys`: buat key sendiri (maks 2 per jaringan), statistik, Billing, Redeem, dan bagian Owner. Data di D1 `airif-db` (binding `DB`); tabel dibuat otomatis saat pertama dipakai.
- Paket dan harga ada di `TIERS` di `src/keys.js`. Pembayaran manual: QRIS + WhatsApp, owner kirim kode redeem.
- Secret di Worker: `OWNER_PHRASE` (sudah ada), `OWNER_WA` (nomor WA, format 62812...), `OWNER_TOTP` (kunci 2FA, dibuat dari layar "Aktifkan 2FA" setelah login owner pertama). Gambar QRIS: taruh sebagai `public/qris.png`.
- Uji: `npm test`.

# DESIGN.md: halaman API keys (`/keys`)

Arah: panel developer yang tenang, gelap, kartu per key seperti daftar key di Google AI Studio. Hanya tata letaknya yang jadi acuan; warna dan nama milik Airif. Tidak berdasarkan contoh situs nyata (tanpa UXKIN); keputusan di bawah dibuat dari aplikasi Airif sendiri.

## Warna (peran)
| Token | Nilai | Peran |
|---|---|---|
| `--bg` | #0e1116 | latar halaman (sama dengan tema gelap Airif) |
| `--surface` | #171b22 | kartu key, panel |
| `--sunken` | #1f242d | kolom isian, batang statistik kosong |
| `--line` | #2a303a | garis tepi |
| `--text` / `--muted` | #e8ecf1 / #8d97a6 | teks utama / keterangan |
| `--accent` | #35c2a8 | tombol utama, batang statistik, paket aktif (hijau-teal Airif, bukan biru) |
| `--warn` | #f0b252 | peringatan pindah premium |
| `--danger` | #ff7b7b | hapus, error |
Kontras teks utama di atas latar lebih dari 12:1; `--muted` di atas kartu sekitar 5:1.

## Huruf
Satu keluarga: tumpukan sistem (`system-ui`), tanpa memuat font luar. Skala: 12, 13, 15, 18, 24 px; bobot 400 dan 600. Key dan kode memakai `ui-monospace`.

## Jarak dan bentuk
Skala 4: 4, 8, 12, 16, 24, 32. Lebar isi 880 px. Radius 12 px untuk kartu, 8 px untuk tombol dan isian. Tanpa bayangan; kedalaman dari garis tepi.

## Komponen
- Tombol: utama (isi `--accent`), sekunder (garis), bahaya (teks merah). Ada keadaan hover, fokus (cincin 2 px `--accent`), dan nonaktif.
- Kartu key: nama, `airif_…xxxx`, lencana paket, tanggal dibuat, batang pemakaian per 4 jam, tombol Salin / Statistik / Billing / Hapus.
- Tab: Key saya, Billing, Redeem, Owner (Owner hanya setelah login).
- Statistik: 7 batang harian dalam SVG, nilai di tooltip dan di teks bantu layar.
- Gerak: hanya respons pada aksi (buka statistik); mengikuti `prefers-reduced-motion`.

# PLAYBLOX V1.2A — Clean Database Foundation

## Menjalankan di Windows / VS Code

1. Extract patch ke root project PLAYBLOX.
2. Gunakan Node.js 22 LTS (atau versi yang kompatibel dengan Next.js) dan npm.
3. Jalankan:

```bash
npm ci
npm run dev
```

Buka http://localhost:3000. Untuk production validation:

```bash
npm run typecheck
npm run test:catalog
npm run test:foundation
npm run build
npm run start
```

Jika port 3000 sedang dipakai, tutup server lama atau gunakan port yang ditampilkan terminal Next.js. Tidak ada `.env.local` yang diperlukan untuk demo. Untuk koneksi Supabase, ikuti panduan V1.2A.

## Routes

| URL | Isi |
| --- | --- |
| `/` | Homepage, featured carousel, kategori, Robux strip, promo, katalog produk, panduan, FAQ |
| `/robux` | Metode contoh, nominal paket/custom, ringkasan pembelian |
| `/games` | Katalog game dan global search |
| `/games/fish-it` | Katalog game tertentu, filter, sorting |
| `/products/fish-it-vip` | Detail produk, username demo, quantity |
| `/cart` | Keranjang lokal, quantity dan hapus |
| `/checkout` | Checkout simulasi |
| `/track` | Tracking simulasi; coba `PBX-DEMO-001` |
| `/login`, `/register` | Preview formulir akun |
| `/help` | Panduan, privasi demo dan ketentuan demo |

## Demo walkthrough

- Cari Fish It dari global search dan pilih produk.
- Tambah produk dari katalog atau halaman detail. Gunakan `player_demo` untuk username.
- Buka keranjang, ubah quantity, lalu checkout. Pilih metode simulasi, centang persetujuan demo dan buat pesanan.
- Tracking akan membuka order yang baru dibuat. Status tidak pernah menandakan pembayaran sungguhan.
- Ganti tema melalui ikon bulan/matahari. Keranjang dan tema bertahan di browser jika localStorage tersedia.

## Stack

Next.js App Router, React 19, TypeScript strict, Tailwind CSS v4, Lucide React, Embla Carousel, next-themes, Zustand. Reusable primitives lokal; belum memasang shadcn/ui atau Motion. Transisi ringan menggunakan CSS. Font tetap Outfit dan DM Sans melalui next/font. PGlite digunakan hanya untuk test database lokal in-memory, bukan untuk storefront.

## Editing

- `lib/catalog.ts`: data game, produk, nominal, harga ilustrasi, path artwork.
- `public/art/`: aset dan placeholder lokal yang ada. Pertahankan artwork berizin milikmu serta path yang dirujuk; art yang hilang menggunakan fallback UI.
- `app/styles/`: base tokens, chrome, storefront, commerce, responsive.
- `components/`: layout, UI primitives, katalog, purchase flow, transaction demo.
- `docs/PLAYBLOX_V1.2A_SETUP.md`: migration, verifikasi database, dan koneksi.

## Important

Prototype hanya untuk local UI development. Tidak ada autentikasi, backend, payment gateway, pengiriman asli, stok, review, atau statistik penjualan nyata. Semua harga dan daftar produk contoh. Jangan memasukkan data asli. Jangan gunakan untuk transaksi produksi sebelum verifikasi kebijakan Roblox, legal, merchant onboarding, security, dan end-to-end QA. Metode pengiriman yang membutuhkan kredensial Roblox tidak diimplementasikan.

V1.2A menyediakan migration schema kosong, verifikasi owner, dan read-only public API probe. Lihat panduan setup untuk langkah menerapkan migration. Produksi tetap belum aktif.

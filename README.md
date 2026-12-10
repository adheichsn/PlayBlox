# PLAYBLOX V1.0.0 — Blue Marketplace Foundation

Full rebuild, bukan patch V0.1. Ruang demo sudah tidak ada. Root `/` adalah marketplace PLAYBLOX.

## Menjalankan di Windows / VS Code

1. Extract ZIP dan buka folder `playblox-v1`.
2. Gunakan Node.js 22 LTS (atau versi yang kompatibel dengan Next.js) dan npm.
3. Jalankan:

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Untuk production validation:

```bash
npm run typecheck
npm run build
npm run start
```

Jika port 3000 sedang dipakai, tutup server lama atau gunakan port yang ditampilkan terminal Next.js. Tidak ada `.env` yang diperlukan untuk demo.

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

Next.js App Router, React 19, TypeScript strict, Tailwind CSS v4, Lucide React, Embla Carousel, next-themes, Zustand. Reusable primitives lokal; belum memasang shadcn/ui atau Motion. Transisi ringan menggunakan CSS. Font stack menggunakan Plus Jakarta Sans / Inter jika tersedia pada perangkat, dengan fallback Arial. Tidak menyertakan font eksternal; siapkan font berlisensi dan integrasikan pada tahap polishing.

## Editing

- `lib/catalog.ts`: data game, produk, nominal, harga ilustrasi, path artwork.
- `public/art/`: 23 SVG original ilustratif. Bukan thumbnail resmi Roblox atau icon resmi gamepass. Ganti dengan aset resmi/berizin milikmu ketika tersedia; pertahankan rasio 16:9 atau 1:1.
- `app/styles/`: base tokens, chrome, storefront, commerce, responsive.
- `components/`: layout, UI primitives, katalog, purchase flow, transaction demo.
- `docs/DESIGN_SYSTEM.md`, `docs/QA.md`: acuan desain dan catatan pengujian.

## Important

Prototype hanya untuk local UI development. Tidak ada autentikasi, backend, payment gateway, pengiriman asli, stok, review, atau statistik penjualan nyata. Semua harga dan daftar produk contoh. Jangan memasukkan data asli. Jangan gunakan untuk transaksi produksi sebelum verifikasi kebijakan Roblox, legal, merchant onboarding, security, dan end-to-end QA. Metode pengiriman yang membutuhkan kredensial Roblox tidak diimplementasikan.

Build Next.js dan typecheck dengan dependency sebenarnya belum berhasil dijalankan dalam lingkungan pembuatan karena registry npm tidak dapat diakses. Tidak ada lockfile karena npm install belum dapat dilakukan. Jalankan validasi di mesin lokal sebelum deployment.

# Absensi

Aplikasi absensi sederhana (Next.js 16 + shadcn/ui): foto selfie + lokasi GPS dengan stempel peta OpenStreetMap ala MapCamera.

## Menjalankan (lokal)

```bash
npm install
cp .env.example .env.local   # isi DATABASE_URL & ganti ADMIN_PASSWORD
npm run dev
```

- Halaman user: `http://localhost:3000`
- Halaman admin: `http://localhost:3000/admin` (password dari `ADMIN_PASSWORD`, default `admin123`)

Butuh Postgres. Contoh cepat pakai Docker:

```bash
docker run -d --name absensi-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=absensi -p 55432:5432 postgres:17-alpine
# DATABASE_URL=postgres://postgres:dev@localhost:55432/absensi
```

Tabel dibuat otomatis saat request pertama. Tanpa `BLOB_READ_WRITE_TOKEN`, foto disimpan di `data/photos/`.

> Kamera & GPS hanya jalan di **HTTPS** atau `localhost`.

## Deploy ke Vercel

1. Import repo ini di Vercel.
2. Di **Project → Storage**, tambahkan **Neon (Postgres)** dan **Blob** (akses *Private*), hubungkan ke project.
   Vercel otomatis mengisi `DATABASE_URL` dan `BLOB_READ_WRITE_TOKEN`.
3. Tambahkan env `ADMIN_PASSWORD`.
4. Deploy.

## Cara kerja

- Nama + ID user disimpan di `localStorage` perangkat, dan didaftarkan ke server.
- Saat absen: kamera live + GPS, alamat dari Nominatim, peta dari tile OSM (lewat proxy `/api/geocode` dan `/api/tile`).
  Foto disimpan dengan stempel: peta mini, nama, jenis (masuk/pulang), alamat, koordinat, waktu.
- Data di Postgres (`users`, `attendance`), foto di Vercel Blob (privat, disajikan lewat `/api/photos/[id]`).

# Absensi

Aplikasi absensi sederhana (Next.js 16 + shadcn/ui): foto selfie + lokasi GPS dengan stempel peta OpenStreetMap ala MapCamera.

## Menjalankan

```bash
npm install
cp .env.example .env.local   # ganti ADMIN_PASSWORD
npm run dev
```

- Halaman user: `http://localhost:3000`
- Halaman admin: `http://localhost:3000/admin` (password dari `ADMIN_PASSWORD`, default `admin123`)

> Kamera & GPS hanya jalan di **HTTPS** atau `localhost`. Untuk coba di HP, pakai HTTPS
> (mis. `npx next dev --experimental-https` atau tunnel seperti ngrok/cloudflared).

## Cara kerja

- Nama + ID user disimpan di `localStorage` perangkat, dan didaftarkan ke server.
- Saat absen: kamera live + GPS, alamat dari Nominatim, peta dari tile OSM (keduanya lewat proxy `/api/geocode` dan `/api/tile`).
  Foto disimpan dengan stempel: peta mini, nama, jenis (masuk/pulang), alamat, koordinat, waktu.
- Data tersimpan di `data/db.json`, foto di `data/photos/` (folder `data/` di-gitignore).
  Ini cocok untuk server dengan disk persisten (VPS/Docker); **tidak** untuk serverless seperti Vercel.

# Chat-IN Meet

1. Buat proyek di https://cloud.livekit.io (SFU + TURN sudah termasuk).
2. Salin `.env.example` menjadi `.env`, isi URL, API key, dan secret.
3. Firebase Console (in-chat-9d734) > Authentication: Email/Password harus aktif.
4. Jalankan: `npm install` lalu `node --env-file=.env server.js`
5. Buka http://localhost:3000

Online: deploy ke hosting Node.js yang mendukung HTTPS (Render, Railway, Cloud Run, VPS).
Start command `npm start`, isi tiga variabel di atas pada pengaturan environment.
Tambahkan domainnya di Firebase > Authentication > Authorized domains.
Hosting statis saja tidak cukup. Jangan pernah menaruh API secret di index.html.

# Poyraz & Lodos

Tarayıcıda oynanan, takım tabanlı, çok oyunculu özgün 3D nişancı oyunu. En fazla 5'e 5, boş yerleri botlar doldurur.

## Dosyalar

- `game.mjs`: oyun çekirdeği (odalar, turlar, vuruş, para). Ortamdan bağımsızdır.
- `bots.mjs`: bot yapay zekâsı.
- `public/shared.js`: harita, silahlar, hareket ve ağ paketi. Sunucu ile tarayıcı aynı dosyayı kullanır.
- `public/`: tarayıcı tarafı (`client.js` ağ, girdi ve arayüz; `world.js` görseller; `sound.js` sesler).
- `worker.mjs`, `wrangler.jsonc`: Cloudflare sürümü (tek bir Durable Object).
- `server.mjs`: aynı oyunun Node.js sunucusu.

## Çalıştırma ve yayınlama

- Bilgisayarda: `npm install`, sonra `npm start`. Adres: http://localhost:8377
- Cloudflare: bu klasörde `npx wrangler deploy`

# Checklist setiap update Lab Kimia Cilik

Sebelum commit, pastikan hal-hal ini TETAP ada setelah file update dari Indra diterapkan:

1. **Mode layar penuh** (permintaan tetap): `fullscreen.js` ada, dimuat di `index.html` (`<script src="fullscreen.js">` setelah `app.js`), dan tercantum di `SHELL` pada `sw.js`. Tombol ⛶ muncul di header. `manifest.webmanifest` memakai `display: fullscreen`.
2. Tombol 📚 kembali ke rak (`href="../../"`) di header.
3. `tailwind.css` dibangun ulang (kelas baru), `style.css` ikut, `sw.js` `VERSION` dinaikkan.
4. Kunci penyimpanan koleksi `lab_kimia_cilik_disc_v1` tidak berubah.

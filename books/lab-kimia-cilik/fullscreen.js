/* MODE LAYAR PENUH (wajib dipertahankan di setiap update Lab Kimia Cilik; lihat UPDATE-CHECKLIST.md).
   File ini membuat tombol sendiri, jadi cukup pastikan <script src="fullscreen.js"> ada di index.html. */
(function () {
  const de = document.documentElement;
  const canFS = !!(de.requestFullscreen || de.webkitRequestFullscreen);
  const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  let wake = null;

  const toast = msg => { try { if (typeof showToast === 'function') showToast(msg); } catch (e) {} };
  async function keepAwake() {
    try { if ('wakeLock' in navigator && isFS()) wake = await navigator.wakeLock.request('screen'); } catch (e) {}
  }
  function release() { try { wake && wake.release(); } catch (e) {} wake = null; }

  async function toggle() {
    if (isFS()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (!canFS) { toast('📲 Di iPhone: Bagikan → Tambah ke Layar Utama untuk layar penuh'); return; }
    try { await (de.requestFullscreen || de.webkitRequestFullscreen).call(de); } catch (e) { toast('Layar penuh tidak bisa dibuka di sini'); }
  }

  function sync() {
    const on = isFS();
    btn.textContent = on ? '🗗' : '⛶';
    btn.title = btn.ariaLabel = on ? 'Keluar dari layar penuh' : 'Layar penuh';
    on ? keepAwake() : release();
  }

  const btn = document.createElement('button');
  btn.id = 'btn-fullscreen'; btn.type = 'button';
  btn.className = 'btn-toy w-10 h-10 rounded-2xl bg-sky-100 text-sky-700 border-2 border-sky-300 flex items-center justify-center text-xl font-bold';
  btn.addEventListener('click', toggle);
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

  const host = document.getElementById('btn-voice-style');
  if (host && host.parentNode) host.parentNode.appendChild(btn);
  else { btn.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:45'; document.body.appendChild(btn); }
  if (standalone) btn.style.display = 'none'; // sudah layar penuh sebagai aplikasi terpasang
  sync();
})();

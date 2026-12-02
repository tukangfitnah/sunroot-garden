# BUILD_LOG — Sunroot Garden

- **Lomba:** make.fun `best-gardening-game-20261201-2200` — "Make the best gardening game" ($100, 50 tempat, juara 1 $20, fee $0)
- **Entri / repo:** **Sunroot Garden** → repo baru `tukangfitnah/sunroot-garden` (nama segar, dipilih setelah lomba dibuka 2 Des 2026 05:10 WIB)
- **Dibangun:** 2 Des 2026, ~05:20–06:00 WIB (sesi builder; deadline entri 3 Des 2026 05:00 WIB)
- **Status:** PERBAIKAN AUDIT SELESAI (2 Des 2026 ~06:15 WIB) — menunggu audit ulang independen. Belum di-push, belum di-submit (sesuai gerbang audit Bos).

## Keputusan desain

Rin si tukang kebun merawat 24 bed (6×4) selama 4 musim × 7 hari (hari = 45 detik).
Tanaman: Selada 2 hari, Wortel 3, Tomat 4, Labu 5 — tiap musim menganak-emaskan satu
tanaman (+50% harga jual) dan menetapkan target koin musim (60/110/160/90) dengan bonus.

Pelajaran Glimmergrove yang diterapkan (juri menilai dari screenshot + ringkasan sumber):
- (a) Tujuan terlihat: banner pesanan pasar berprogres (`Tomat 0/2 • Selada 2/2`,
  hadiah + hari tersisa) + target musim `86/110 koin` + skor selalu di HUD.
- (b) 3 gangguan, 3 counter berbeda: gulma → Cangkul; kutu daun → Semprot
  (muatan terbatas); tanah kering / hari kering → Kendi air (tangki terbatas, isi gratis di sumur).
- (c) Upgrade alat + sink berulang: Kendi Kuningan 60 koin (tangki 160, 8 air/bed),
  Cangkul Emas 50 koin (gulma 3×3); benih, pupuk, dan isi semprotan dibeli dari hasil panen.
- (d) 4 screenshot komposisi BERBEDA: title screen, kebun ramai, pasar + inventaris penuh,
  panen besar musim gugur dengan pop-up "PESANAN SELESAI +119".
- (e) 5 sistem di HUD: skor, koin, kalender musim 28 hari, tangki air, energi (+ target & pesanan).

Teknik (skill lokal yang dipakai): game-architecture (fixed timestep 60 Hz, GameState
terpusat, aksi sebagai fungsi murni di world.js), procedural-gen (mulberry32, satu stream
per sistem), game-progression (kurva ekonomi + pesanan sebagai state machine),
game-inventory (template/instance benih & panen, transaksi jual/beli atomik),
game-performance (tanpa alokasi di hot loop, partikel ber-batas 300),
game-audio (synth WebAudio prosedural, tanpa file audio), game-save (localStorage
berversi + backup, autosave tiap ganti hari + saat tab hide, skor terbaik terpisah).

## Verifikasi (headless Chrome 155, CDP driver `~/workspace/makefun/sunroot-cdp.mjs`)

Playtest interaktif (2 Des 2026 ~05:45 WIB), semua lewat keyboard + mouse asli:
- Title → Enter → playing; Tanam (1) + klik bed → Selada tertanam, benih 4→3.
- Siram (2) + klik → kelembapan 55→100, air 100→88. Tidur (N) 2× → hari 3,
  pertumbuhan 0→1→2 = matang. Panen (5) + klik → Panen Selada ×1, bed kosong.
- Pasar (M) → panel terbuka, tombol tutup → kembali bermain. Jeda (P) ↔ lanjut.
- Save/load: autosave setelah ganti hari → reload → title menampilkan "LANJUTKAN
  SIMPANAN (C)" → tekan C → bermain lagi di hari 2, state utuh.
- **0 console error, 0 unhandled rejection** di semua run.
- **0 network request** di luar localhost: hanya 9 file lokal (`index.html` + 8 modul JS).
- Perf (headless SwiftShader, software rendering): rata-rata 19,0 ms/frame, p95 18,9 ms
  (angka ini didominasi interval rAF + render software; di browser GPU nyata jauh di bawah).
- `main.ts` 2× ke direktori berbeda → `dossier.json` byte-identik
  (sha256 `951797f2…7c8de`), 700.247 byte, 10 file sumber (87.741 byte, semua masuk penuh
  di bawah cap teks 160 KiB), 4 gambar, cover = gambar pertama.
- Screenshot deterministik: tiap `?shot=` + `?seed=1` diambil 2× (tunggu 1,2 dtk vs 2,5 dtk)
  → hash JPEG identik (jam simulasi dibekukan untuk shot via `state.frozen`).
- Screenshot final: 1280×720 JPEG, 86.718 / 138.204 / 90.173 / 141.455 byte (batas 256 KiB).

Perbaikan selama build (ditemukan dari screenshot, bukan dari teori):
- `PLOTS_COLS` tidak diimpor di render.js → exception, render berhenti di langit (diperbaiki).
- Banner pesanan menabrak teks target; panel log menutupi bed; label bed bertumpuk
  dengan pip pertumbuhan; teks Semprot/Pupuk menabrak slot Labu; header pasar tertutup
  tab — semua diperbaiki dan di-screenshot ulang (v1 → v2 → v3).

## Fix session (audit independen, 2 Des 2026 ~06:00–06:20 WIB)

Vonis audit: TIDAK LOLOS — 1 bug blocking (B1) + temuan minor. Semua diperbaiki di bawah ini.

- **[B1] Game terkirim dalam keadaan `frozen`.** Akar: `main.js` memanggil
  `stageShot(shot || 'title', seed)` bahkan tanpa `?shot=`, dan `stageShot()` set
  `state.frozen = true` untuk semua load; loop melewati movement/update/autosave saat
  frozen dan tidak ada kode yang pernah membersihkannya. Perbaikan (3 lapis):
  (1) `main.js`: `shot ? stageShot(shot, seed) : createWorld(seed)` — shot hanya
  di-stage bila `?shot=` benar-benar ada; (2) `world.js` `createWorld()` kini punya
  key `frozen: false`; (3) `resetInPlace()` dan `onContinue` di `main.js` set
  `frozen = false` eksplisit (sabuk + pengaman — reset tidak lagi bisa mewarisi
  frozen dari state staged). Mode `?shot=` tetap membeku (frozen=true, dayTime
  tetap di nilai staged) untuk screenshot deterministik — diverifikasi.
- **[M1] Angka BUILD_LOG dibetulkan:** dossier aktual 706.184 byte (bukan 705.701);
  screenshot aktual 93.994 / 138.176 / 90.173 / 139.498 byte (shot #1/#3 tertukar di
  klaim lama). Setelah fix, angka terbaru: dossier 700.247 byte, screenshot
  86.718 / 138.204 / 90.173 / 141.455 byte (lihat "Verifikasi" — semua diperbarui).
- **[M2] README:** janji "or open game/index.html directly" dihapus — dari `file://`
  modul ES diblokir CORS; cara main yang benar hanya lewat server statis.
- **[M4] Kosmetik:** semua pop-up kini digambar di atas pill gelap semi-transparan
  (`drawFx`, lebar diukur dari teks) sehingga tidak pernah menabrak label bed;
  pop-up "PESANAN SELESAI +119" di shot 4 dipindah ke (640, 254) — jalur antar baris
  bed, bersih dari label; overlay judul diperkuat 0,45 → 0,62 dan blok judul
  digeser sedikit ke atas sehingga judul tidak lagi menumpuk di atas bed.
- **[M6] Kosmetik:** kendi air di tangan Rin diperbesar ~1,5× (badan 18×14 → 26×20 px,
  corong lebih panjang, gagang lebih besar) — terlihat jelas di shot 2/4.

Verifikasi pasca-fix (headless Chrome 155, CDP driver, dari NOL, profil segar):
- Load tanpa `?shot=`: `frozen=false`, fase title, `time` berjalan (2,55 → 4,57 dtk),
  `dayTime` tetap 0 di title. Enter → playing, `frozen=false`.
- WASD: tahan D 700 ms → Rin x 640 → 856 (kecepatan ~270 px/dtk), `moving=true`.
- Klik bed 0 (alat Tanam): Rin berjalan ke (216, 272) dan menanam Selada,
  benih Selada 4 → 3, `dayTime` 6,77 dtk.
- Siram: kelembapan 55 → 100, air 100 → 88, energi 93.
- Tidur (N) 2×: hari 1 → 2 → 3; pertumbuhan Selada 0 → 1 → 2 (matang);
  kelembapan 65 → 70; save lokal ada (`save: true` — autosave ganti hari jalan).
- Panen: Panen Selada ×1, bed kosong, `stats.harvested=1`. Pasar (M) buka/tutup OK.
- Reload → title `hasSave=true` → tekan C → playing lagi di hari 3, panen Selada ×1
  utuh, `frozen=false`, `dayTime` berjalan (0,73 → 2,23 dtk).
- `?shot=` (4 adegan): `frozen=true`, `dayTime` tetap di nilai staged (0/18/9/24).
- Determinisme: `main.ts` 2× → `dossier.json` byte-identik
  (sha256 `951797f2…7c8de`, 700.247 byte). Keempat screenshot diambil 2×
  (1,2 dtk vs 2,5 dtk) → hash JPEG identik; file dikirim = file hasil regenerasi
  (title 7dcf50f0…, garden 69571d18…, market 50b6c81b… — tidak berubah,
  harvest 18a47aab…).
- **0 console error, 0 unhandled rejection, 0 network request non-localhost** di
  semua run (playtest + 8 run screenshot).

## Cara mereproduksi

```
node serve.ts --port 8080            # http://localhost:8080
node ~/workspace/makefun/sunroot-cdp.mjs "http://localhost:8080/index.html?shot=garden&seed=1" \
  '[{"type":"wait","ms":1200},{"type":"shot","file":"/tmp/x.jpg"}]'
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts   # menulis /tmp/out/dossier.json
```

## Batasan yang diketahui

- `file://` + ES module diblokir CORS oleh Chrome — berlaku juga untuk starter kit
  (sama-sama `type="module"`); game dijalankan lewat server statis, sesuai aturan kit
  dan seperti saat di-host di makefun.gg.
- Satu `Math.random()` di `audio.js` hanya untuk variasi pitch SFX (presentasi, bukan
  state simulasi); semua keacakan gameplay memakai RNG ber-seed.
- Musik pentatonik adaptif berjalan lewat scheduler WebAudio; di headless tanpa gesture
  AudioContext tetap suspended (by design — unlock saat gestur pertama).

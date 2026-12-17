# Panduan Membuka di Antigravity & Alur Presentasi
**Tugas Besar Analisis Kompleksitas Algoritma — Semester Ganjil 2026/2027**
Topik 47 (Baris 51) | Kelas `IF-49-09` (`YRM`) | Algoritma: **0/1 Knapsack** — $O(n \cdot W)$

---

## 1. Struktur Folder Proyek (Sengaja Dipisah Rapi Agar Mudah Dipelajari)

```text
tubas-aka-knapsack/
├── index.html                  # Antarmuka utama 5 tab (langsung bisa dibuka!)
├── style.css                   # Desain bersih, mode gelap & mode proyektor
├── js/
│   ├── knapsack.js             # [FILE INTI] Kode Iteratif, Rekursif Memo (Array/Sparse), & Naif
│   ├── dataset.js              # Pemuat creditcard.csv (chunked) + aturan transformasi Amount→w_i
│   ├── benchmark.js            # Timer multi-run, batching input kecil, mean/median, ekspor CSV
│   ├── chart.js                # Grafik garis & batang SVG interaktif (100% offline, tanpa CDN!)
│   └── app.js                  # Pengendali tombol, tab, tooltip & animasi tabel DP mini
├── contoh_format_creditcard.csv # Data contoh berformat persis Kaggle untuk uji fitur upload
└── PANDUAN_ANTIGRAVITY_DAN_PRESENTASI.md
```

**Keunggulan untuk Antigravity:**
- **Nol setup compiler (`g++`) dan nol `npm install`** — tidak bergantung internet, tidak bergantung CDN.
- Memakai `<script src="js/...">` klasik (bukan ES module), jadi **berjalan mulus baik lewat klik dua kali `index.html` (`file://`) maupun lewat Live Server di Antigravity**.

---

## 2. Cara Menjalankan di Antigravity

1. Ekstrak file ZIP sehingga menjadi folder `tubas-aka-knapsack`.
2. Buka Antigravity → **Open Folder** → pilih folder `tubas-aka-knapsack`.
3. Pilih salah satu cara menjalankan:
   - **Paling cepat:** Buka File Explorer, klik dua kali `index.html` (terbuka di browser default, langsung jalan!).
   - **Dari terminal Antigravity (opsional, jika mau pakai `localhost`):**
     ```bash
     python -m http.server 8000
     ```
     Lalu buka `http://localhost:8000` di browser. (Tekan `Ctrl+C` untuk menghentikan.)
4. Untuk pengujian laporan final dengan dataset asli Kaggle:
   - Unduh `creditcard.csv` dari `kaggle.com/datasets/mlg-ulb/creditcardfraud`.
   - Seret file tersebut ke kotak upload di **Tab 1 (Ringkasan & Demo Konsep)**.

---

## 3. File Mana yang Dibuka Jika Dosen Bertanya Kodingan?

| Pertanyaan Dosen | File yang Dibuka di Antigravity | Bagian / Fungsi |
| :--- | :--- | :--- |
| "Tunjukkan algoritma iteratifnya" | `js/knapsack.js` | `jalankanIteratif()` |
| "Tunjukkan algoritma rekursifnya" | `js/knapsack.js` | `jalankanRekursifMemoArray()` & `jalankanRekursifMemoSparse()` |
| "Di mana rekursif murni O(2^n)?" | `js/knapsack.js` | `jalankanRekursifNaif()` |
| "Bagaimana cara mengubah CSV Kaggle jadi bobot & profit?" | `js/dataset.js` | `muatFileKaggleCSV()` & `hitungYieldDeterministik()` |
| "Bagaimana cara memastikan timer tidak 0 ms pada n kecil?" | `js/benchmark.js` | `hitungBatchDP()` & `ukurSatuAlgoritma()` |

---

## 4. Urutan Demo Presentasi (± 5–7 Menit)

Aktifkan **Mode Presentasi** (tekan tombol `P` di keyboard) agar font otomatis membesar untuk proyektor kelas.

1. **Menit 0–1 — Tab 1 (`1`):** Jelaskan studi kasus portofolio investasi/tabungan, tunjukkan rumus transformasi `Amount -> w_i` dan `Yield -> v_i` (filter `Class == 0`), lalu klik **Putar Otomatis** pada *Demo Interaktif Tabel DP (5 Produk, W=7)* agar audiens langsung paham konsep 0/1 Knapsack.
2. **Menit 1–3 — Tab 2 (`2`):** Tunjukkan grafik hasil preset **Demo Cepat Presentasi**. Klik tombol **Log₁₀** lalu **Jumlah Operasi** untuk memperlihatkan kontras tajam antara `O(n·W)` (Iteratif & Memo) vs `O(2^n)` (Naif). Lalu ganti Mode Pengujian ke **Uji Pseudo-Polynomial (Variasi W, n tetap)** dan klik **Jalankan Benchmark**.
3. **Menit 3–4 — Tab 3 (`3`):** Klik **Bandingkan 3 Skenario** pada mode *Array Penuh* (sorot bahwa waktu Best Case masih terikat inisialisasi `-1`!), lalu ganti ke *Sparse Map* dan klik ulang untuk menunjukkan Best Case turun menjadi `O(n)`.
4. **Menit 4–5 — Tab 4 (`4`):** Minta dosen menyebutkan `n` dan `W` acak (misal `n=25, W=150`), klik **Hitung & Pilih Produk**, tunjukkan badge **IDENTIK** dan daftar produk yang masuk portofolio.
5. **Menit 5–7 — Tab 5 (`5`):** Tutup dengan perbandingan pseudocode, notasi Sigma, relasi rekurensi, dan kesimpulan kapan memakai Iteratif (default terbaik untuk produksi/data besar) vs Rekursif Memo.

---

## 5. Catatan untuk Laporan Akhir
- Gunakan tombol **CSV** dan **PNG / SVG** di Tab 2 untuk memasukkan tabel dan grafik tajam langsung ke dokumen laporan Word/PDF dan slide presentasi Canva.
- Pastikan saat mengambil data final untuk laporan, unggah **`creditcard.csv` asli dari Kaggle** (bukan data simulasi) dan tuliskan di metodologi bahwa pengujian dijalankan menggunakan JavaScript di browser dengan teknik *warm-up*, *batch repetition*, dan rata-rata multi-run.

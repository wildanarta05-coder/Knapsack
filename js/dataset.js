/* ==========================================================================
   MODUL 1: PEMUATAN DATASET & TRANSFORMASI KE MASALAH 0/1 KNAPSACK
   --------------------------------------------------------------------------
   Sumber Asli : Credit Card Fraud Detection Dataset (Kaggle: mlg-ulb/creditcardfraud)
   Aturan Pemetaan (Deterministik & Reproducible):
     1. Filter transaksi valid: Class == 0 dan Amount > 0
     2. Bobot / Modal (w_i) = max(1, round(Amount / faktorSkala))
     3. Yield (2% - 15%)    = 0.02 + 0.13 * sigmoid(0.4*V1 + 0.35*V2 + 0.25*V3)
     4. Profit / Return (v_i) = round(Amount * Yield, 2)
   ========================================================================== */

window.AKA = window.AKA || {};

window.AKA.Dataset = (function () {
  "use strict";

  // PRNG deterministik (Mulberry32) agar angka simulasi selalu konsisten saat demo ulang
  function buatGeneratorAcak(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hitungYieldDeterministik(v1, v2, v3) {
    let skor = 0.4 * v1 + 0.35 * v2 + 0.25 * v3;
    if (skor > 20) skor = 20;
    if (skor < -20) skor = -20;
    const sigmoid = 1 / (1 + Math.exp(-0.5 * skor));
    return 0.02 + 0.13 * sigmoid; // Rentang realistis: 2% s.d. 15%
  }

  function pecahBarisCSV(baris) {
    const kolom = [];
    let sel = "";
    let dalamKutip = false;
    for (let i = 0; i < baris.length; i++) {
      const ch = baris[i];
      if (ch === '"') {
        dalamKutip = !dalamKutip;
      } else if (ch === "," && !dalamKutip) {
        kolom.push(sel);
        sel = "";
      } else if (ch !== "\r") {
        sel += ch;
      }
    }
    kolom.push(sel);
    return kolom;
  }

  // Menghasilkan data simulasi menyerupai distribusi miring kolom Amount pada Kaggle
  function buatDataSimulasi(jumlah = 4000, faktorSkala = 10, seed = 20260947) {
    const rand = buatGeneratorAcak(seed);
    const data = [];
    for (let i = 1; i <= jumlah; i++) {
      const u = rand();
      // Mayoritas transaksi bernominal kecil-menengah (right-skewed seperti Amount asli)
      const amount = Math.round((10 + Math.pow(u, 2.3) * 1800) * 100) / 100;
      const v1 = rand() * 4 - 2;
      const v2 = rand() * 4 - 2;
      const v3 = rand() * 4 - 2;
      const yieldVal = hitungYieldDeterministik(v1, v2, v3);
      const bobot = Math.max(1, Math.round(amount / faktorSkala));
      const profit = Math.round(amount * yieldVal * 100) / 100;

      data.push({
        id: i,
        nominalAsli: amount,
        bobot: bobot,
        persenYield: Math.round(yieldVal * 10000) / 100,
        keuntungan: profit,
        v1: Math.round(v1 * 1000) / 1000,
        v2: Math.round(v2 * 1000) / 1000,
        v3: Math.round(v3 * 1000) / 1000
      });
    }
    return data;
  }

  // Membaca file CSV besar (creditcard.csv ~150MB) secara bertahap per chunk agar UI tidak freeze
  function muatFileKaggleCSV(file, opsi = {}) {
    const faktorSkala = opsi.faktorSkala || 10;
    const maksBaris = opsi.maksBaris || 8000;
    const onProgress = opsi.onProgress || function () {};
    const CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB per potongan baca

    return new Promise((resolve, reject) => {
      let offset = 0;
      let sisaBaris = "";
      let headerSudah = false;
      let idxV1 = -1, idxV2 = -1, idxV3 = -1, idxAmount = -1, idxClass = -1;
      let totalTerbaca = 0;
      let dilewatiFraud = 0;
      let dilewatiNol = 0;
      const hasil = [];

      const reader = new FileReader();

      function prosesHeader(barisHeader) {
        const header = pecahBarisCSV(barisHeader).map((h) => h.trim());
        idxV1 = header.indexOf("V1");
        idxV2 = header.indexOf("V2");
        idxV3 = header.indexOf("V3");
        idxAmount = header.indexOf("Amount");
        idxClass = header.indexOf("Class");
        if (idxAmount === -1 || idxClass === -1) {
          throw new Error("Kolom wajib 'Amount' atau 'Class' tidak ditemukan pada header CSV.");
        }
        headerSudah = true;
      }

      function prosesBarisData(baris) {
        if (!baris || hasil.length >= maksBaris) return;
        const kol = pecahBarisCSV(baris);
        const indeksMaks = Math.max(idxAmount, idxClass);
        if (kol.length <= indeksMaks) return;

        totalTerbaca++;
        const kelas = parseInt(kol[idxClass], 10);
        if (kelas !== 0) {
          dilewatiFraud++;
          return;
        }
        const amount = parseFloat(kol[idxAmount]);
        if (!Number.isFinite(amount) || amount <= 0) {
          dilewatiNol++;
          return;
        }

        const v1 = idxV1 >= 0 ? parseFloat(kol[idxV1]) || 0 : 0;
        const v2 = idxV2 >= 0 ? parseFloat(kol[idxV2]) || 0 : 0;
        const v3 = idxV3 >= 0 ? parseFloat(kol[idxV3]) || 0 : 0;

        const yieldVal = hitungYieldDeterministik(v1, v2, v3);
        const bobot = Math.max(1, Math.round(amount / faktorSkala));
        const profit = Math.round(amount * yieldVal * 100) / 100;

        hasil.push({
          id: hasil.length + 1,
          nominalAsli: Math.round(amount * 100) / 100,
          bobot: bobot,
          persenYield: Math.round(yieldVal * 10000) / 100,
          keuntungan: profit,
          v1: Math.round(v1 * 1000) / 1000,
          v2: Math.round(v2 * 1000) / 1000,
          v3: Math.round(v3 * 1000) / 1000
        });
      }

      function bacaChunkBerikutnya() {
        const blob = file.slice(offset, offset + CHUNK_SIZE);
        reader.readAsText(blob);
      }

      reader.onerror = () => reject(new Error("Gagal membaca file CSV."));

      reader.onload = (e) => {
        try {
          const teks = sisaBaris + (e.target.result || "");
          const daftarBaris = teks.split("\n");
          sisaBaris = offset + CHUNK_SIZE < file.size ? daftarBaris.pop() : "";

          for (let i = 0; i < daftarBaris.length; i++) {
            const baris = daftarBaris[i].trim();
            if (!baris) continue;
            if (!headerSudah) {
              prosesHeader(baris);
            } else {
              prosesBarisData(baris);
              if (hasil.length >= maksBaris) break;
            }
          }

          offset += CHUNK_SIZE;
          const persen = Math.min(
            100,
            Math.round(Math.max(offset / file.size, hasil.length / maksBaris) * 100)
          );
          onProgress(persen, hasil.length);

          if (offset < file.size && hasil.length < maksBaris) {
            setTimeout(bacaChunkBerikutnya, 0);
          } else {
            if (hasil.length === 0) {
              reject(new Error("Tidak ada transaksi valid (Class == 0, Amount > 0) yang ditemukan."));
              return;
            }
            resolve({
              items: hasil,
              statistik: {
                namaFile: file.name,
                totalTerbaca,
                dilewatiFraud,
                dilewatiNol,
                totalValid: hasil.length,
                faktorSkala
              }
            });
          }
        } catch (err) {
          reject(err);
        }
      };

      bacaChunkBerikutnya();
    });
  }

  // Menghitung ulang bobot ketika user mengubah faktor skala tanpa upload ulang
  function terapkanSkalaUlang(sumber, faktorSkala) {
    return sumber.map((p) => ({
      ...p,
      bobot: Math.max(1, Math.round(p.nominalAsli / faktorSkala))
    }));
  }

  // Menyiapkan subset n item sesuai skenario pengujian (Normal / Best Case / Worst Case)
  function siapkanSampel(sumber, n, W, skenario, faktorSkala) {
    const rand = buatGeneratorAcak(20260947 + n * 31 + W * 7);
    const sampel = [];

    for (let i = 0; i < n; i++) {
      const asal = sumber[i % sumber.length];
      let bobot = asal.bobot;
      let nominal = asal.nominalAsli;
      let profit = asal.keuntungan;

      if (skenario === "best") {
        // Best Case untuk Top-Down DP (pruning cabang "ambil"):
        // Semua bobot produk melebihi kapasitas W sehingga cabang ambil tidak pernah dieksekusi.
        bobot = W + 1 + (i % 25);
        nominal = Math.round(bobot * faktorSkala * 100) / 100;
        profit = Math.round(nominal * (asal.persenYield / 100) * 100) / 100;
      } else if (skenario === "worst") {
        // Worst Case: semua bobot relatif kecil dan beragam terhadap W,
        // sehingga hampir seluruh kombinasi state (i, w) dalam tabel DP wajib dievaluasi.
        const batasAtas = Math.max(2, Math.min(W, Math.max(3, Math.floor(W / 4))));
        bobot = 1 + Math.floor(rand() * batasAtas);
        nominal = Math.round(bobot * faktorSkala * 100) / 100;
        profit = Math.round(nominal * (asal.persenYield / 100) * 100) / 100;
      }

      sampel.push({
        id: i + 1,
        nominalAsli: nominal,
        bobot: bobot,
        persenYield: asal.persenYield,
        keuntungan: profit
      });
    }
    return sampel;
  }

  // Menghasilkan 5 produk contoh kecil untuk Visualizer Tabel DP Step-by-Step
  function buatDataMiniVisualizer() {
    return [
      { id: 1, nama: "Deposito A", bobot: 2, keuntungan: 12 },
      { id: 2, nama: "Reksadana B", bobot: 3, keuntungan: 18 },
      { id: 3, nama: "Obligasi C", bobot: 4, keuntungan: 25 },
      { id: 4, nama: "Tabungan D", bobot: 5, keuntungan: 32 },
      { id: 5, nama: "SBN Ritel E", bobot: 1, keuntungan: 7 }
    ];
  }

  return {
    buatDataSimulasi,
    muatFileKaggleCSV,
    terapkanSkalaUlang,
    siapkanSampel,
    buatDataMiniVisualizer
  };
})();

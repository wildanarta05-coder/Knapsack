/* ==========================================================================
   MODUL 2: IMPLEMENTASI TIGA ALGORITMA 0/1 KNAPSACK
   --------------------------------------------------------------------------
   File ini sengaja ditulis paling bersih & diberi komentar langkah demi langkah
   agar mudah dipelajari dan langsung ditunjukkan ke dosen saat presentasi.

   Rekurensi dasar 0/1 Knapsack:
     K(i, w) = 0                                        jika i = 0 atau w = 0
     K(i, w) = K(i - 1, w)                              jika w_i > w
     K(i, w) = max( K(i - 1, w), v_i + K(i - 1, w-w_i) ) jika w_i <= w
   ========================================================================== */

window.AKA = window.AKA || {};

window.AKA.Knapsack = (function () {
  "use strict";

  const EPS = 1e-6;
  const BATAS_N_NAIF = 22;           // Mencegah tab browser freeze akibat O(2^n)
  const BATAS_STACK_REKURSIF = 2200; // Aman dari "Maximum call stack size exceeded"
  const BATAS_RAM_BYTE = 128 * 1024 * 1024; // 128 MB batas aman satu tabel Float64Array

  function hitungUkuranTabelByte(n, W) {
    return (n + 1) * (W + 1) * 8; // Float64Array = 8 byte per sel
  }

  /* ------------------------------------------------------------------------
     1. ALGORITMA ITERATIF — Bottom-Up Dynamic Programming (Tabulation)
        Basic operation  : perbandingan max(lewati, ambil) di dalam nested loop
        Jumlah operasi   : Sigma(i=1..n) Sigma(w=1..W) 1 = n * W
        Kompleksitas Waktu : Theta(n * W)  [Best Case = Worst Case]
        Kompleksitas Ruang : O(n * W)      [flat Float64Array, cache-friendly]
     ------------------------------------------------------------------------ */
  function jalankanIteratif(items, n, W, opsi = {}) {
    const memoriByte = hitungUkuranTabelByte(n, W);
    if (memoriByte > BATAS_RAM_BYTE) {
      return {
        dieksekusi: false,
        dilewati: true,
        catatan: `Tabel DP butuh ${(memoriByte / (1024 * 1024)).toFixed(1)} MB (> 128 MB)`
      };
    }

    const stride = W + 1;
    const dp = new Float64Array((n + 1) * stride); // Otomatis terisi 0
    let operasi = 0;

    // Isi tabel DP baris demi baris dari i = 1 sampai n
    for (let i = 1; i <= n; i++) {
      const wi = items[i - 1].bobot;
      const vi = items[i - 1].keuntungan;
      const rowCur = i * stride;
      const rowPrev = (i - 1) * stride;

      for (let w = 1; w <= W; w++) {
        operasi++;
        const lewati = dp[rowPrev + w];
        if (wi <= w) {
          const ambil = vi + dp[rowPrev + (w - wi)];
          dp[rowCur + w] = ambil > lewati ? ambil : lewati;
        } else {
          dp[rowCur + w] = lewati;
        }
      }
    }

    const maxProfit = dp[n * stride + W];
    let selectedIndices = [];
    let totalBobotTerpilih = 0;

    if (opsi.rekonstruksi) {
      let w = W;
      for (let i = n; i >= 1 && w > 0; i--) {
        const cur = dp[i * stride + w];
        const prev = dp[(i - 1) * stride + w];
        if (Math.abs(cur - prev) > EPS) {
          selectedIndices.push(i - 1);
          w -= items[i - 1].bobot;
          totalBobotTerpilih += items[i - 1].bobot;
        }
      }
      selectedIndices.reverse();
    }

    return {
      dieksekusi: true,
      dilewati: false,
      maxProfit,
      operasi,                // Tepat = n * W
      initOps: (n + 1) * stride,
      stateDihitung: operasi, // Seluruh sel terisi
      cacheHit: 0,
      maxDepth: 0,            // Iteratif tidak memakai call stack rekursif
      memoriByte,
      selectedIndices,
      totalBobotTerpilih,
      tabelDP: opsi.simpanTabel ? dp : null
    };
  }

  /* ------------------------------------------------------------------------
     2A. ALGORITMA REKURSIF + MEMOIZATION (Array Penuh) — Top-Down DP
         Kompleksitas Waktu :
           - Rekursi saja      : Best O(n) saat semua w_i > W; Worst O(n * W)
           - + init array memo : tetap Theta(n * W) karena .fill(-1) seluruh tabel!
         Kompleksitas Ruang : O(n * W) array memo + O(n) call stack
     ------------------------------------------------------------------------ */
  function jalankanRekursifMemoArray(items, n, W, opsi = {}) {
    if (n > BATAS_STACK_REKURSIF) {
      return {
        dieksekusi: false,
        dilewati: true,
        catatan: `n > ${BATAS_STACK_REKURSIF} (dicegah agar bebas stack overflow browser)`
      };
    }

    const memoriByte = hitungUkuranTabelByte(n, W);
    if (memoriByte > BATAS_RAM_BYTE) {
      return {
        dieksekusi: false,
        dilewati: true,
        catatan: `Tabel memo butuh ${(memoriByte / (1024 * 1024)).toFixed(1)} MB (> 128 MB)`
      };
    }

    const stride = W + 1;
    const memo = new Float64Array((n + 1) * stride);
    memo.fill(-1); // Catatan penting AKA: baris ini memakan waktu Theta(n * W)!
    const initOps = (n + 1) * stride;

    let operasi = 0;       // Total pemanggilan fungsi rekursif dfs()
    let stateDihitung = 0; // Jumlah state unik (i, w) yang benar-benar dihitung
    let cacheHit = 0;      // Berapa kali subproblem selesai diambil langsung dari memo
    let maxDepth = 0;

    function dfs(i, w, depth) {
      operasi++;
      if (depth > maxDepth) maxDepth = depth;
      if (i === 0 || w === 0) return 0;

      const idx = i * stride + w;
      if (memo[idx] >= -0.5) {
        cacheHit++;
        return memo[idx];
      }

      stateDihitung++;
      const wi = items[i - 1].bobot;
      const vi = items[i - 1].keuntungan;

      let hasil = dfs(i - 1, w, depth + 1);
      if (wi <= w) {
        const ambil = vi + dfs(i - 1, w - wi, depth + 1);
        if (ambil > hasil) hasil = ambil;
      }

      memo[idx] = hasil;
      return hasil;
    }

    const maxProfit = dfs(n, W, 1);
    let selectedIndices = [];
    let totalBobotTerpilih = 0;

    if (opsi.rekonstruksi) {
      let i = n, w = W;
      while (i >= 1 && w > 0) {
        const wi = items[i - 1].bobot;
        const vi = items[i - 1].keuntungan;
        const cur = memo[i * stride + w];
        const valLewat = i - 1 === 0 ? 0 : memo[(i - 1) * stride + w];

        let bisaAmbil = false;
        if (wi <= w) {
          const valPrevAmbil = i - 1 === 0 || w - wi === 0 ? 0 : memo[(i - 1) * stride + (w - wi)];
          if (valPrevAmbil >= -0.5 && Math.abs(cur - (vi + valPrevAmbil)) <= EPS) {
            if (valLewat < -0.5 || Math.abs(cur - valLewat) > EPS) {
              bisaAmbil = true;
            }
          }
        }
        if (bisaAmbil) {
          selectedIndices.push(i - 1);
          w -= wi;
          totalBobotTerpilih += wi;
        }
        i--;
      }
      selectedIndices.reverse();
    }

    return {
      dieksekusi: true,
      dilewati: false,
      modeMemo: "array",
      maxProfit,
      operasi,
      initOps,
      stateDihitung,
      cacheHit,
      maxDepth,
      memoriByte,
      selectedIndices,
      totalBobotTerpilih
    };
  }

  /* ------------------------------------------------------------------------
     2B. ALGORITMA REKURSIF + MEMOIZATION (Sparse Map) — Top-Down DP Hemat Init
         Menggunakan JavaScript Map hanya untuk state (i, w) yang dikunjungi.
         Keunggulan teori: Best Case (semua w_i > W) benar-benar O(n) karena
         TIDAK melakukan .fill(-1) pada (n+1)*(W+1) sel!
     ------------------------------------------------------------------------ */
  function jalankanRekursifMemoSparse(items, n, W, opsi = {}) {
    if (n > BATAS_STACK_REKURSIF) {
      return {
        dieksekusi: false,
        dilewati: true,
        catatan: `n > ${BATAS_STACK_REKURSIF} (dicegah agar bebas stack overflow browser)`
      };
    }

    const stride = W + 1;
    const memo = new Map();
    let operasi = 0;
    let stateDihitung = 0;
    let cacheHit = 0;
    let maxDepth = 0;

    function dfs(i, w, depth) {
      operasi++;
      if (depth > maxDepth) maxDepth = depth;
      if (i === 0 || w === 0) return 0;

      const key = i * stride + w;
      if (memo.has(key)) {
        cacheHit++;
        return memo.get(key);
      }

      stateDihitung++;
      const wi = items[i - 1].bobot;
      const vi = items[i - 1].keuntungan;

      let hasil = dfs(i - 1, w, depth + 1);
      if (wi <= w) {
        const ambil = vi + dfs(i - 1, w - wi, depth + 1);
        if (ambil > hasil) hasil = ambil;
      }

      memo.set(key, hasil);
      return hasil;
    }

    const maxProfit = dfs(n, W, 1);
    let selectedIndices = [];
    let totalBobotTerpilih = 0;

    if (opsi.rekonstruksi) {
      let i = n, w = W;
      while (i >= 1 && w > 0) {
        const wi = items[i - 1].bobot;
        const vi = items[i - 1].keuntungan;
        const cur = memo.has(i * stride + w) ? memo.get(i * stride + w) : 0;
        const valLewat = i - 1 === 0 ? 0 : (memo.has((i - 1) * stride + w) ? memo.get((i - 1) * stride + w) : -1);

        let bisaAmbil = false;
        if (wi <= w) {
          const prevKey = (i - 1) * stride + (w - wi);
          const valPrevAmbil = i - 1 === 0 || w - wi === 0 ? 0 : (memo.has(prevKey) ? memo.get(prevKey) : -1);
          if (valPrevAmbil >= -0.5 && Math.abs(cur - (vi + valPrevAmbil)) <= EPS) {
            if (valLewat < -0.5 || Math.abs(cur - valLewat) > EPS) {
              bisaAmbil = true;
            }
          }
        }
        if (bisaAmbil) {
          selectedIndices.push(i - 1);
          w -= wi;
          totalBobotTerpilih += wi;
        }
        i--;
      }
      selectedIndices.reverse();
    }

    return {
      dieksekusi: true,
      dilewati: false,
      modeMemo: "sparse",
      maxProfit,
      operasi,
      initOps: 0, // Tidak ada inisialisasi array penuh!
      stateDihitung,
      cacheHit,
      maxDepth,
      memoriByte: memo.size * 32, // Estimasi kasar entry Map
      selectedIndices,
      totalBobotTerpilih
    };
  }

  function jalankanRekursifMemo(items, n, W, opsi = {}) {
    if (opsi.modeMemo === "sparse") {
      return jalankanRekursifMemoSparse(items, n, W, opsi);
    }
    return jalankanRekursifMemoArray(items, n, W, opsi);
  }

  /* ------------------------------------------------------------------------
     3. ALGORITMA REKURSIF NAIF — Brute Force tanpa Memoization
        Relasi rekurensi   : T(n) = 2 * T(n - 1) + c, T(0) = c0
        Kompleksitas Waktu : O(2^n)  (eksponensial)
        Kompleksitas Ruang : O(n)    (hanya call stack)
     ------------------------------------------------------------------------ */
  function jalankanRekursifNaif(items, n, W) {
    if (n > BATAS_N_NAIF) {
      return {
        dieksekusi: false,
        dilewati: true,
        catatan: `Dilewati untuk n > ${BATAS_N_NAIF} (rawan freeze O(2^n))`
      };
    }

    let operasi = 0;
    let maxDepth = 0;

    function dfs(i, w, depth) {
      operasi++;
      if (depth > maxDepth) maxDepth = depth;
      if (i === 0 || w === 0) return 0;

      const wi = items[i - 1].bobot;
      const vi = items[i - 1].keuntungan;

      let hasil = dfs(i - 1, w, depth + 1);
      if (wi <= w) {
        const ambil = vi + dfs(i - 1, w - wi, depth + 1);
        if (ambil > hasil) hasil = ambil;
      }
      return hasil;
    }

    const maxProfit = dfs(n, W, 1);
    return {
      dieksekusi: true,
      dilewati: false,
      maxProfit,
      operasi,
      initOps: 0,
      stateDihitung: operasi,
      cacheHit: 0,
      maxDepth,
      memoriByte: maxDepth * 64,
      selectedIndices: [],
      totalBobotTerpilih: 0
    };
  }

  /* ------------------------------------------------------------------------
     HELPER: Pembuatan Langkah-Langkah Tabel DP Mini untuk Visualizer Presentasi
     ------------------------------------------------------------------------ */
  function rekamLangkahDP(items, W) {
    const n = items.length;
    const stride = W + 1;
    const dp = new Float64Array((n + 1) * stride);
    const langkah = [];

    for (let i = 1; i <= n; i++) {
      const item = items[i - 1];
      for (let w = 1; w <= W; w++) {
        const lewati = dp[(i - 1) * stride + w];
        let ambil = -1;
        let keputusan = "lewati";
        let nilai = lewati;
        let alasan = `w_i (${item.bobot}) > w (${w}), tidak muat -> salin atas (${lewati})`;

        if (item.bobot <= w) {
          ambil = item.keuntungan + dp[(i - 1) * stride + (w - item.bobot)];
          if (ambil > lewati) {
            nilai = ambil;
            keputusan = "ambil";
            alasan = `muat! ambil=${item.keuntungan} + K(${i - 1},${w - item.bobot})=${dp[(i - 1) * stride + (w - item.bobot)]} = ${ambil} > lewati(${lewati})`;
          } else {
            alasan = `muat, tapi lewati(${lewati}) >= ambil(${ambil}) -> pertahankan ${lewati}`;
          }
        }
        dp[i * stride + w] = nilai;
        langkah.push({ i, w, nilai, keputusan, alasan });
      }
    }

    // Rekonstruksi jalur produk optimal (backtracking dari K(n, W))
    const jalur = [];
    const produkTerpilih = [];
    let wSisa = W;
    for (let i = n; i >= 1 && wSisa > 0; i--) {
      if (Math.abs(dp[i * stride + wSisa] - dp[(i - 1) * stride + wSisa]) > EPS) {
        jalur.push(`${i},${wSisa}`);
        produkTerpilih.push(i - 1);
        wSisa -= items[i - 1].bobot;
      }
    }
    produkTerpilih.reverse();

    return { n, W, dp, langkah, jalur, produkTerpilih, maxProfit: dp[n * stride + W] };
  }

  return {
    EPS,
    BATAS_N_NAIF,
    BATAS_STACK_REKURSIF,
    BATAS_RAM_BYTE,
    jalankanIteratif,
    jalankanRekursifMemo,
    jalankanRekursifNaif,
    rekamLangkahDP
  };
})();

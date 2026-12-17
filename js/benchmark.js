/* ==========================================================================
   MODUL 3: MESIN BENCHMARK, STATISTIK & EKSPOR CSV
   --------------------------------------------------------------------------
   - Menggunakan warm-up 1x untuk menstabilkan JIT JavaScript.
   - Menggunakan pengulangan batch otomatis untuk input kecil agar timer
     performance.now() tidak datar di angka 0.000 ms.
   - Menghitung rata-rata (mean) dan median dari banyak pengulangan.
   ========================================================================== */

window.AKA = window.AKA || {};

window.AKA.Benchmark = (function () {
  "use strict";

  const K = window.AKA.Knapsack;

  function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  function median(arr) {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
  }

  function hitungBatchDP(n, W) {
    const nw = n * W;
    if (nw <= 3000) return 120;
    if (nw <= 20000) return 30;
    if (nw <= 100000) return 6;
    return 1;
  }

  function hitungBatchNaif(n) {
    if (n <= 10) return 120;
    if (n <= 14) return 25;
    if (n <= 17) return 5;
    return 1;
  }

  function ukurSatuAlgoritma(fn, jumlahRun, batch) {
    // Warm-up 1x
    const hasilWarm = fn(true);
    if (!hasilWarm.dieksekusi) {
      return hasilWarm;
    }

    const sampelWaktu = [];
    let hasilTerakhir = hasilWarm;

    for (let r = 0; r < jumlahRun; r++) {
      const t0 = performance.now();
      for (let b = 0; b < batch; b++) {
        hasilTerakhir = fn(false);
      }
      const t1 = performance.now();
      sampelWaktu.push((t1 - t0) / batch);
    }

    return {
      ...hasilWarm, // Mempertahankan daftar selectedIndices hasil rekonstruksi bila diminta
      waktuMeanMs: mean(sampelWaktu),
      waktuMedianMs: median(sampelWaktu),
      waktuMinMs: Math.min(...sampelWaktu),
      waktuMaxMs: Math.max(...sampelWaktu),
      batchDigunakan: batch,
      jumlahRun
    };
  }

  function ujiSatuTitik(items, n, W, konfigurasi) {
    const {
      pilihIteratif = true,
      pilihMemo = true,
      pilihNaif = true,
      modeMemo = "array",
      jumlahRun = 5,
      rekonstruksi = false
    } = konfigurasi;

    const batchDP = hitungBatchDP(n, W);
    const batchNaif = hitungBatchNaif(n);

    const hasilIteratif = pilihIteratif
      ? ukurSatuAlgoritma(
          (warm) => K.jalankanIteratif(items, n, W, { rekonstruksi: warm && rekonstruksi }),
          jumlahRun,
          batchDP
        )
      : { dieksekusi: false, dilewati: false };

    const hasilMemo = pilihMemo
      ? ukurSatuAlgoritma(
          (warm) => K.jalankanRekursifMemo(items, n, W, { modeMemo, rekonstruksi: warm && rekonstruksi }),
          jumlahRun,
          batchDP
        )
      : { dieksekusi: false, dilewati: false };

    const hasilNaif = pilihNaif
      ? ukurSatuAlgoritma(
          () => K.jalankanRekursifNaif(items, n, W),
          jumlahRun,
          batchNaif
        )
      : { dieksekusi: false, dilewati: false };

    // Validasi kesamaan Max Profit lintas algoritma
    const profits = [];
    if (hasilIteratif.dieksekusi) profits.push(hasilIteratif.maxProfit);
    if (hasilMemo.dieksekusi) profits.push(hasilMemo.maxProfit);
    if (hasilNaif.dieksekusi) profits.push(hasilNaif.maxProfit);

    let statusValidasi = "OK";
    if (profits.length >= 2) {
      const ref = profits[0];
      const semuaSama = profits.every((p) => Math.abs(p - ref) <= K.EPS);
      if (!semuaSama) statusValidasi = "BEDA";
    }
    if (hasilIteratif.dilewati || hasilMemo.dilewati) {
      statusValidasi = "LIMIT";
    }

    return {
      n,
      W,
      maxProfit: profits.length ? profits[0] : 0,
      statusValidasi,
      iteratif: hasilIteratif,
      memo: hasilMemo,
      naif: hasilNaif
    };
  }

  function formatMs(val, dieksekusi, dilewati) {
    if (!dieksekusi) return dilewati ? "SKIP*" : "—";
    if (!Number.isFinite(val)) return "—";
    if (val < 0.001) return (val * 1000).toFixed(2) + " µs";
    if (val < 0.1) return val.toFixed(4) + " ms";
    if (val < 10) return val.toFixed(3) + " ms";
    return val.toFixed(2) + " ms";
  }

  function formatAngka(num) {
    return Number(num || 0).toLocaleString("id-ID");
  }

  function buatInsightOtomatis(baris, modeLabel) {
    if (!baris || !baris.length) return [];
    const insight = [];
    const terakhir = baris[baris.length - 1];

    if (terakhir.iteratif.dieksekusi && terakhir.memo.dieksekusi) {
      const tI = terakhir.iteratif.waktuMeanMs;
      const tM = terakhir.memo.waktuMeanMs;
      if (tI > 0 && tM > 0) {
        const rasio = tM / tI;
        if (rasio > 1.15) {
          insight.push(
            `Pada titik terbesar (<strong>n=${terakhir.n}, W=${terakhir.W}</strong>), <strong>Iteratif Bottom-Up DP lebih cepat ~${rasio.toFixed(2)}×</strong> dibanding Rekursif Top-Down Memo karena tanpa overhead call stack rekursif dan lebih cache-friendly.`
          );
        } else if (rasio < 0.85) {
          insight.push(
            `Pada titik terbesar (<strong>n=${terakhir.n}, W=${terakhir.W}</strong>), <strong>Rekursif Top-Down Memo lebih cepat ~${(1 / rasio).toFixed(2)}×</strong> karena evaluasi cabang <em>lazy</em> memangkas banyak state yang tidak perlu (terutama saat banyak item berbobot besar).`
          );
        } else {
          insight.push(
            `Pada titik terbesar (<strong>n=${terakhir.n}, W=${terakhir.W}</strong>), kecepatan Iteratif dan Rekursif Memo hampir seimbang karena keduanya sama-sama berada di kelas kompleksitas <strong>O(n·W)</strong>.`
          );
        }
      }

      const persenHemat =
        terakhir.iteratif.operasi > 0
          ? Math.round((1 - terakhir.memo.stateDihitung / terakhir.iteratif.operasi) * 100)
          : 0;
      insight.push(
        `Dari total <strong>${formatAngka(terakhir.iteratif.operasi)}</strong> sel tabel DP, Rekursif Memo hanya menghitung <strong>${formatAngka(terakhir.memo.stateDihitung)}</strong> state unik (hemat ${persenHemat}%) dan memanfaatkan <strong>${formatAngka(terakhir.memo.cacheHit)}</strong> cache hit.`
      );
    }

    const titikNaif = [...baris].reverse().find((b) => b.naif.dieksekusi);
    if (titikNaif && titikNaif.memo.dieksekusi && titikNaif.memo.operasi > 0) {
      const rasioOps = titikNaif.naif.operasi / titikNaif.memo.operasi;
      if (rasioOps > 2) {
        insight.push(
          `Bukti kekuatan DP/Memoization: pada <strong>n=${titikNaif.n}</strong>, Rekursif Naif O(2ⁿ) melakukan <strong>${formatAngka(titikNaif.naif.operasi)}</strong> pemanggilan (<strong>${rasioOps.toFixed(1)}× lebih banyak</strong>) dibanding Rekursif Memo (${formatAngka(titikNaif.memo.operasi)}).`
        );
      }
    }

    if (modeLabel === "pseudo") {
      const pertama = baris[0];
      if (pertama.iteratif.dieksekusi && terakhir.iteratif.dieksekusi && pertama.W > 0) {
        const skalaW = terakhir.W / pertama.W;
        const skalaOps = terakhir.iteratif.operasi / pertama.iteratif.operasi;
        insight.push(
          `Bukti sifat <strong>pseudo-polynomial O(n·W)</strong>: meskipun <strong>n tetap (${terakhir.n})</strong>, memperbesar kapasitas modal W sebesar <strong>${skalaW.toFixed(1)}×</strong> (${pertama.W} → ${terakhir.W}) menaikkan operasi Iteratif tepat <strong>${skalaOps.toFixed(1)}×</strong>.`
        );
      }
    }

    return insight;
  }

  function eksporKeCSV(baris, meta) {
    const headers = [
      "n", "W",
      "iteratif_mean_ms", "iteratif_median_ms", "iteratif_ops",
      "memo_mean_ms", "memo_median_ms", "memo_ops", "memo_states", "memo_cache_hits",
      "naif_mean_ms", "naif_median_ms", "naif_ops",
      "max_profit", "status"
    ];
    const lines = [
      `# Tubas AKA IF-49-09 (YRM) | Sumber: ${meta.sumber} | Mode: ${meta.mode} | Skenario: ${meta.skenario} | Memo: ${meta.modeMemo} | Run: ${meta.jumlahRun}`,
      headers.join(",")
    ];

    for (const b of baris) {
      lines.push([
        b.n, b.W,
        b.iteratif.dieksekusi ? b.iteratif.waktuMeanMs.toFixed(6) : "",
        b.iteratif.dieksekusi ? b.iteratif.waktuMedianMs.toFixed(6) : "",
        b.iteratif.dieksekusi ? b.iteratif.operasi : "",
        b.memo.dieksekusi ? b.memo.waktuMeanMs.toFixed(6) : "",
        b.memo.dieksekusi ? b.memo.waktuMedianMs.toFixed(6) : "",
        b.memo.dieksekusi ? b.memo.operasi : "",
        b.memo.dieksekusi ? b.memo.stateDihitung : "",
        b.memo.dieksekusi ? b.memo.cacheHit : "",
        b.naif.dieksekusi ? b.naif.waktuMeanMs.toFixed(6) : "",
        b.naif.dieksekusi ? b.naif.waktuMedianMs.toFixed(6) : "",
        b.naif.dieksekusi ? b.naif.operasi : "",
        b.maxProfit.toFixed(2),
        b.statusValidasi
      ].join(","));
    }

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hasil_benchmark_knapsack_${meta.mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return {
    ujiSatuTitik,
    formatMs,
    formatAngka,
    buatInsightOtomatis,
    eksporKeCSV
  };
})();

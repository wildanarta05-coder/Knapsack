/* ==========================================================================
   MODUL 5: KONTROLER UI, STATE APLIKASI & VISUALIZER LANGKAH DEMI LANGKAH
   ========================================================================== */

(function () {
  "use strict";

  const DS = window.AKA.Dataset;
  const K = window.AKA.Knapsack;
  const BM = window.AKA.Benchmark;
  const CH = window.AKA.Chart;

  const state = {
    sumberRaw: DS.buatDataSimulasi(4000, 10, 20260947),
    sumberNama: "Simulasi Deterministik (4.000 data, distribusi Amount mirip Kaggle)",
    isRealCSV: false,
    faktorSkala: 10,

    // Data hasil benchmark terakhir
    hasilBatch: [],
    modeBatch: "n", // "n" | "pseudo"
    skenarioBatch: "normal",
    modeMemoBatch: "array",
    jumlahRunBatch: 5,

    // Preferensi grafik
    chartMetrik: "waktu",    // "waktu" | "ops"
    chartSkala: "linear",    // "linear" | "log"
    chartStatistik: "mean",  // "mean" | "median"

    // Data perbandingan 3 skenario
    hasil3Skenario: [],
    skenMetrik: "ops",

    // Mini DP visualizer
    miniData: DS.buatDataMiniVisualizer(),
    miniW: 7,
    miniMode: "static", // "static" | "dataset"
    miniRekaman: null,
    miniIndex: -1,
    miniTimer: null
  };

  // Helper DOM & pemformatan
  const $ = (id) => document.getElementById(id);

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatAngkaDP(val) {
    if (!Number.isFinite(val)) return String(val);
    const bersih = Math.round(val * 100) / 100;
    return Number.isInteger(bersih) ? String(bersih) : bersih.toFixed(2).replace(/\.?0+$/, "");
  }

  function sanitasiAlasanDP(teks) {
    if (typeof teks !== "string") return "";
    return teks.replace(/\d+\.\d{3,}/g, (match) => formatAngkaDP(parseFloat(match)));
  }

  function buatSampelMiniDariDataset(items) {
    const valid = (items || []).filter(
      (p) => p && Number.isFinite(p.bobot) && p.bobot >= 1 && Number.isFinite(p.keuntungan)
    );
    if (!valid.length) return null;

    // Prioritaskan 5 transaksi pertama dengan bobot 1 <= w_i <= 5
    let terpilih = valid.filter((p) => p.bobot <= 5).slice(0, 5);
    let targetW = 7;

    if (terpilih.length < 5) {
      // Fallback: ambil 5 transaksi dengan bobot terkecil (jaga urutan asli bila seri)
      terpilih = valid
        .map((p, idx) => ({ p, idx }))
        .sort((a, b) => a.p.bobot - b.p.bobot || a.idx - b.idx)
        .slice(0, 5)
        .map((x) => x.p);
      const maxBobot = Math.max(...terpilih.map((p) => Math.round(p.bobot)));
      targetW = Math.min(10, Math.max(7, maxBobot + 1));
    } else {
      // Jika total 5 bobot <= 7, sesuaikan W agar tetap ada variasi AMBIL & LEWATI
      const jumlahBobot = terpilih.reduce((acc, p) => acc + Math.round(p.bobot), 0);
      if (jumlahBobot <= 7) {
        targetW = Math.max(4, jumlahBobot - 1);
      }
    }

    const miniData = terpilih.map((p) => ({
      nama: `Tx #${p.id}`,
      bobot: Math.round(p.bobot),
      keuntungan: Math.round(p.keuntungan * 100) / 100
    }));

    return { data: miniData, W: targetW };
  }

  function perbaruiJudulVisualizer(n, W) {
    const container = $("mini-dp-container");
    if (!container) return;
    const card = container.closest("section, .card") || container.parentElement;
    if (!card) return;
    const heading = Array.from(card.querySelectorAll("h2, h3, h4")).find((el) =>
      el.textContent.includes("Cara Kerja Tabel DP 0/1 Knapsack")
    );
    if (heading) {
      heading.textContent = heading.textContent.replace(
        /\(\s*\d+\s*Produk\s*,\s*W\s*=\s*\d+\s*\)/i,
        `(${n} Produk, W = ${W})`
      );
    }
  }

  function perbaruiStatusHeader() {
    const dot = $("status-dot");
    const txt = $("status-text");
    if (dot) dot.classList.toggle("real", state.isRealCSV);
    if (txt) {
      txt.textContent = `${state.sumberNama} • Skala Amount ÷ ${state.faktorSkala} • ${state.sumberRaw.length.toLocaleString("id-ID")} produk valid`;
    }
  }

  function perbaruiStatusTombolEkspor() {
    const kosong = !state.hasilBatch.length;
    $("btn-export-csv").disabled = kosong;
    $("btn-export-png").disabled = kosong;
    $("btn-export-svg").disabled = kosong;
  }

  function tampilkanErrorBatch(pesan) {
    const el = $("batch-error");
    if (!el) return;
    if (pesan) {
      el.textContent = pesan;
      el.style.display = "block";
    } else {
      el.textContent = "";
      el.style.display = "none";
    }
  }

  function pindahTab(tabId, fokusTab = false) {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const aktif = b.dataset.tab === tabId;
      b.classList.toggle("active", aktif);
      b.setAttribute("aria-selected", aktif ? "true" : "false");
      if (aktif && fokusTab) b.focus();
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabId}`);
    });
  }

  function renderUlangGrafikUtama() {
    CH.gambarLineChart($("main-chart-container"), state.hasilBatch, {
      metrik: state.chartMetrik,
      skala: state.chartSkala,
      statistik: state.chartStatistik,
      labelX: state.modeBatch === "pseudo" ? "W" : "n"
    });
    perbaruiStatusTombolEkspor();
  }

  function renderTabelBenchmark() {
    const tbody = $("benchmark-tbody");
    tbody.innerHTML = "";

    if (!state.hasilBatch.length) {
      tbody.innerHTML = `<tr><td colspan="10" class="center table-empty-cell">Belum ada hasil benchmark. Klik Jalankan Benchmark untuk memulai.</td></tr>`;
      return;
    }

    for (const b of state.hasilBatch) {
      const tIter = state.chartStatistik === "median" ? b.iteratif.waktuMedianMs : b.iteratif.waktuMeanMs;
      const tMemo = state.chartStatistik === "median" ? b.memo.waktuMedianMs : b.memo.waktuMeanMs;
      const tNaif = state.chartStatistik === "median" ? b.naif.waktuMedianMs : b.naif.waktuMeanMs;

      const badgeStatus =
        b.statusValidasi === "OK"
          ? `<span class="badge badge-ok">IDENTIK</span>`
          : b.statusValidasi === "BEDA"
          ? `<span class="badge badge-naive">BEDA</span>`
          : `<span class="badge badge-warn">LIMIT</span>`;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="center"><strong>${b.n}</strong></td>
        <td class="center">${b.W}</td>
        <td>${BM.formatMs(tIter, b.iteratif.dieksekusi, b.iteratif.dilewati)}</td>
        <td>${BM.formatMs(tMemo, b.memo.dieksekusi, b.memo.dilewati)}</td>
        <td>${BM.formatMs(tNaif, b.naif.dieksekusi, b.naif.dilewati)}</td>
        <td>${b.iteratif.dieksekusi ? BM.formatAngka(b.iteratif.operasi) : "-"}</td>
        <td>${b.memo.dieksekusi ? BM.formatAngka(b.memo.operasi) : "-"}</td>
        <td>${b.memo.dieksekusi ? BM.formatAngka(b.memo.stateDihitung) : "-"}</td>
        <td><strong>${b.maxProfit.toFixed(2)}</strong></td>
        <td class="center">${badgeStatus}</td>
      `;
      tbody.appendChild(tr);
    }
  }

  function renderKPIBatch() {
    if (!state.hasilBatch.length) return;
    const terakhir = state.hasilBatch[state.hasilBatch.length - 1];
    $("kpi-iter-val").textContent = BM.formatMs(
      state.chartStatistik === "median" ? terakhir.iteratif.waktuMedianMs : terakhir.iteratif.waktuMeanMs,
      terakhir.iteratif.dieksekusi,
      terakhir.iteratif.dilewati
    );
    $("kpi-iter-sub").textContent = terakhir.iteratif.dieksekusi
      ? `${BM.formatAngka(terakhir.iteratif.operasi)} operasi (n=${terakhir.n}, W=${terakhir.W})`
      : terakhir.iteratif.catatan || "Tidak dijalankan";

    $("kpi-memo-val").textContent = BM.formatMs(
      state.chartStatistik === "median" ? terakhir.memo.waktuMedianMs : terakhir.memo.waktuMeanMs,
      terakhir.memo.dieksekusi,
      terakhir.memo.dilewati
    );
    $("kpi-memo-sub").textContent = terakhir.memo.dieksekusi
      ? `${BM.formatAngka(terakhir.memo.stateDihitung)} state unik | hit ${BM.formatAngka(terakhir.memo.cacheHit)}`
      : terakhir.memo.catatan || "Tidak dijalankan";

    const titikNaif = [...state.hasilBatch].reverse().find((b) => b.naif.dieksekusi);
    if (titikNaif) {
      $("kpi-naive-val").textContent = BM.formatMs(
        state.chartStatistik === "median" ? titikNaif.naif.waktuMedianMs : titikNaif.naif.waktuMeanMs,
        true,
        false
      );
      $("kpi-naive-sub").textContent = `${BM.formatAngka(titikNaif.naif.operasi)} panggilan (n=${titikNaif.n})`;
    } else {
      $("kpi-naive-val").textContent = "-";
      $("kpi-naive-sub").textContent = `Tidak aktif / n > ${K.BATAS_N_NAIF}`;
    }

    const semuaIdentik = state.hasilBatch.every((b) => b.statusValidasi !== "BEDA");
    $("kpi-valid-val").textContent = semuaIdentik ? "100% IDENTIK" : "PERIKSA";
    $("kpi-valid-sub").textContent = `${state.hasilBatch.length} titik uji • MaxProfit akhir ${terakhir.maxProfit.toFixed(2)}`;
  }

  function renderInsight() {
    const daftar = BM.buatInsightOtomatis(state.hasilBatch, state.modeBatch);
    const box = $("insight-box");
    if (!daftar.length) {
      box.innerHTML = "Jalankan pengujian untuk melihat analisis perbandingan kedua algoritma.";
      return;
    }
    box.innerHTML = daftar.map((t) => `<p style="margin:0 0 6px;">• ${t}</p>`).join("");
  }

  // Jalankan Batch Benchmark secara asinkron per titik agar UI & progress bar responsif
  async function jalankanBenchmarkBatch() {
    tampilkanErrorBatch("");
    const pilihIter = $("chk-iter").checked;
    const pilihMemo = $("chk-memo").checked;
    const pilihNaif = $("chk-naive").checked;

    if (!pilihIter && !pilihMemo && !pilihNaif) {
      tampilkanErrorBatch("Pilih minimal satu algoritma (Iteratif, Rekursif Memo, atau Naif) sebelum menjalankan benchmark.");
      return;
    }

    const mode = $("cfg-mode").value; // "n" | "pseudo"
    const skenario = $("cfg-skenario").value;
    const modeMemo = $("cfg-memo-mode").value;
    const jumlahRun = Math.max(1, Math.min(20, parseInt($("cfg-runs").value, 10) || 5));

    let daftarTitik = [];
    if (mode === "pseudo") {
      const nTetap = Math.max(10, Math.min(1000, parseInt($("cfg-n-tetap").value, 10) || 150));
      const ws = [25, 50, 100, 200, 400, 800, 1600];
      daftarTitik = ws.map((W) => ({ n: nTetap, W }));
    } else {
      const WTetap = Math.max(10, Math.min(5000, parseInt($("cfg-W-tetap").value, 10) || 200));
      const preset = $("cfg-preset").value;
      let ns = [];
      if (preset === "demo") ns = [5, 10, 15, 20, 50, 100, 250, 500];
      else if (preset === "standar") ns = [1, 10, 15, 20, 50, 100, 250, 500, 1000, 1500];
      else if (preset === "naif") ns = [4, 7, 10, 12, 14, 16, 18, 20, 22];
      else {
        const raw = $("cfg-n-custom").value;
        ns = raw
          .split(",")
          .map((s) => parseInt(s.trim(), 10))
          .filter((v) => Number.isFinite(v) && v >= 1 && v <= 2200);
        if (!ns.length) {
          tampilkanErrorBatch("Daftar n manual tidak valid. Masukkan bilangan bulat 1 sampai 2200 yang dipisahkan koma.");
          return;
        }
      }
      daftarTitik = ns.map((n) => ({ n, W: WTetap }));
    }

    const btn = $("btn-run-batch");
    btn.disabled = true;
    const progWrap = $("batch-progress-wrap");
    const progFill = $("batch-progress-fill");
    const loadTxt = $("batch-loading-text");
    progWrap.style.display = "block";
    progWrap.setAttribute("aria-valuenow", "0");
    progFill.style.width = "0%";
    loadTxt.style.display = "block";
    loadTxt.textContent = `Memulai benchmark (${daftarTitik.length} titik uji)...`;

    state.modeBatch = mode;
    state.skenarioBatch = skenario;
    state.modeMemoBatch = modeMemo;
    state.jumlahRunBatch = jumlahRun;
    state.hasilBatch = [];
    perbaruiStatusTombolEkspor();

    try {
      for (let idx = 0; idx < daftarTitik.length; idx++) {
        const { n, W } = daftarTitik[idx];
        loadTxt.textContent = `Menjalankan titik ${idx + 1}/${daftarTitik.length} (n=${n}, W=${W})...`;
        await new Promise((r) => setTimeout(r, 15));

        const sampel = DS.siapkanSampel(state.sumberRaw, n, W, skenario, state.faktorSkala);
        const baris = BM.ujiSatuTitik(sampel, n, W, {
          pilihIteratif: pilihIter,
          pilihMemo,
          pilihNaif,
          modeMemo,
          jumlahRun,
          rekonstruksi: false
        });
        state.hasilBatch.push(baris);
        const pct = Math.round(((idx + 1) / daftarTitik.length) * 100);
        progFill.style.width = `${pct}%`;
        progWrap.setAttribute("aria-valuenow", String(pct));
      }

      renderKPIBatch();
      renderTabelBenchmark();
      renderUlangGrafikUtama();
      renderInsight();
    } catch (err) {
      tampilkanErrorBatch(`Gagal menjalankan benchmark: ${err.message}`);
    } finally {
      setTimeout(() => {
        progWrap.style.display = "none";
        loadTxt.style.display = "none";
        loadTxt.textContent = "";
        btn.disabled = false;
        perbaruiStatusTombolEkspor();
      }, 250);
    }
  }

  // Bandingkan Best Case vs Normal vs Worst Case sekaligus
  async function jalankanBanding3Skenario() {
    const btn = $("btn-run-3skenario");
    const chartContainer = $("skenario-chart-container");
    const tbody = $("skenario-tbody");
    const noteEl = $("skenario-note");
    btn.disabled = true;

    const n = Math.max(10, Math.min(800, parseInt($("sken-n").value, 10) || 120));
    const W = Math.max(20, Math.min(2000, parseInt($("sken-W").value, 10) || 200));
    const modeMemo = $("sken-memo-mode").value;

    chartContainer.innerHTML = `<div class="chart-placeholder">Menjalankan pengujian 3 skenario untuk n=${n}, W=${W}...</div>`;
    tbody.innerHTML = `<tr><td colspan="8" class="center table-empty-cell">Memproses skenario Best Case, Normal, dan Worst Case...</td></tr>`;

    const daftar = [
      { id: "best", nama: "Best Case", sub: "Semua w_i > W (pruning)" },
      { id: "normal", nama: "Normal", sub: "Distribusi dataset" },
      { id: "worst", nama: "Worst Case", sub: "w_i kecil & beragam" }
    ];

    state.hasil3Skenario = [];
    try {
      for (const sk of daftar) {
        await new Promise((r) => setTimeout(r, 15));
        const sampel = DS.siapkanSampel(state.sumberRaw, n, W, sk.id, state.faktorSkala);
        const hasil = BM.ujiSatuTitik(sampel, n, W, {
          pilihIteratif: true,
          pilihMemo: true,
          pilihNaif: n <= 20,
          modeMemo,
          jumlahRun: 5,
          rekonstruksi: false
        });
        state.hasil3Skenario.push({ ...sk, hasil });
      }
      renderHasil3Skenario(modeMemo, n, W);
    } catch (err) {
      chartContainer.innerHTML = `<div class="chart-placeholder">Gagal memproses eksperimen: ${err.message}</div>`;
      tbody.innerHTML = `<tr><td colspan="8" class="center table-empty-cell">Terjadi kesalahan saat menjalankan eksperimen 3 skenario.</td></tr>`;
      noteEl.textContent = `Gagal menjalankan eksperimen: ${err.message}`;
    } finally {
      btn.disabled = false;
    }
  }

  function renderHasil3Skenario(modeMemo, n, W) {
    CH.gambarBarSkenario($("skenario-chart-container"), state.hasil3Skenario, state.skenMetrik);
    const tbody = $("skenario-tbody");
    tbody.innerHTML = "";
    state.hasil3Skenario.forEach((d) => {
      const it = d.hasil.iteratif;
      const mm = d.hasil.memo;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="left"><strong>${d.nama}</strong><br><span style="font-size:0.78rem;color:var(--text-subtle)">${d.sub}</span></td>
        <td>${BM.formatMs(it.waktuMeanMs, it.dieksekusi, it.dilewati)}</td>
        <td>${BM.formatAngka(it.operasi)}</td>
        <td>${BM.formatMs(mm.waktuMeanMs, mm.dieksekusi, mm.dilewati)}</td>
        <td>${BM.formatAngka(mm.operasi)}</td>
        <td>${BM.formatAngka(mm.stateDihitung)}</td>
        <td>${BM.formatAngka(mm.cacheHit)}</td>
        <td><strong>${d.hasil.maxProfit.toFixed(2)}</strong></td>
      `;
      tbody.appendChild(tr);
    });

    const noteEl = $("skenario-note");
    if (modeMemo === "array") {
      noteEl.innerHTML = `<strong>Hasil untuk n=${n}, W=${W} (Mode Array Penuh):</strong> Pada <em>Best Case</em>, pemanggilan rekursif Memo turun menjadi <strong>${BM.formatAngka(state.hasil3Skenario[0].hasil.memo.operasi)}</strong> kali (vs Iteratif tetap <strong>${BM.formatAngka(state.hasil3Skenario[0].hasil.iteratif.operasi)}</strong>). Namun waktu <em>running time</em> Best Case tidak turun drastis karena inisialisasi <code>memo.fill(-1)</code> tetap memakan waktu Θ(n·W). Ganti ke <strong>Sparse Map</strong> lalu jalankan ulang untuk melihat perbedaannya.`;
    } else {
      noteEl.innerHTML = `<strong>Mode Sparse Map (n=${n}, W=${W}):</strong> Tanpa inisialisasi array penuh, <em>Best Case</em> Top-Down DP selesai dalam <strong>O(n)</strong> (${BM.formatAngka(state.hasil3Skenario[0].hasil.memo.operasi)} panggilan, <strong>${BM.formatMs(state.hasil3Skenario[0].hasil.memo.waktuMeanMs, true, false)}</strong>), jauh lebih cepat dibanding Iteratif yang selalu Θ(n·W).`;
    }
  }

  // Uji Single Portofolio (Tampilkan detail produk terpilih)
  function jalankanSingleTest() {
    const tbody = $("single-items-tbody");
    const summary = $("single-summary");
    if (!state.sumberRaw.length) {
      summary.innerHTML = "";
      tbody.innerHTML = `<tr><td colspan="6" class="center table-empty-cell">Dataset belum tersedia. Unggah file CSV yang valid untuk menguji portofolio.</td></tr>`;
      return;
    }

    const n = Math.max(1, Math.min(2000, parseInt($("single-n").value, 10) || 25));
    const W = Math.max(1, Math.min(5000, parseInt($("single-W").value, 10) || 120));
    const skenario = $("single-skenario").value;
    const modeMemo = $("single-memo-mode").value;

    const sampel = DS.siapkanSampel(state.sumberRaw, n, W, skenario, state.faktorSkala);
    const res = BM.ujiSatuTitik(sampel, n, W, {
      pilihIteratif: true,
      pilihMemo: true,
      pilihNaif: n <= 20,
      modeMemo,
      jumlahRun: 5,
      rekonstruksi: true
    });

    const dipilih = res.iteratif.dieksekusi ? res.iteratif.selectedIndices : res.memo.selectedIndices;
    const totalW = res.iteratif.dieksekusi ? res.iteratif.totalBobotTerpilih : res.memo.totalBobotTerpilih;
    const persenPakai = W > 0 ? Math.min(100, (totalW / W) * 100).toFixed(1) : "0.0";

    summary.innerHTML = `
      <div class="kpi-card iter">
        <div class="kpi-label">Iteratif Bottom-Up</div>
        <div class="kpi-value">${BM.formatMs(res.iteratif.waktuMeanMs, res.iteratif.dieksekusi, res.iteratif.dilewati)}</div>
        <div class="kpi-sub">Profit: ${res.iteratif.maxProfit.toFixed(2)} • ${BM.formatAngka(res.iteratif.operasi)} ops</div>
      </div>
      <div class="kpi-card memo">
        <div class="kpi-label">Rekursif Memo (${modeMemo})</div>
        <div class="kpi-value">${BM.formatMs(res.memo.waktuMeanMs, res.memo.dieksekusi, res.memo.dilewati)}</div>
        <div class="kpi-sub">Profit: ${res.memo.maxProfit.toFixed(2)} • ${BM.formatAngka(res.memo.stateDihitung)} state</div>
      </div>
      <div class="kpi-card naive">
        <div class="kpi-label">Rekursif Naif O(2ⁿ)</div>
        <div class="kpi-value">${BM.formatMs(res.naif.waktuMeanMs, res.naif.dieksekusi, res.naif.dilewati)}</div>
        <div class="kpi-sub">${res.naif.dieksekusi ? BM.formatAngka(res.naif.operasi) + " panggilan" : "Batas n ≤ 20 di mode ini"}</div>
      </div>
      <div class="kpi-card ok">
        <div class="kpi-label">Portofolio Optimal (${res.statusValidasi})</div>
        <div class="kpi-value">${dipilih.length} / ${n} produk</div>
        <div class="kpi-sub">Modal terpakai: ${totalW} / ${W} unit (${persenPakai}%)</div>
      </div>
    `;

    tbody.innerHTML = "";
    const setDipilih = new Set(dipilih);
    sampel.slice(0, 60).forEach((p, idx) => {
      const aktif = setDipilih.has(idx);
      const tr = document.createElement("tr");
      if (aktif) tr.classList.add("row-selected");
      tr.innerHTML = `
        <td class="center">${p.id}</td>
        <td>${p.nominalAsli.toFixed(2)}</td>
        <td class="center"><strong>${p.bobot}</strong></td>
        <td>${p.persenYield.toFixed(2)}%</td>
        <td><strong>${p.keuntungan.toFixed(2)}</strong></td>
        <td class="center">${aktif ? `<span class="badge badge-ok">DIPILIH</span>` : `<span class="status-plain">Lewati</span>`}</td>
      `;
      tbody.appendChild(tr);
    });
    if (sampel.length > 60) {
      const trInfo = document.createElement("tr");
      trInfo.innerHTML = `<td colspan="6" class="center table-empty-cell">Menampilkan 60 produk pertama dari ${sampel.length} kandidat (total ${dipilih.length} produk terpilih optimal).</td>`;
      tbody.appendChild(trInfo);
    }
  }

  // Mini DP Table Visualizer (dinamis mengikuti dataset CSV atau Contoh Statis)
  function initVisualizer(modeTarget) {
    stopAutoMini();
    if (modeTarget) state.miniMode = modeTarget;

    if (state.miniMode === "dataset" && state.isRealCSV) {
      const sampelMini = buatSampelMiniDariDataset(state.sumberRaw);
      if (sampelMini) {
        state.miniData = sampelMini.data;
        state.miniW = sampelMini.W;
      } else {
        state.miniMode = "static";
        state.miniData = DS.buatDataMiniVisualizer();
        state.miniW = 7;
      }
    } else {
      state.miniMode = "static";
      state.miniData = DS.buatDataMiniVisualizer();
      state.miniW = 7;
    }

    state.miniRekaman = K.rekamLangkahDP(state.miniData, state.miniW);
    state.miniIndex = -1;
    perbaruiJudulVisualizer(state.miniData.length, state.miniW);
    renderVisualizer();
  }

  function renderVisualizer() {
    const rec = state.miniRekaman;
    const container = $("mini-dp-container");
    const status = $("mini-dp-status");
    const selesai = state.miniIndex >= rec.langkah.length - 1;

    // Bangun snapshot matriks sampai langkah miniIndex
    const stride = rec.W + 1;
    const snap = new Float64Array((rec.n + 1) * stride);
    snap.fill(-1);
    for (let w = 0; w <= rec.W; w++) snap[w] = 0;
    for (let i = 0; i <= rec.n; i++) snap[i * stride] = 0;

    let aktif = null;
    for (let k = 0; k <= state.miniIndex && k < rec.langkah.length; k++) {
      const st = rec.langkah[k];
      snap[st.i * stride + st.w] = st.nilai;
      if (k === state.miniIndex) aktif = st;
    }

    const setJalur = selesai ? new Set(rec.jalur) : new Set();

    const namaFile = escapeHTML(state.sumberNama.replace(/^Dataset Asli:\s*/, ""));
    const infoSumber =
      state.miniMode === "dataset" && state.isRealCSV
        ? `<span class="badge badge-ok">Sampel CSV</span> <span style="color:var(--text-subtle);">${namaFile} (skala ÷${state.faktorSkala}, W=${rec.W}, ${rec.langkah.length} langkah)</span>`
        : `<span class="badge" style="border:1px solid var(--text-subtle);color:var(--text-subtle);">Contoh Statis</span> <span style="color:var(--text-subtle);">${rec.n} produk bawaan (W=${rec.W}, ${rec.langkah.length} langkah)</span>`;

    const tombolSumber = state.isRealCSV
      ? `<button type="button" id="btn-mini-source-toggle" style="padding:4px 10px;border-radius:6px;border:1px solid var(--text-subtle);background:transparent;color:inherit;font-size:0.8rem;cursor:pointer;">${state.miniMode === "dataset" ? "Lihat Contoh Statis" : "Pakai Sampel CSV"}</button>`
      : `<button type="button" id="btn-mini-source-toggle" disabled title="Unggah creditcard.csv terlebih dahulu" style="padding:4px 10px;border-radius:6px;border:1px solid var(--text-subtle);background:transparent;color:inherit;font-size:0.8rem;opacity:0.5;cursor:not-allowed;">Pakai Sampel CSV</button>`;

    let html = `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;font-size:0.85rem;"><div>${infoSumber}</div>${tombolSumber}</div>`;
    html += `<div class="table-wrap"><table class="dp-grid"><thead><tr><th class="left">Produk (w, v)</th>`;
    for (let w = 0; w <= rec.W; w++) html += `<th>w=${w}</th>`;
    html += `</tr></thead><tbody>`;

    for (let i = 0; i <= rec.n; i++) {
      const item = state.miniData[i - 1];
      const label =
        i === 0
          ? "i=0 (Kosong)"
          : `${i}. ${escapeHTML(item.nama)} (${item.bobot}, ${formatAngkaDP(item.keuntungan)})`;
      html += `<tr><td class="left" style="font-weight:600;">${label}</td>`;
      for (let w = 0; w <= rec.W; w++) {
        const val = snap[i * stride + w];
        let cls = "";
        if (aktif && aktif.i === i && aktif.w === w) cls = "dp-cell-active";
        else if (setJalur.has(`${i},${w}`)) cls = "dp-cell-path";
        html += `<td class="${cls}">${val < 0 ? "·" : formatAngkaDP(val)}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody></table></div>`;
    container.innerHTML = html;

    const toggleBtn = $("btn-mini-source-toggle");
    if (toggleBtn && !toggleBtn.disabled) {
      toggleBtn.addEventListener("click", () => {
        initVisualizer(state.miniMode === "dataset" ? "static" : "dataset");
      });
    }

    if (status) {
      if (state.miniIndex < 0) {
        status.innerHTML = `Tabel dasar <code>K(0, w) = 0</code> dan <code>K(i, 0) = 0</code> siap diisi (total <strong>${rec.langkah.length}</strong> langkah). Klik <strong>Langkah &rarr;</strong> atau <strong>Putar Otomatis</strong> untuk menjalankan simulasi.`;
      } else if (selesai) {
        if (rec.produkTerpilih.length) {
          const nama = rec.produkTerpilih.map((idx) => escapeHTML(state.miniData[idx].nama)).join(", ");
          status.innerHTML = `<strong>Selesai.</strong> Sel hijau menunjukkan jalur <em>backtracking</em> optimal: <strong>${nama}</strong> dengan total keuntungan <strong>${formatAngkaDP(rec.maxProfit)}</strong> (kapasitas W=${rec.W}).`;
        } else {
          status.innerHTML = `<strong>Selesai.</strong> Tidak ada sampel yang muat dalam kapasitas <strong>W=${rec.W}</strong> (total keuntungan <strong>0</strong>). Naikkan <em>Faktor Skala Pembagi Amount</em> agar bobot wᵢ menjadi lebih kecil.`;
        }
      } else {
        status.innerHTML = `Langkah <strong>${state.miniIndex + 1}/${rec.langkah.length}</strong>: Mengisi <code>K(${aktif.i}, ${aktif.w}) = ${formatAngkaDP(aktif.nilai)}</code> (${aktif.keputusan.toUpperCase()}): ${escapeHTML(sanitasiAlasanDP(aktif.alasan))}`;
      }
    }
  }

  function stopAutoMini() {
    if (state.miniTimer) {
      clearInterval(state.miniTimer);
      state.miniTimer = null;
      const playBtn = $("btn-mini-play");
      playBtn.textContent = "Putar Otomatis";
      playBtn.setAttribute("aria-pressed", "false");
    }
  }

  // Upload CSV
  async function tanganiUploadCSV(file) {
    if (!file) return;
    const msg = $("upload-status");
    const progWrap = $("upload-progress-wrap");
    const progFill = $("upload-progress-fill");
    const faktorSkala = Math.max(0.1, parseFloat($("cfg-skala").value) || 10);
    const maksBaris = Math.max(200, Math.min(25000, parseInt($("cfg-maks-csv").value, 10) || 6000));

    progWrap.style.display = "block";
    progWrap.setAttribute("aria-valuenow", "0");
    progFill.style.width = "0%";
    msg.textContent = `Membaca ${file.name} secara bertahap...`;

    try {
      const res = await DS.muatFileKaggleCSV(file, {
        faktorSkala,
        maksBaris,
        onProgress: (pct, jumlah) => {
          progFill.style.width = `${pct}%`;
          progWrap.setAttribute("aria-valuenow", String(pct));
          msg.textContent = `Memproses ${file.name}: ${pct}% (${jumlah.toLocaleString("id-ID")} transaksi valid)...`;
        }
      });

      state.sumberRaw = res.items;
      state.faktorSkala = faktorSkala;
      state.isRealCSV = true;
      state.sumberNama = `Dataset Asli: ${res.statistik.namaFile}`;
      perbaruiStatusHeader();
      initVisualizer("dataset");

      msg.innerHTML = `Berhasil memuat <strong>${res.statistik.totalValid.toLocaleString("id-ID")}</strong> transaksi valid (dilewati: ${res.statistik.dilewatiFraud.toLocaleString("id-ID")} fraud <code>Class=1</code>, ${res.statistik.dilewatiNol.toLocaleString("id-ID")} nominal 0).`;
      progWrap.style.display = "none";
    } catch (err) {
      msg.innerHTML = `Gagal membaca CSV: ${err.message}`;
      progWrap.style.display = "none";
    }
  }

  function perbaruiToggleGroup(selector, activeBtn) {
    document.querySelectorAll(selector).forEach((b) => {
      const aktif = b === activeBtn;
      b.classList.toggle("active", aktif);
      b.setAttribute("aria-pressed", aktif ? "true" : "false");
    });
  }

  // Event Binding
  function initEvents() {
    const tabBtns = Array.from(document.querySelectorAll(".tab-btn"));
    tabBtns.forEach((btn, index) => {
      btn.addEventListener("click", () => pindahTab(btn.dataset.tab));
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          const next = tabBtns[(index + 1) % tabBtns.length];
          pindahTab(next.dataset.tab, true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          const prev = tabBtns[(index - 1 + tabBtns.length) % tabBtns.length];
          pindahTab(prev.dataset.tab, true);
        } else if (e.key === "Home") {
          e.preventDefault();
          pindahTab(tabBtns[0].dataset.tab, true);
        } else if (e.key === "End") {
          e.preventDefault();
          pindahTab(tabBtns[tabBtns.length - 1].dataset.tab, true);
        }
      });
    });

    $("btn-theme").addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const nextDark = !isDark;
      document.documentElement.setAttribute("data-theme", nextDark ? "dark" : "light");
      $("btn-theme").textContent = nextDark ? "Mode Terang" : "Mode Gelap";
      $("btn-theme").setAttribute("aria-pressed", nextDark ? "true" : "false");
      renderUlangGrafikUtama();
      if (state.hasil3Skenario.length) {
        CH.gambarBarSkenario($("skenario-chart-container"), state.hasil3Skenario, state.skenMetrik);
      }
    });

    // Mode input toggle
    $("cfg-mode").addEventListener("change", (e) => {
      const isPseudo = e.target.value === "pseudo";
      $("group-mode-n").style.display = isPseudo ? "none" : "block";
      $("group-mode-pseudo").style.display = isPseudo ? "block" : "none";
      tampilkanErrorBatch("");
    });

    $("cfg-preset").addEventListener("change", (e) => {
      $("group-n-custom").style.display = e.target.value === "custom" ? "block" : "none";
      tampilkanErrorBatch("");
    });

    $("cfg-skala").addEventListener("change", () => {
      const skalaBaru = Math.max(0.1, parseFloat($("cfg-skala").value) || 10);
      state.faktorSkala = skalaBaru;
      state.sumberRaw = DS.terapkanSkalaUlang(state.sumberRaw, skalaBaru);
      perbaruiStatusHeader();
      if (state.isRealCSV && state.miniMode === "dataset") {
        initVisualizer("dataset");
      }
    });

    // Upload CSV drag & drop + click
    const inputCSV = $("input-csv");
    const dz = $("csv-dropzone");
    inputCSV.addEventListener("change", (e) => tanganiUploadCSV(e.target.files[0]));
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("dragover");
    });
    dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("dragover");
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        tanganiUploadCSV(e.dataTransfer.files[0]);
      }
    });

    $("btn-run-batch").addEventListener("click", jalankanBenchmarkBatch);
    $("btn-run-3skenario").addEventListener("click", jalankanBanding3Skenario);
    $("btn-run-single").addEventListener("click", jalankanSingleTest);

    // Chart toggles
    document.querySelectorAll("[data-chart-metrik]").forEach((btn) => {
      btn.addEventListener("click", () => {
        perbaruiToggleGroup("[data-chart-metrik]", btn);
        state.chartMetrik = btn.dataset.chartMetrik;
        renderUlangGrafikUtama();
      });
    });

    document.querySelectorAll("[data-chart-skala]").forEach((btn) => {
      btn.addEventListener("click", () => {
        perbaruiToggleGroup("[data-chart-skala]", btn);
        state.chartSkala = btn.dataset.chartSkala;
        renderUlangGrafikUtama();
      });
    });

    document.querySelectorAll("[data-chart-stat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        perbaruiToggleGroup("[data-chart-stat]", btn);
        state.chartStatistik = btn.dataset.chartStat;
        renderKPIBatch();
        renderTabelBenchmark();
        renderUlangGrafikUtama();
      });
    });

    document.querySelectorAll("[data-sken-metrik]").forEach((btn) => {
      btn.addEventListener("click", () => {
        perbaruiToggleGroup("[data-sken-metrik]", btn);
        state.skenMetrik = btn.dataset.skenMetrik;
        if (state.hasil3Skenario.length) {
          CH.gambarBarSkenario($("skenario-chart-container"), state.hasil3Skenario, state.skenMetrik);
        }
      });
    });

    // Ekspor
    $("btn-export-csv").addEventListener("click", () => {
      if (!state.hasilBatch.length) return;
      BM.eksporKeCSV(state.hasilBatch, {
        sumber: state.isRealCSV ? "creditcard.csv" : "simulasi",
        mode: state.modeBatch,
        skenario: state.skenarioBatch,
        modeMemo: state.modeMemoBatch,
        jumlahRun: state.jumlahRunBatch
      });
    });
    $("btn-export-png").addEventListener("click", () => {
      if (!state.hasilBatch.length) return;
      CH.unduhPNG($("main-chart-container"), `grafik_01knapsack_${state.modeBatch}.png`);
    });
    $("btn-export-svg").addEventListener("click", () => {
      if (!state.hasilBatch.length) return;
      CH.unduhSVG($("main-chart-container"), `grafik_01knapsack_${state.modeBatch}.svg`);
    });

    // Mini DP Visualizer controls
    $("btn-mini-step").addEventListener("click", () => {
      stopAutoMini();
      if (state.miniIndex < state.miniRekaman.langkah.length - 1) {
        state.miniIndex++;
        renderVisualizer();
      }
    });
    $("btn-mini-back").addEventListener("click", () => {
      stopAutoMini();
      if (state.miniIndex >= 0) {
        state.miniIndex--;
        renderVisualizer();
      }
    });
    $("btn-mini-reset").addEventListener("click", () => {
      stopAutoMini();
      state.miniIndex = -1;
      renderVisualizer();
    });
    $("btn-mini-finish").addEventListener("click", () => {
      stopAutoMini();
      state.miniIndex = state.miniRekaman.langkah.length - 1;
      renderVisualizer();
    });
    $("btn-mini-play").addEventListener("click", () => {
      if (state.miniTimer) {
        stopAutoMini();
        return;
      }
      if (state.miniIndex >= state.miniRekaman.langkah.length - 1) state.miniIndex = -1;
      const playBtn = $("btn-mini-play");
      playBtn.textContent = "Jeda";
      playBtn.setAttribute("aria-pressed", "true");
      state.miniTimer = setInterval(() => {
        if (state.miniIndex < state.miniRekaman.langkah.length - 1) {
          state.miniIndex++;
          renderVisualizer();
        } else {
          stopAutoMini();
        }
      }, 280);
    });

    // Keyboard shortcuts (tab 1-4 & tema gelap D)
    document.addEventListener("keydown", (e) => {
      if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
      if (e.key === "1") pindahTab("overview");
      else if (e.key === "2") pindahTab("benchmark");
      else if (e.key === "3") pindahTab("skenario");
      else if (e.key === "4") pindahTab("single");
      else if (e.key.toLowerCase() === "d") $("btn-theme").click();
    });
  }

  // Bootstrap awal: jalankan demo default agar hasil awal langsung tersedia saat dibuka
  document.addEventListener("DOMContentLoaded", () => {
    perbaruiStatusHeader();
    perbaruiStatusTombolEkspor();
    initEvents();
    initVisualizer();
    jalankanSingleTest();
    jalankanBenchmarkBatch();
  });
})();

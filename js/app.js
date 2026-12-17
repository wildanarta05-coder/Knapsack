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
    miniRekaman: null,
    miniIndex: -1,
    miniTimer: null
  };

  // Helper DOM
  const $ = (id) => document.getElementById(id);

  function perbaruiStatusHeader() {
    const dot = $("status-dot");
    dot.classList.toggle("real", state.isRealCSV);
    $("status-text").textContent = `${state.sumberNama} • Skala Amount ÷ ${state.faktorSkala} • ${state.sumberRaw.length.toLocaleString("id-ID")} produk valid`;
  }

  function pindahTab(tabId) {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabId);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabId}`);
    });
    // Perbarui panduan langkah di Presenter Bar
    const teksPanduan = {
      overview: "Langkah 1/5 — Jelaskan studi kasus perbankan, aturan pemetaan Amount → w_i & Yield → v_i, lalu tampilkan demo tabel DP mini.",
      benchmark: "Langkah 2/5 — Jalankan preset Demo Cepat / Standar / Uji Pseudo-Polynomial, lalu sorot grafik skala Log10 dan tabel hasil.",
      skenario: "Langkah 3/5 — Klik Bandingkan 3 Skenario untuk membuktikan Best Case (pruning) vs Normal vs Worst Case (dan bedanya Array vs Sparse Map).",
      single: "Langkah 4/5 — Masukkan n & W pilihan dosen untuk menunjukkan daftar produk investasi terpilih serta validasi profit identik.",
      teori: "Langkah 5/5 — Buka pembuktian notasi Sigma, relasi rekurensi, sifat pseudo-polynomial, dan Q&A jebakan dosen AKA."
    };
    const pEl = $("presenter-step-text");
    if (pEl && teksPanduan[tabId]) pEl.textContent = teksPanduan[tabId];
  }

  function renderUlangGrafikUtama() {
    CH.gambarLineChart($("main-chart-container"), state.hasilBatch, {
      metrik: state.chartMetrik,
      skala: state.chartSkala,
      statistik: state.chartStatistik,
      labelX: state.modeBatch === "pseudo" ? "W" : "n"
    });
  }

  function renderTabelBenchmark() {
    const tbody = $("benchmark-tbody");
    tbody.innerHTML = "";

    if (!state.hasilBatch.length) {
      tbody.innerHTML = `<tr><td colspan="10" class="center" style="color:var(--text-subtle);padding:20px;">Belum ada hasil benchmark.</td></tr>`;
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
          ? `<span class="badge badge-naive">BEDA!</span>`
          : `<span class="badge badge-warn">LIMIT</span>`;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="center"><strong>${b.n}</strong></td>
        <td class="center">${b.W}</td>
        <td>${BM.formatMs(tIter, b.iteratif.dieksekusi, b.iteratif.dilewati)}</td>
        <td>${BM.formatMs(tMemo, b.memo.dieksekusi, b.memo.dilewati)}</td>
        <td>${BM.formatMs(tNaif, b.naif.dieksekusi, b.naif.dilewati)}</td>
        <td>${b.iteratif.dieksekusi ? BM.formatAngka(b.iteratif.operasi) : "—"}</td>
        <td>${b.memo.dieksekusi ? BM.formatAngka(b.memo.operasi) : "—"}</td>
        <td>${b.memo.dieksekusi ? BM.formatAngka(b.memo.stateDihitung) : "—"}</td>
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
      $("kpi-naive-val").textContent = "—";
      $("kpi-naive-sub").textContent = `Tidak aktif / n > ${K.BATAS_N_NAIF}`;
    }

    const semuaIdentik = state.hasilBatch.every((b) => b.statusValidasi !== "BEDA");
    $("kpi-valid-val").textContent = semuaIdentik ? "100% IDENTIK" : "PERIKSA!";
    $("kpi-valid-sub").textContent = `${state.hasilBatch.length} titik uji • MaxProfit akhir ${terakhir.maxProfit.toFixed(2)}`;
  }

  function renderInsight() {
    const daftar = BM.buatInsightOtomatis(state.hasilBatch, state.modeBatch);
    const box = $("insight-box");
    if (!daftar.length) {
      box.innerHTML = "Jalankan pengujian untuk melihat analisis otomatis perbandingan kedua algoritma.";
      return;
    }
    box.innerHTML = daftar.map((t) => `<p style="margin:0 0 6px;">• ${t}</p>`).join("");
  }

  // Jalankan Batch Benchmark secara asinkron per titik agar UI & progress bar responsif
  async function jalankanBenchmarkBatch() {
    const btn = $("btn-run-batch");
    btn.disabled = true;
    const progWrap = $("batch-progress-wrap");
    const progFill = $("batch-progress-fill");
    progWrap.style.display = "block";
    progFill.style.width = "0%";

    const mode = $("cfg-mode").value; // "n" | "pseudo"
    const skenario = $("cfg-skenario").value;
    const modeMemo = $("cfg-memo-mode").value;
    const jumlahRun = Math.max(1, Math.min(20, parseInt($("cfg-runs").value, 10) || 5));
    const pilihIter = $("chk-iter").checked;
    const pilihMemo = $("chk-memo").checked;
    const pilihNaif = $("chk-naive").checked;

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
        if (!ns.length) ns = [5, 10, 20, 50, 100];
      }
      daftarTitik = ns.map((n) => ({ n, W: WTetap }));
    }

    state.modeBatch = mode;
    state.skenarioBatch = skenario;
    state.modeMemoBatch = modeMemo;
    state.jumlahRunBatch = jumlahRun;
    state.hasilBatch = [];

    for (let idx = 0; idx < daftarTitik.length; idx++) {
      const { n, W } = daftarTitik[idx];
      await new Promise((r) => setTimeout(r, 15)); // Beri napas browser merender progress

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
      progFill.style.width = `${Math.round(((idx + 1) / daftarTitik.length) * 100)}%`;
    }

    renderKPIBatch();
    renderTabelBenchmark();
    renderUlangGrafikUtama();
    renderInsight();

    setTimeout(() => {
      progWrap.style.display = "none";
      btn.disabled = false;
    }, 250);
  }

  // Bandingkan Best Case vs Normal vs Worst Case sekaligus
  async function jalankanBanding3Skenario() {
    const btn = $("btn-run-3skenario");
    btn.disabled = true;

    const n = Math.max(10, Math.min(800, parseInt($("sken-n").value, 10) || 120));
    const W = Math.max(20, Math.min(2000, parseInt($("sken-W").value, 10) || 200));
    const modeMemo = $("sken-memo-mode").value;

    const daftar = [
      { id: "best", nama: "Best Case", sub: "Semua w_i > W (pruning)" },
      { id: "normal", nama: "Normal", sub: "Distribusi dataset" },
      { id: "worst", nama: "Worst Case", sub: "w_i kecil & beragam" }
    ];

    state.hasil3Skenario = [];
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
    btn.disabled = false;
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
        <td class="left"><strong>${d.nama}</strong><br><span style="font-size:0.75rem;color:var(--text-subtle)">${d.sub}</span></td>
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
      noteEl.innerHTML = `<strong>Perhatikan fakta penting untuk n=${n}, W=${W} (Mode Array Penuh):</strong> Pada <em>Best Case</em>, pemanggilan rekursif Memo turun drastis menjadi hanya <strong>${BM.formatAngka(state.hasil3Skenario[0].hasil.memo.operasi)}</strong> kali (vs Iteratif tetap <strong>${BM.formatAngka(state.hasil3Skenario[0].hasil.iteratif.operasi)}</strong>). Namun waktu <em>running time</em> Best Case tidak menjadi nol karena inisialisasi <code>memo.fill(-1)</code> tetap memakan waktu Θ(n·W). Coba ubah ke <strong>Sparse Map</strong> lalu jalankan ulang untuk melihat perbedaannya!`;
    } else {
      noteEl.innerHTML = `<strong>Mode Sparse Map (n=${n}, W=${W}):</strong> Tanpa inisialisasi array penuh, <em>Best Case</em> Top-Down DP benar-benar selesai dalam <strong>O(n)</strong> (${BM.formatAngka(state.hasil3Skenario[0].hasil.memo.operasi)} panggilan, <strong>${BM.formatMs(state.hasil3Skenario[0].hasil.memo.waktuMeanMs, true, false)}</strong>), jauh lebih cepat dibanding Iteratif yang selalu Θ(n·W)!`;
    }
  }

  // Uji Single Portofolio (Tampilkan detail produk terpilih)
  function jalankanSingleTest() {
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

    const summary = $("single-summary");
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

    const tbody = $("single-items-tbody");
    tbody.innerHTML = "";
    const setDipilih = new Set(dipilih);
    sampel.slice(0, 60).forEach((p, idx) => {
      const aktif = setDipilih.has(idx);
      const tr = document.createElement("tr");
      if (aktif) tr.style.background = "var(--ok-soft)";
      tr.innerHTML = `
        <td class="center">${p.id}</td>
        <td>${p.nominalAsli.toFixed(2)}</td>
        <td class="center"><strong>${p.bobot}</strong></td>
        <td>${p.persenYield.toFixed(2)}%</td>
        <td><strong>${p.keuntungan.toFixed(2)}</strong></td>
        <td class="center">${aktif ? `<span class="badge badge-ok">DIPILIH</span>` : `<span class="badge" style="background:var(--surface-soft);color:var(--text-subtle);">Lewati</span>`}</td>
      `;
      tbody.appendChild(tr);
    });
    if (sampel.length > 60) {
      const trInfo = document.createElement("tr");
      trInfo.innerHTML = `<td colspan="6" class="center" style="color:var(--text-subtle);">Menampilkan 60 produk pertama dari ${sampel.length} kandidat (total ${dipilih.length} produk terpilih optimal).</td>`;
      tbody.appendChild(trInfo);
    }
  }

  // Mini DP Table Visualizer (5 produk, W=7)
  function initVisualizer() {
    const W = 7;
    state.miniRekaman = K.rekamLangkahDP(state.miniData, W);
    state.miniIndex = -1;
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

    let html = `<div class="table-wrap"><table class="dp-grid"><thead><tr><th class="left">Produk (w, v)</th>`;
    for (let w = 0; w <= rec.W; w++) html += `<th>w=${w}</th>`;
    html += `</tr></thead><tbody>`;

    for (let i = 0; i <= rec.n; i++) {
      const label = i === 0 ? "i=0 (Kosong)" : `${i}. ${state.miniData[i - 1].nama} (${state.miniData[i - 1].bobot}, ${state.miniData[i - 1].keuntungan})`;
      html += `<tr><td class="left" style="font-weight:600;">${label}</td>`;
      for (let w = 0; w <= rec.W; w++) {
        const val = snap[i * stride + w];
        let cls = "";
        if (aktif && aktif.i === i && aktif.w === w) cls = "dp-cell-active";
        else if (setJalur.has(`${i},${w}`)) cls = "dp-cell-path";
        html += `<td class="${cls}">${val < 0 ? "·" : val}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody></table></div>`;
    container.innerHTML = html;

    if (state.miniIndex < 0) {
      status.innerHTML = `Tabel dasar <code>K(0, w) = 0</code> dan <code>K(i, 0) = 0</code> siap diisi. Klik <strong>Langkah Berikutnya</strong> atau <strong>Putar Otomatis</strong> saat presentasi!`;
    } else if (selesai) {
      const nama = rec.produkTerpilih.map((idx) => state.miniData[idx].nama).join(", ");
      status.innerHTML = `<strong>Selesai!</strong> Sel hijau menunjukkan jalur <em>backtracking</em> optimal: <strong>${nama}</strong> dengan total keuntungan <strong>${rec.maxProfit}</strong> (kapasitas W=${rec.W}).`;
    } else {
      status.innerHTML = `Langkah <strong>${state.miniIndex + 1}/${rec.langkah.length}</strong> — Mengisi <code>K(${aktif.i}, ${aktif.w}) = ${aktif.nilai}</code> (${aktif.keputusan.toUpperCase()}): ${aktif.alasan}`;
    }
  }

  function stopAutoMini() {
    if (state.miniTimer) {
      clearInterval(state.miniTimer);
      state.miniTimer = null;
      $("btn-mini-play").textContent = "▶ Putar Otomatis";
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
    progFill.style.width = "0%";
    msg.textContent = `Membaca ${file.name} secara bertahap...`;

    try {
      const res = await DS.muatFileKaggleCSV(file, {
        faktorSkala,
        maksBaris,
        onProgress: (pct, jumlah) => {
          progFill.style.width = `${pct}%`;
          msg.textContent = `Memproses ${file.name}: ${pct}% (${jumlah.toLocaleString("id-ID")} transaksi valid)...`;
        }
      });

      state.sumberRaw = res.items;
      state.faktorSkala = faktorSkala;
      state.isRealCSV = true;
      state.sumberNama = `Dataset Asli: ${res.statistik.namaFile}`;
      perbaruiStatusHeader();

      msg.innerHTML = `✅ Berhasil memuat <strong>${res.statistik.totalValid.toLocaleString("id-ID")}</strong> transaksi valid (dilewati: ${res.statistik.dilewatiFraud.toLocaleString("id-ID")} fraud <code>Class=1</code>, ${res.statistik.dilewatiNol.toLocaleString("id-ID")} nominal 0).`;
      progWrap.style.display = "none";
    } catch (err) {
      msg.innerHTML = `❌ Gagal membaca CSV: ${err.message}`;
      progWrap.style.display = "none";
    }
  }

  // Event Binding
  function initEvents() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => pindahTab(btn.dataset.tab));
    });

    document.querySelectorAll(".step-card[data-jump]").forEach((card) => {
      card.addEventListener("click", () => pindahTab(card.dataset.jump));
    });

    $("btn-theme").addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      document.documentElement.setAttribute("data-theme", isDark ? "light" : "dark");
      $("btn-theme").textContent = isDark ? "🌙 Mode Gelap" : "☀️ Mode Terang";
      renderUlangGrafikUtama();
      if (state.hasil3Skenario.length) {
        CH.gambarBarSkenario($("skenario-chart-container"), state.hasil3Skenario, state.skenMetrik);
      }
    });

    $("btn-presenter").addEventListener("click", () => {
      const aktif = document.body.classList.toggle("presenter-mode");
      $("btn-presenter").classList.toggle("active", aktif);
      $("btn-presenter").textContent = aktif ? "🎤 Mode Presentasi: ON" : "🎤 Mode Presentasi";
    });

    // Mode input toggle
    $("cfg-mode").addEventListener("change", (e) => {
      const isPseudo = e.target.value === "pseudo";
      $("group-mode-n").style.display = isPseudo ? "none" : "block";
      $("group-mode-pseudo").style.display = isPseudo ? "block" : "none";
    });

    $("cfg-preset").addEventListener("change", (e) => {
      $("group-n-custom").style.display = e.target.value === "custom" ? "block" : "none";
    });

    $("cfg-skala").addEventListener("change", () => {
      const skalaBaru = Math.max(0.1, parseFloat($("cfg-skala").value) || 10);
      state.faktorSkala = skalaBaru;
      state.sumberRaw = DS.terapkanSkalaUlang(state.sumberRaw, skalaBaru);
      perbaruiStatusHeader();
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
        document.querySelectorAll("[data-chart-metrik]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.chartMetrik = btn.dataset.chartMetrik;
        renderUlangGrafikUtama();
      });
    });

    document.querySelectorAll("[data-chart-skala]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-chart-skala]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.chartSkala = btn.dataset.chartSkala;
        renderUlangGrafikUtama();
      });
    });

    document.querySelectorAll("[data-chart-stat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-chart-stat]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.chartStatistik = btn.dataset.chartStat;
        renderKPIBatch();
        renderTabelBenchmark();
        renderUlangGrafikUtama();
      });
    });

    document.querySelectorAll("[data-sken-metrik]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-sken-metrik]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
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
    $("btn-export-png").addEventListener("click", () => CH.unduhPNG($("main-chart-container"), `grafik_01knapsack_${state.modeBatch}.png`));
    $("btn-export-svg").addEventListener("click", () => CH.unduhSVG($("main-chart-container"), `grafik_01knapsack_${state.modeBatch}.svg`));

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
      $("btn-mini-play").textContent = "⏸ Jeda";
      state.miniTimer = setInterval(() => {
        if (state.miniIndex < state.miniRekaman.langkah.length - 1) {
          state.miniIndex++;
          renderVisualizer();
        } else {
          stopAutoMini();
        }
      }, 280);
    });

    // Keyboard shortcuts ramah presentasi!
    document.addEventListener("keydown", (e) => {
      if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
      if (e.key === "1") pindahTab("overview");
      else if (e.key === "2") pindahTab("benchmark");
      else if (e.key === "3") pindahTab("skenario");
      else if (e.key === "4") pindahTab("single");
      else if (e.key === "5") pindahTab("teori");
      else if (e.key.toLowerCase() === "p") $("btn-presenter").click();
      else if (e.key.toLowerCase() === "d") $("btn-theme").click();
    });
  }

  // Bootstrap awal: jalankan demo default langsung agar layar langsung hidup saat dibuka!
  document.addEventListener("DOMContentLoaded", () => {
    perbaruiStatusHeader();
    initEvents();
    initVisualizer();
    jalankanSingleTest();
    jalankanBenchmarkBatch();
  });
})();

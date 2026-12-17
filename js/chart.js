/* ==========================================================================
   MODUL 4: VISUALISASI GRAFIK SVG INTERAKTIF (100% OFFLINE TANPA CDN)
   --------------------------------------------------------------------------
   - Grafik Garis: Running Time (ms) atau Jumlah Operasi (linear / log10)
   - Grafik Batang: Perbandingan 3 Skenario (Best vs Normal vs Worst Case)
   - Mendukung tooltip interaktif, ekspor SVG vektor, dan ekspor PNG tajam.
   ========================================================================== */

window.AKA = window.AKA || {};

window.AKA.Chart = (function () {
  "use strict";

  function warnaTema() {
    const gelap = document.documentElement.getAttribute("data-theme") === "dark";
    return {
      bg: gelap ? "#131b29" : "#ffffff",
      grid: gelap ? "#2b3950" : "#e2e8f0",
      axis: gelap ? "#94a3b8" : "#334155",
      text: gelap ? "#f8fafc" : "#0f172a",
      muted: gelap ? "#94a3b8" : "#475569",
      iter: gelap ? "#60a5fa" : "#1d4ed8",
      memo: gelap ? "#2dd4bf" : "#0f766e",
      naive: gelap ? "#f87171" : "#b91c1c"
    };
  }

  function buatEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  function formatTick(val, metrik) {
    if (metrik === "ops") {
      if (val >= 1e6) return (val / 1e6).toFixed(1) + "M";
      if (val >= 1e3) return (val / 1e3).toFixed(val >= 1e4 ? 0 : 1) + "k";
      return Math.round(val).toString();
    }
    if (val >= 10) return val.toFixed(1);
    if (val >= 1) return val.toFixed(2);
    if (val >= 0.01) return val.toFixed(3);
    if (val >= 0.0001) return val.toFixed(4);
    return val.toFixed(5);
  }

  function gambarLineChart(container, baris, opsi = {}) {
    container.innerHTML = "";
    if (!baris || !baris.length) {
      container.innerHTML = `<div class="chart-placeholder">Belum ada data benchmark. Klik <strong>Jalankan Benchmark</strong> untuk menampilkan grafik.</div>`;
      return;
    }

    const metrik = opsi.metrik || "waktu";      // "waktu" | "ops"
    const skala = opsi.skala || "linear";       // "linear" | "log"
    const statistik = opsi.statistik || "mean"; // "mean" | "median"
    const labelX = opsi.labelX || "n";          // "n" | "W"
    const c = warnaTema();

    const W = 820, H = 350;
    const padL = 78, padR = 28, padT = 38, padB = 58;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const getValRaw = (res) => {
      if (!res || !res.dieksekusi) return null;
      if (metrik === "ops") return res.operasi;
      return statistik === "median" ? res.waktuMedianMs : res.waktuMeanMs;
    };

    const getY = (raw) => {
      if (skala === "log") {
        const floorVal = metrik === "ops" ? 1 : 0.00005;
        return Math.log10(Math.max(raw, floorVal));
      }
      return raw;
    };

    const semuaY = [];
    for (const b of baris) {
      [b.iteratif, b.memo, b.naif].forEach((r) => {
        const v = getValRaw(r);
        if (v !== null) semuaY.push(getY(v));
      });
    }

    if (!semuaY.length) return;

    let yMin = skala === "log" ? Math.floor(Math.min(...semuaY)) : 0;
    let yMax = skala === "log" ? Math.ceil(Math.max(...semuaY)) : Math.max(...semuaY) * 1.16;
    if (yMax <= yMin) yMax = yMin + 1;

    const mapX = (idx) =>
      baris.length === 1 ? padL + plotW / 2 : padL + (idx / (baris.length - 1)) * plotW;
    const mapY = (y) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

    const svg = buatEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      width: "100%",
      height: "auto",
      role: "img",
      style: `background:${c.bg};border-radius:8px;display:block;font-family:Segoe UI,Arial,sans-serif;`
    });

    // Grid horizontal & Y labels
    const numTicks = skala === "log" ? Math.min(7, Math.max(2, Math.round(yMax - yMin))) : 5;
    for (let t = 0; t <= numTicks; t++) {
      const yVal = yMin + (t / numTicks) * (yMax - yMin);
      const py = mapY(yVal);
      svg.appendChild(buatEl("line", { x1: padL, y1: py, x2: W - padR, y2: py, stroke: c.grid, "stroke-width": 1 }));
      const rawTick = skala === "log" ? Math.pow(10, yVal) : yVal;
      const lbl = buatEl("text", { x: padL - 10, y: py + 4, "text-anchor": "end", "font-size": 11, fill: c.muted });
      lbl.textContent = formatTick(rawTick, metrik);
      svg.appendChild(lbl);
    }

    // Sumbu X dan Y
    svg.appendChild(buatEl("line", { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: c.axis, "stroke-width": 1.5 }));
    svg.appendChild(buatEl("line", { x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH, stroke: c.axis, "stroke-width": 1.5 }));

    // X ticks
    baris.forEach((b, idx) => {
      const px = mapX(idx);
      svg.appendChild(buatEl("line", { x1: px, y1: padT + plotH, x2: px, y2: padT + plotH + 5, stroke: c.axis, "stroke-width": 1 }));
      const tMain = buatEl("text", { x: px, y: padT + plotH + 19, "text-anchor": "middle", "font-size": 11.5, fill: c.text, "font-weight": 600 });
      tMain.textContent = labelX === "W" ? `W=${b.W}` : `${b.n}`;
      svg.appendChild(tMain);

      const tSub = buatEl("text", { x: px, y: padT + plotH + 33, "text-anchor": "middle", "font-size": 9.5, fill: c.muted });
      tSub.textContent = labelX === "W" ? `n=${b.n}` : `W=${b.W}`;
      svg.appendChild(tSub);
    });

    // Axis titles
    const xTitle = buatEl("text", { x: padL + plotW / 2, y: H - 9, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: c.text });
    xTitle.textContent = labelX === "W" ? "Kapasitas Modal W (n tetap, Uji Pseudo-Polynomial)" : "Ukuran Input n (Jumlah Produk Investasi)";
    svg.appendChild(xTitle);

    const yTitle = buatEl("text", {
      x: 17, y: padT + plotH / 2, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: c.text,
      transform: `rotate(-90 17 ${padT + plotH / 2})`
    });
    const yNama = metrik === "ops" ? "Jumlah Operasi / Pemanggilan" : `Running Time (ms, ${statistik})`;
    yTitle.textContent = skala === "log" ? `${yNama} [log10]` : yNama;
    svg.appendChild(yTitle);

    // Legend
    const seri = [
      { key: "iteratif", nama: "Iteratif Bottom-Up DP", warna: c.iter, dash: "" },
      { key: "memo", nama: "Rekursif Top-Down Memo", warna: c.memo, dash: "7,4" },
      { key: "naif", nama: "Rekursif Naif O(2ⁿ)", warna: c.naive, dash: "2,3" }
    ];

    let legX = padL;
    seri.forEach((s) => {
      if (!baris.some((b) => b[s.key] && b[s.key].dieksekusi)) return;
      svg.appendChild(buatEl("line", {
        x1: legX, y1: 18, x2: legX + 24, y2: 18,
        stroke: s.warna, "stroke-width": 3, ...(s.dash ? { "stroke-dasharray": s.dash } : {})
      }));
      const txt = buatEl("text", { x: legX + 30, y: 22, "font-size": 11.5, "font-weight": 600, fill: c.text });
      txt.textContent = s.nama;
      svg.appendChild(txt);
      legX += s.nama.length * 6.8 + 52;
    });

    const tooltip = document.getElementById("chart-tooltip");

    // Plot garis & titik interaktif
    seri.forEach((s) => {
      let d = "";
      let mulai = false;
      const dots = [];

      baris.forEach((b, idx) => {
        const raw = getValRaw(b[s.key]);
        if (raw === null) {
          mulai = false;
          return;
        }
        const px = mapX(idx);
        const py = mapY(getY(raw));
        d += (mulai ? " L " : "M ") + `${px.toFixed(1)} ${py.toFixed(1)}`;
        mulai = true;
        dots.push({ px, py, b, raw });
      });

      if (!d) return;

      svg.appendChild(buatEl("path", {
        d, fill: "none", stroke: s.warna, "stroke-width": 2.7,
        "stroke-linecap": "round", "stroke-linejoin": "round",
        ...(s.dash ? { "stroke-dasharray": s.dash } : {})
      }));

      dots.forEach(({ px, py, b, raw }) => {
        const nilaiTxt =
          metrik === "ops"
            ? `${Number(raw).toLocaleString("id-ID")} operasi`
            : window.AKA.Benchmark.formatMs(raw, true, false);
        const circle = buatEl("circle", {
          cx: px, cy: py, r: 4.8, fill: s.warna, stroke: c.bg, "stroke-width": 1.8,
          tabindex: "0",
          role: "button",
          "aria-label": `${s.nama}, n=${b.n}, W=${b.W}, nilai ${nilaiTxt}, max profit ${b.maxProfit.toFixed(2)}`,
          style: "cursor:pointer;"
        });

        const tampilTooltip = (xPos, yPos) => {
          circle.setAttribute("r", 7);
          if (!tooltip) return;
          tooltip.innerHTML =
            `<strong style="color:${s.warna}">${s.nama}</strong><br>` +
            `n = <b>${b.n}</b>, W = <b>${b.W}</b><br>` +
            `Nilai: <b>${nilaiTxt}</b><br>` +
            `Max Profit: <b>${b.maxProfit.toFixed(2)}</b>` +
            (s.key === "memo" ? `<br>State unik: ${b.memo.stateDihitung.toLocaleString("id-ID")} | Cache hit: ${b.memo.cacheHit.toLocaleString("id-ID")}` : "");
          tooltip.style.display = "block";
          tooltip.style.left = Math.min(window.innerWidth - 260, Math.max(10, xPos)) + "px";
          tooltip.style.top = Math.max(10, yPos) + "px";
        };

        const sembunyiTooltip = () => {
          circle.setAttribute("r", 4.8);
          if (tooltip) tooltip.style.display = "none";
        };

        circle.addEventListener("mouseenter", (ev) => tampilTooltip(ev.clientX + 14, ev.clientY - 12));
        circle.addEventListener("mousemove", (ev) => {
          if (!tooltip) return;
          tooltip.style.left = Math.min(window.innerWidth - 260, Math.max(10, ev.clientX + 14)) + "px";
          tooltip.style.top = Math.max(10, ev.clientY - 12) + "px";
        });
        circle.addEventListener("mouseleave", sembunyiTooltip);
        circle.addEventListener("focus", () => {
          const rect = circle.getBoundingClientRect();
          tampilTooltip(rect.left + 14, rect.top - 12);
        });
        circle.addEventListener("blur", sembunyiTooltip);
        circle.addEventListener("click", () => {
          const rect = circle.getBoundingClientRect();
          tampilTooltip(rect.left + 14, rect.top - 12);
        });

        svg.appendChild(circle);
      });
    });

    container.appendChild(svg);
  }

  function gambarBarSkenario(container, dataSkenario, metrik = "ops") {
    container.innerHTML = "";
    if (!dataSkenario || !dataSkenario.length) return;
    const c = warnaTema();

    const W = 820, H = 290;
    const padL = 78, padR = 26, padT = 38, padB = 50;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const getV = (r) => {
      if (!r || !r.dieksekusi) return 0;
      return metrik === "ops" ? r.operasi : r.waktuMeanMs;
    };

    let yMax = 0;
    dataSkenario.forEach((d) => {
      yMax = Math.max(yMax, getV(d.hasil.iteratif), getV(d.hasil.memo));
    });
    if (yMax <= 0) yMax = 1;
    yMax *= 1.18;

    const mapY = (v) => padT + plotH - (v / yMax) * plotH;

    const svg = buatEl("svg", {
      viewBox: `0 0 ${W} ${H}`, width: "100%", height: "auto",
      style: `background:${c.bg};border-radius:8px;display:block;font-family:Segoe UI,Arial,sans-serif;`
    });

    for (let t = 0; t <= 4; t++) {
      const val = (t / 4) * yMax;
      const py = mapY(val);
      svg.appendChild(buatEl("line", { x1: padL, y1: py, x2: W - padR, y2: py, stroke: c.grid, "stroke-width": 1 }));
      const txt = buatEl("text", { x: padL - 10, y: py + 4, "text-anchor": "end", "font-size": 11, fill: c.muted });
      txt.textContent = formatTick(val, metrik);
      svg.appendChild(txt);
    }

    svg.appendChild(buatEl("line", { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: c.axis, "stroke-width": 1.5 }));
    svg.appendChild(buatEl("line", { x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH, stroke: c.axis, "stroke-width": 1.5 }));

    // Legend
    svg.appendChild(buatEl("rect", { x: padL, y: 12, width: 14, height: 10, fill: c.iter, rx: 2 }));
    const l1 = buatEl("text", { x: padL + 20, y: 21, "font-size": 11.5, "font-weight": 600, fill: c.text });
    l1.textContent = "Iteratif Bottom-Up DP";
    svg.appendChild(l1);

    svg.appendChild(buatEl("rect", { x: padL + 190, y: 12, width: 14, height: 10, fill: c.memo, rx: 2 }));
    const l2 = buatEl("text", { x: padL + 210, y: 21, "font-size": 11.5, "font-weight": 600, fill: c.text });
    l2.textContent = "Rekursif Top-Down Memo";
    svg.appendChild(l2);

    const groupW = plotW / dataSkenario.length;
    const barW = Math.min(68, groupW * 0.28);

    dataSkenario.forEach((d, idx) => {
      const cx = padL + groupW * idx + groupW / 2;

      const vIter = getV(d.hasil.iteratif);
      const hIter = (vIter / yMax) * plotH;
      svg.appendChild(buatEl("rect", { x: cx - barW - 5, y: padT + plotH - hIter, width: barW, height: Math.max(2, hIter), fill: c.iter, rx: 4 }));
      const lblI = buatEl("text", { x: cx - barW / 2 - 5, y: padT + plotH - hIter - 6, "text-anchor": "middle", "font-size": 10.5, "font-weight": 700, fill: c.iter });
      lblI.textContent = metrik === "ops" ? formatTick(vIter, "ops") : window.AKA.Benchmark.formatMs(vIter, true, false);
      svg.appendChild(lblI);

      const vMemo = getV(d.hasil.memo);
      const hMemo = (vMemo / yMax) * plotH;
      svg.appendChild(buatEl("rect", { x: cx + 5, y: padT + plotH - hMemo, width: barW, height: Math.max(2, hMemo), fill: c.memo, rx: 4 }));
      const lblM = buatEl("text", { x: cx + barW / 2 + 5, y: padT + plotH - hMemo - 6, "text-anchor": "middle", "font-size": 10.5, "font-weight": 700, fill: c.memo });
      lblM.textContent = metrik === "ops" ? formatTick(vMemo, "ops") : window.AKA.Benchmark.formatMs(vMemo, true, false);
      svg.appendChild(lblM);

      const xLbl = buatEl("text", { x: cx, y: padT + plotH + 20, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: c.text });
      xLbl.textContent = d.nama;
      svg.appendChild(xLbl);

      const xSub = buatEl("text", { x: cx, y: padT + plotH + 34, "text-anchor": "middle", "font-size": 10, fill: c.muted });
      xSub.textContent = d.sub;
      svg.appendChild(xSub);
    });

    container.appendChild(svg);
  }

  function unduhSVG(container, namaFile = "grafik_knapsack.svg") {
    const svg = container.querySelector("svg");
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = namaFile;
    a.click();
    URL.revokeObjectURL(url);
  }

  function unduhPNG(container, namaFile = "grafik_knapsack.png") {
    const svg = container.querySelector("svg");
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1640;
      canvas.height = 700;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = warnaTema().bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = namaFile;
      a.click();
    };
    img.src = url;
  }

  return {
    gambarLineChart,
    gambarBarSkenario,
    unduhSVG,
    unduhPNG
  };
})();

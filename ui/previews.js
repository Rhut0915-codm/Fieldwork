// Lightweight live preview canvases rendered inside each of the 5 Hub index plates.

window.Previews = (() => {
  let running = true;

  function prep(id) {
    const c = document.getElementById(id);
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(220, r.width || 300);
    const h = Math.max(96, r.height || 116);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const cx = c.getContext("2d");
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, w, h);
    return { w, h, cx };
  }

  function drawFinance(t) {
    const p = prep("prev-finance");
    if (!p) return;
    const { w, h, cx } = p;
    const base = h * 0.62;
    cx.strokeStyle = "#d8d0c0";
    cx.beginPath();
    cx.moveTo(10, base);
    cx.lineTo(w - 10, base);
    cx.stroke();

    for (let k = 0; k < 7; k++) {
      cx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const drift = (k - 3) * 11 * u + Math.sin(u * 5 + t * 1.4 + k) * 7 * u;
        const x = 14 + u * (w - 28);
        const y = base - u * 18 + drift;
        if (i === 0) cx.moveTo(x, y);
        else cx.lineTo(x, y);
      }
      cx.strokeStyle = k === 3 ? "#c84b26" : "rgba(200, 75, 38, 0.25)";
      cx.lineWidth = k === 3 ? 2.2 : 1.1;
      cx.stroke();
    }
  }

  function drawBiomedical(t) {
    const p = prep("prev-biomedical");
    if (!p) return;
    const { w, h, cx } = p;
    cx.strokeStyle = "#b91c48";
    cx.lineWidth = 1.8;
    cx.beginPath();
    for (let x = 0; x < w; x += 2) {
      const ph = ((x * 0.045 - t * 2.2) % 3.2 + 3.2) % 3.2;
      let y = h * 0.54;
      if (ph > 0.8 && ph < 1.0) y -= 8 * Math.sin((ph - 0.8) * Math.PI / 0.2);
      else if (ph >= 1.15 && ph < 1.24) y += 7;
      else if (ph >= 1.24 && ph < 1.36) y -= 34 * Math.sin((ph - 1.24) * Math.PI / 0.12);
      else if (ph >= 1.36 && ph < 1.46) y += 11;
      else if (ph >= 1.75 && ph < 2.15) y -= 10 * Math.sin((ph - 1.75) * Math.PI / 0.4);
      if (x === 0) cx.moveTo(x, y);
      else cx.lineTo(x, y);
    }
    cx.stroke();
  }

  function drawHeat(t) {
    const p = prep("prev-heat");
    if (!p) return;
    const { w, h, cx } = p;
    const cols = 15, rows = 6;
    const cw = w / cols, ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cool = Math.exp(-((c - 7 + Math.sin(t) * 2) ** 2 + (r - 2.5) ** 2) / 10);
        cx.fillStyle = cool > 0.48
          ? `rgba(22, 121, 75, ${0.25 + cool * 0.55})`
          : `rgba(217, 72, 38, ${0.18 + (1 - cool) * 0.35})`;
        cx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
    // Wind streamlines
    cx.strokeStyle = "rgba(24, 24, 22, 0.35)";
    cx.lineWidth = 1.2;
    for (let k = 0; k < 5; k++) {
      const x0 = ((t * 48 + k * 62) % (w + 40)) - 20;
      const y0 = 18 + k * 20;
      cx.beginPath();
      cx.moveTo(x0, y0);
      cx.lineTo(x0 + 26, y0 - 6);
      cx.stroke();
    }
  }

  function drawCircadian(t) {
    const p = prep("prev-circadian");
    if (!p) return;
    const { w, h, cx } = p;
    cx.strokeStyle = "#b76e00";
    cx.lineWidth = 2;
    cx.beginPath();
    for (let x = 10; x < w - 10; x += 3) {
      const u = (x - 10) / (w - 20);
      const y = h * 0.52 - Math.sin(u * Math.PI * 2 - 0.5) * 28;
      if (x === 10) cx.moveTo(x, y);
      else cx.lineTo(x, y);
    }
    cx.stroke();

    const sunU = (t * 0.14) % 1;
    const sx = 10 + sunU * (w - 20);
    const sy = h * 0.52 - Math.sin(sunU * Math.PI * 2 - 0.5) * 28;
    cx.fillStyle = "#b76e00";
    cx.beginPath();
    cx.arc(sx, sy, 5, 0, Math.PI * 2);
    cx.fill();
  }

  function drawQuantum(t) {
    const p = prep("prev-quantum");
    if (!p) return;
    const { w, h, cx } = p;
    // Left: miniature 5-node split graph
    const pts = [[0.14, 0.32], [0.28, 0.22], [0.42, 0.5], [0.25, 0.78], [0.12, 0.65]];
    const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 2]];
    links.forEach(([a, b], idx) => {
      const A = pts[a], B = pts[b];
      cx.strokeStyle = idx === 1 ? "#c84b26" : "rgba(29, 78, 216, 0.45)";
      cx.setLineDash(idx === 1 ? [4, 4] : []);
      cx.beginPath();
      cx.moveTo(A[0] * w, A[1] * h);
      cx.lineTo(B[0] * w, B[1] * h);
      cx.stroke();
    });
    cx.setLineDash([]);
    pts.forEach((pt, idx) => {
      cx.fillStyle = idx < 2 ? "#c84b26" : "#1d4ed8";
      cx.beginPath();
      cx.arc(pt[0] * w, pt[1] * h, 5.5, 0, Math.PI * 2);
      cx.fill();
    });

    // Right: spinning 3D Bloch sphere sketch
    const bx = w * 0.76, by = h * 0.5, R = 38;
    cx.strokeStyle = "#b5ac99";
    cx.lineWidth = 1.2;
    cx.beginPath();
    cx.arc(bx, by, R, 0, Math.PI * 2);
    cx.stroke();
    cx.beginPath();
    cx.ellipse(bx, by, R, R * 0.34, 0, 0, Math.PI * 2);
    cx.stroke();

    const vx = Math.cos(t * 1.4) * R * 0.72;
    const vy = Math.sin(t * 0.9) * R * 0.58;
    cx.strokeStyle = "#1d4ed8";
    cx.lineWidth = 2.2;
    cx.beginPath();
    cx.moveTo(bx, by);
    cx.lineTo(bx + vx, by - vy);
    cx.stroke();
    cx.fillStyle = "#1d4ed8";
    cx.beginPath();
    cx.arc(bx + vx, by - vy, 3.5, 0, Math.PI * 2);
    cx.fill();
  }

  function loop(now) {
    if (running) {
      const t = now * 0.001;
      drawFinance(t);
      drawBiomedical(t);
      drawHeat(t);
      drawCircadian(t);
      drawQuantum(t);
    }
    requestAnimationFrame(loop);
  }

  return {
    start() {
      requestAnimationFrame(loop);
    },
    setActive(flag) {
      running = flag;
    },
  };
})();

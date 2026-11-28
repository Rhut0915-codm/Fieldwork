// 03 Sustainability: Paintable 30x20 city block microclimate + wind streamlines.

window.Albedo = (() => {
  let canvas, ctx;
  let grid = [];
  let result = null;
  let brush = 2; // Tree canopy default
  let painting = false;
  let compareMode = false;
  let hoverCell = null;
  let running = false;

  const streamlines = Array.from({ length: 54 }, () => ({
    x: Math.random(),
    y: Math.random(),
    len: 0.03 + Math.random() * 0.04,
  }));

  const CELL_LABELS = {
    0: "Asphalt",
    1: "Building",
    2: "Tree Canopy",
    3: "Cool Roof",
    4: "Permeable Park",
    5: "Water Mist",
  };

  function fit() {
    const r = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, r.width);
    const h = Math.max(260, r.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function tempColor(t) {
    // 25.5 C -> cool blue, 34 C -> sand/gold, 42 C -> hot vermilion
    const u = Math.max(0, Math.min(1, (t - 25.5) / 16.5));
    if (u < 0.45) {
      const k = u / 0.45;
      return `rgb(${Math.round(29 + k * 76)}, ${Math.round(111 + k * 68)}, ${Math.round(165 - k * 35)})`;
    }
    const k = (u - 0.45) / 0.55;
    return `rgb(${Math.round(105 + k * 122)}, ${Math.round(179 - k * 107)}, ${Math.round(130 - k * 92)})`;
  }

  function draw(now) {
    if (!running || !canvas || !result) return;
    const { w, h } = fit();
    ctx.clearRect(0, 0, w, h);

    const rows = result.rows;
    const cols = result.cols;
    const cw = w / cols;
    const ch = h / rows;
    const tempGrid = compareMode ? result.baseline_temp : result.temp;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tVal = tempGrid[r][c];
        const cell = grid[r][c];
        ctx.fillStyle = tempColor(tVal);
        ctx.fillRect(c * cw, r * ch, cw + 0.6, ch + 0.6);

        // Directional shade overlay
        const sh = result.shade[r][c];
        if (sh > 0.1) {
          ctx.fillStyle = `rgba(24, 24, 22, ${sh * 0.24})`;
          ctx.fillRect(c * cw, r * ch, cw + 0.6, ch + 0.6);
        }

        // Physical surface glyph
        const cx = (c + 0.5) * cw;
        const cy = (r + 0.5) * ch;
        if (cell === 1) {
          ctx.fillStyle = "rgba(24, 24, 22, 0.52)";
          ctx.fillRect(c * cw + 1.5, r * ch + 1.5, cw - 3, ch - 3);
        } else if (cell === 3) {
          ctx.fillStyle = "rgba(251, 249, 243, 0.78)";
          ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
        } else if (cell === 2) {
          ctx.fillStyle = "#14532d";
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(cw, ch) * 0.34, 0, Math.PI * 2);
          ctx.fill();
        } else if (cell === 4) {
          ctx.strokeStyle = "rgba(20, 83, 45, 0.65)";
          ctx.strokeRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
        } else if (cell === 5) {
          ctx.fillStyle = "rgba(29, 78, 216, 0.58)";
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(cw, ch) * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Animated wind advection streamlines
    const ang = (Number(document.getElementById("s-heat-dir").value) * Math.PI) / 180;
    const spd = Number(document.getElementById("s-heat-spd").value);
    const vx = Math.cos(ang) * spd * 0.0018;
    const vy = Math.sin(ang) * spd * 0.0018;

    ctx.strokeStyle = "rgba(251, 249, 243, 0.65)";
    ctx.lineWidth = 1.4;
    streamlines.forEach((s) => {
      s.x = (s.x + vx + 1) % 1;
      s.y = (s.y + vy + 1) % 1;
      ctx.beginPath();
      ctx.moveTo(s.x * w, s.y * h);
      ctx.lineTo(s.x * w + Math.cos(ang) * 20, s.y * h + Math.sin(ang) * 20);
      ctx.stroke();
    });

    if (hoverCell) {
      ctx.strokeStyle = "#181816";
      ctx.lineWidth = 2;
      ctx.strokeRect(hoverCell.c * cw, hoverCell.r * ch, cw, ch);
    }

    if (compareMode) {
      ctx.fillStyle = "rgba(24, 24, 22, 0.86)";
      ctx.fillRect(10, 10, 198, 24);
      ctx.fillStyle = "#fbf9f3";
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText("SHOWING BASELINE CITY", 18, 26);
    }

    requestAnimationFrame(draw);
  }

  let solveTimer = null;
  function queueSolve() {
    clearTimeout(solveTimer);
    solveTimer = setTimeout(solve, 35);
  }

  async function solve() {
    const hour = Number(document.getElementById("s-heat-hr").value);
    const dir = Number(document.getElementById("s-heat-dir").value);
    const spd = Number(document.getElementById("s-heat-spd").value);

    const hh = Math.floor(hour);
    const mm = hour % 1 ? "30" : "00";
    document.getElementById("v-heat-hr").textContent = `${String(hh).padStart(2, "0")}:${mm}`;
    document.getElementById("v-heat-dir").textContent = `${dir}°`;
    document.getElementById("v-heat-spd").textContent = `${spd.toFixed(1)} m/s`;

    const resp = await fetch("/api/solve/heat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grid, hour, wind_deg: dir, wind_speed: spd }),
    });
    result = await resp.json();

    document.getElementById("heat-mean").textContent = `${result.mean_c}°C`;
    document.getElementById("heat-peak").textContent = `${result.peak_c}°C`;
    document.getElementById("heat-drop").textContent = `-${result.drop_c}°C`;
    document.getElementById("heat-kwh").textContent = `${result.kwh_saved} kWh`;
  }

  function cellAt(ev) {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left;
    const y = ev.clientY - r.top;
    const cols = grid[0].length;
    const rows = grid.length;
    const c = Math.max(0, Math.min(cols - 1, Math.floor((x / r.width) * cols)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor((y / r.height) * rows)));
    return { r: row, c };
  }

  return {
    async init() {
      canvas = document.getElementById("heat-canvas");
      ctx = canvas.getContext("2d");

      const res = await fetch("/api/heat/default");
      grid = (await res.json()).grid;
      await solve();

      canvas.addEventListener("pointerdown", (ev) => {
        painting = true;
        const pos = cellAt(ev);
        grid[pos.r][pos.c] = brush;
        queueSolve();
      });
      canvas.addEventListener("pointermove", (ev) => {
        if (!grid.length || !result) return;
        const pos = cellAt(ev);
        hoverCell = pos;
        const t = result.temp[pos.r][pos.c];
        const sh = Math.round(result.shade[pos.r][pos.c] * 100);
        document.getElementById("heat-probe").textContent =
          `Tile (${pos.c},${pos.r}) · ${CELL_LABELS[grid[pos.r][pos.c]]} · ${t}°C · ${sh}% shade`;
        if (painting && grid[pos.r][pos.c] !== brush) {
          grid[pos.r][pos.c] = brush;
          queueSolve();
        }
      });
      window.addEventListener("pointerup", () => { painting = false; });
      canvas.addEventListener("pointerleave", () => { hoverCell = null; });

      document.getElementById("heat-palette").addEventListener("click", (ev) => {
        const b = ev.target.closest(".swatch");
        if (!b) return;
        brush = Number(b.dataset.cell);
        document.querySelectorAll("#heat-palette .swatch").forEach((s) => s.classList.toggle("active", s === b));
      });

      ["s-heat-hr", "s-heat-dir", "s-heat-spd"].forEach((id) => {
        document.getElementById(id).addEventListener("input", queueSolve);
      });

      document.getElementById("heat-compare").addEventListener("click", (ev) => {
        compareMode = !compareMode;
        ev.currentTarget.classList.toggle("solid", compareMode);
      });

      document.getElementById("heat-corridor").addEventListener("click", () => {
        for (let c = 1; c < grid[0].length - 1; c++) {
          if (grid[8][c] === 0) grid[8][c] = c % 3 === 0 ? 5 : 2;
          if (grid[16][c] === 0) grid[16][c] = 4;
          if (grid[2][c] === 1) grid[2][c] = 3;
        }
        solve();
      });

      document.getElementById("heat-reset").addEventListener("click", async () => {
        const r = await fetch("/api/heat/default");
        grid = (await r.json()).grid;
        compareMode = false;
        document.getElementById("heat-compare").classList.remove("solid");
        solve();
      });
    },
    onOpen() {
      running = true;
      requestAnimationFrame(draw);
    },
    onClose() {
      running = false;
    },
  };
})();

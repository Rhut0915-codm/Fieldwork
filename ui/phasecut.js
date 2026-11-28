// 05 Quantum: Microgrid QAOA simulator rendered in warm architectural ink aesthetic.

window.Phasecut = (() => {
  const BUS_A = "#c84b26"; // Vermilion
  const BUS_B = "#1d4ed8"; // Cobalt
  const MINT = "#16794b";  // Forest
  const INK = "#181816";

  let mapCanvas, mapCtx, cirCanvas, cirCtx, raceCanvas, raceCtx, shotCanvas, shotCtx;
  let hudEl, blochGrid, specBars;

  let scenarios = [];
  let activeId = "";
  let nodes = [];
  let edges = [];
  let pLayers = 2;
  let activeView = "quantum";
  let result = null;
  let shotSeed = 42;

  let activeBits = [];
  let p1s = [];
  let nodeStatus = [];
  let previewBits = null;
  let superMode = false;

  let tool = "move";
  let hoverNode = -1, hoverEdge = -1, selectedNode = -1, dragNode = -1, linkStart = -1;
  let pointerPos = { x: 0, y: 0 };

  let activeLayer = 0, sweepProg = 1, playTimer = null;
  let yaw = 0.65, pitch = 0.34, dragBloch = false, lastMouse = { x: 0, y: 0 };
  let blochCards = [];
  const ripples = [], sparks = [], shotDrops = [];
  let radar = 0, animT = 0, running = false;
  let mw = 600, mh = 480;

  function fit(c, cx) {
    const r = c.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, r.width);
    const h = Math.max(90, r.height);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function toPx(nx, ny) {
    return { x: 52 + nx * Math.max(mw - 104, 100), y: 48 + ny * Math.max(mh - 96, 100) };
  }

  function toNorm(px, py) {
    return {
      x: Math.max(0.06, Math.min(0.94, (px - 52) / Math.max(mw - 104, 100))),
      y: Math.max(0.08, Math.min(0.90, (py - 48) / Math.max(mh - 96, 100))),
    };
  }

  function drawIcon(role, x, y, col) {
    mapCtx.save();
    mapCtx.strokeStyle = col;
    mapCtx.fillStyle = col;
    mapCtx.lineWidth = 1.8;
    if (role === "hospital") {
      mapCtx.fillRect(x - 2, y - 6.5, 4, 13);
      mapCtx.fillRect(x - 6.5, y - 2, 13, 4);
    } else if (role === "water") {
      mapCtx.beginPath();
      mapCtx.moveTo(x, y - 7);
      mapCtx.bezierCurveTo(x + 5.5, y, x + 5, y + 6.5, x, y + 6.5);
      mapCtx.bezierCurveTo(x - 5, y + 6.5, x - 5.5, y, x, y - 7);
      mapCtx.stroke();
    } else if (role === "solar") {
      mapCtx.beginPath();
      mapCtx.arc(x, y, 4, 0, Math.PI * 2);
      mapCtx.fill();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + animT * 0.25;
        mapCtx.beginPath();
        mapCtx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
        mapCtx.lineTo(x + Math.cos(a) * 8.5, y + Math.sin(a) * 8.5);
        mapCtx.stroke();
      }
    } else if (role === "gen") {
      mapCtx.beginPath();
      mapCtx.moveTo(x + 1.5, y - 7.5);
      mapCtx.lineTo(x - 4, y + 0.5);
      mapCtx.lineTo(x + 0.5, y + 0.5);
      mapCtx.lineTo(x - 1.5, y + 7.5);
      mapCtx.lineTo(x + 4, y - 0.5);
      mapCtx.lineTo(x - 0.5, y - 0.5);
      mapCtx.closePath();
      mapCtx.fill();
    } else if (role === "substation") {
      mapCtx.beginPath();
      mapCtx.moveTo(x, y - 7);
      mapCtx.lineTo(x + 7, y);
      mapCtx.lineTo(x, y + 7);
      mapCtx.lineTo(x - 7, y);
      mapCtx.closePath();
      mapCtx.stroke();
    } else {
      mapCtx.strokeRect(x - 5.5, y - 5.5, 11, 11);
    }
    mapCtx.restore();
  }

  function renderFrame(now) {
    if (!running) return;
    animT = now * 0.001;

    // 1. Microgrid map
    if (mapCanvas) {
      const sz = fit(mapCanvas, mapCtx);
      mw = sz.w; mh = sz.h;
      mapCtx.clearRect(0, 0, mw, mh);

      // Paper drafting grid dots
      mapCtx.fillStyle = "#cfc7b6";
      for (let gx = 20; gx < mw; gx += 22) {
        for (let gy = 20; gy < mh; gy += 22) {
          mapCtx.fillRect(gx, gy, 1.3, 1.3);
        }
      }

      if (radar > 0) {
        mapCtx.strokeStyle = `rgba(200, 75, 38, ${(1 - radar) * 0.5})`;
        mapCtx.lineWidth = 2;
        mapCtx.beginPath();
        mapCtx.arc(mw * 0.5, mh * 0.5, radar * Math.max(mw, mh) * 0.75, 0, Math.PI * 2);
        mapCtx.stroke();
        radar += 0.02;
        if (radar >= 1) radar = 0;
      }

      const bits = previewBits || activeBits;
      edges.forEach((e, idx) => {
        if (!nodes[e.u] || !nodes[e.v]) return;
        const a = toPx(nodes[e.u].x, nodes[e.u].y);
        const b = toPx(nodes[e.v].x, nodes[e.v].y);
        const same = (bits[e.u] ?? 0) === (bits[e.v] ?? 0);

        mapCtx.save();
        if (e.faulted) {
          mapCtx.strokeStyle = BUS_A;
          mapCtx.lineWidth = idx === hoverEdge && tool === "fault" ? 3 : 1.8;
          mapCtx.setLineDash([5, 5]);
          mapCtx.lineDashOffset = -animT * 16;
          mapCtx.beginPath();
          mapCtx.moveTo(a.x, a.y);
          mapCtx.lineTo(b.x, b.y);
          mapCtx.stroke();

          const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
          mapCtx.setLineDash([]);
          mapCtx.fillStyle = "#fbf9f3";
          mapCtx.beginPath();
          mapCtx.arc(mx, my, 8, 0, Math.PI * 2);
          mapCtx.fill();
          mapCtx.strokeStyle = BUS_A;
          mapCtx.beginPath();
          mapCtx.moveTo(mx - 3.5, my - 3.5);
          mapCtx.lineTo(mx + 3.5, my + 3.5);
          mapCtx.moveTo(mx + 3.5, my - 3.5);
          mapCtx.lineTo(mx - 3.5, my + 3.5);
          mapCtx.stroke();
        } else {
          const col = superMode
            ? "rgba(24,24,22,0.35)"
            : same ? ((bits[e.u] ?? 0) === 0 ? BUS_A : BUS_B) : "#a89f8e";
          mapCtx.strokeStyle = idx === hoverEdge && tool === "fault" ? BUS_A : col;
          mapCtx.lineWidth = same && !superMode ? 2.2 : 1.3;
          if (!same && !superMode) mapCtx.setLineDash([4, 4]);
          mapCtx.beginPath();
          mapCtx.moveTo(a.x, a.y);
          mapCtx.lineTo(b.x, b.y);
          mapCtx.stroke();

          if (same || superMode) {
            mapCtx.setLineDash([]);
            const dir = nodes[e.u].mw >= nodes[e.v].mw ? 1 : -1;
            for (let k = 0; k < 2; k++) {
              let t = (animT * 0.4 * dir + k * 0.5 + idx * 0.17) % 1;
              if (t < 0) t += 1;
              mapCtx.fillStyle = col;
              mapCtx.beginPath();
              mapCtx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 2.5, 0, Math.PI * 2);
              mapCtx.fill();
            }
          }
        }
        mapCtx.restore();
      });

      if (tool === "link" && linkStart >= 0 && nodes[linkStart]) {
        const s = toPx(nodes[linkStart].x, nodes[linkStart].y);
        mapCtx.save();
        mapCtx.strokeStyle = BUS_B;
        mapCtx.setLineDash([4, 4]);
        mapCtx.beginPath();
        mapCtx.moveTo(s.x, s.y);
        mapCtx.lineTo(pointerPos.x, pointerPos.y);
        mapCtx.stroke();
        mapCtx.restore();
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 1.6;
        rp.a *= 0.93;
        mapCtx.save();
        mapCtx.strokeStyle = rp.c;
        mapCtx.globalAlpha = rp.a;
        mapCtx.lineWidth = 2;
        mapCtx.beginPath();
        mapCtx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        mapCtx.stroke();
        mapCtx.restore();
        if (rp.a < 0.04) ripples.splice(i, 1);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx; sp.y += sp.vy; sp.life -= 0.035;
        mapCtx.save();
        mapCtx.fillStyle = sp.c;
        mapCtx.globalAlpha = Math.max(0, sp.life);
        mapCtx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
        mapCtx.restore();
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      nodes.forEach((nd, i) => {
        const pt = toPx(nd.x, nd.y);
        const b = bits[i] ?? 0;
        const p1 = p1s[i] ?? 0.5;
        const st = nodeStatus[i];
        const col = superMode ? (p1 < 0.5 ? BUS_A : BUS_B) : (b === 0 ? BUS_A : BUS_B);
        const isCrit = nd.role === "hospital" || nd.role === "water";
        const unpowered = !superMode && !previewBits && st && !st.powered && nd.mw < 0;

        if (isCrit && unpowered) {
          const pulse = (Math.sin(animT * 6) + 1) * 0.5;
          mapCtx.strokeStyle = `rgba(200, 75, 38, ${0.4 + pulse * 0.5})`;
          mapCtx.lineWidth = 2;
          mapCtx.beginPath();
          mapCtx.arc(pt.x, pt.y, 22 + pulse * 7, 0, Math.PI * 2);
          mapCtx.stroke();
        } else if (i === selectedNode || i === hoverNode || i === linkStart) {
          mapCtx.strokeStyle = INK;
          mapCtx.lineWidth = 1.4;
          mapCtx.beginPath();
          mapCtx.arc(pt.x, pt.y, 23, 0, Math.PI * 2);
          mapCtx.stroke();
        }

        mapCtx.fillStyle = "#fbf9f3";
        mapCtx.strokeStyle = col;
        mapCtx.lineWidth = 2.2;
        mapCtx.beginPath();
        mapCtx.arc(pt.x, pt.y, 17, 0, Math.PI * 2);
        mapCtx.fill();
        mapCtx.stroke();

        drawIcon(nd.role, pt.x, pt.y, col);

        mapCtx.fillStyle = "#fbf9f3";
        mapCtx.strokeStyle = "#cbc3b2";
        mapCtx.lineWidth = 1;
        mapCtx.fillRect(pt.x + 11, pt.y - 21, 17, 12);
        mapCtx.strokeRect(pt.x + 11, pt.y - 21, 17, 12);
        mapCtx.fillStyle = INK;
        mapCtx.font = '600 8.5px "IBM Plex Mono", monospace';
        mapCtx.textAlign = "center";
        mapCtx.textBaseline = "middle";
        mapCtx.fillText(`q${i}`, pt.x + 19.5, pt.y - 14.5);

        mapCtx.textBaseline = "alphabetic";
        mapCtx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        mapCtx.fillText(nd.label, pt.x, pt.y + 29);

        mapCtx.fillStyle = nd.mw >= 0 ? MINT : "#6c685e";
        mapCtx.font = '500 9.5px "IBM Plex Mono", monospace';
        mapCtx.fillText(`${nd.mw >= 0 ? "+" : ""}${nd.mw.toFixed(1)} MW`, pt.x, pt.y + 41);
      });
    }

    // 2. 3D Bloch spheres
    if (result && blochCards.length) {
      if (!dragBloch) yaw += 0.005;
      const layer = result.layers[Math.min(activeLayer, result.layers.length - 1)];
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const proj = (vx, vy, vz, R) => {
        const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        const x1 = vx * cy - vy * sy, y1 = vx * sy + vy * cy;
        const z2 = y1 * sp + vz * cp;
        return { x: x1 * R, y: -z2 * R };
      };

      blochCards.forEach((bc, q) => {
        const cw = 64, ch = 64;
        if (bc.canvas.width !== cw * dpr) { bc.canvas.width = cw * dpr; bc.canvas.height = ch * dpr; }
        const cx = bc.ctx;
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cx.clearRect(0, 0, cw, ch);

        const ox = 32, oy = 32, R = 22;
        cx.strokeStyle = "#cbc3b2";
        cx.lineWidth = 1;
        cx.beginPath();
        cx.arc(ox, oy, R, 0, Math.PI * 2);
        cx.stroke();

        cx.beginPath();
        for (let a = 0; a <= 24; a++) {
          const th = (a / 24) * Math.PI * 2;
          const pt = proj(Math.cos(th), Math.sin(th), 0, R);
          if (a === 0) cx.moveTo(ox + pt.x, oy + pt.y);
          else cx.lineTo(ox + pt.x, oy + pt.y);
        }
        cx.strokeStyle = "#ded7c8";
        cx.stroke();

        // Entanglement trail
        cx.beginPath();
        for (let s = 0; s <= activeLayer && s < result.layers.length; s++) {
          const bv = result.layers[s].bloch[q];
          const pt = proj(bv.x, bv.y, bv.z, R);
          if (s === 0) cx.moveTo(ox + pt.x, oy + pt.y);
          else cx.lineTo(ox + pt.x, oy + pt.y);
        }
        cx.strokeStyle = MINT;
        cx.lineWidth = 1.3;
        cx.stroke();

        const v = layer.bloch[q];
        const tip = proj(v.x, v.y, v.z, R);
        const col = v.p1 < 0.5 ? BUS_A : BUS_B;
        cx.strokeStyle = col;
        cx.lineWidth = 2;
        cx.beginPath();
        cx.moveTo(ox, oy);
        cx.lineTo(ox + tip.x, oy + tip.y);
        cx.stroke();
        cx.fillStyle = col;
        cx.beginPath();
        cx.arc(ox + tip.x, oy + tip.y, 2.8, 0, Math.PI * 2);
        cx.fill();

        bc.pEl.textContent = `${Math.round(v.p1 * 100)}%`;
        bc.pEl.style.color = col;
      });
    }

    // 3. Shot drops
    if (shotCanvas && shotDrops.length) {
      const { w, h } = fit(shotCanvas, shotCtx);
      const cx = shotCtx;
      cx.clearRect(0, 0, w, h);
      for (let i = shotDrops.length - 1; i >= 0; i--) {
        const d = shotDrops[i];
        d.x += (d.tx - d.x) * 0.14;
        d.y += (d.ty - d.y) * 0.16;
        if (Math.abs(d.y - d.ty) < 2) d.life -= 0.1;
        cx.save();
        cx.fillStyle = d.c;
        cx.globalAlpha = Math.max(0, d.life);
        cx.beginPath();
        cx.arc(d.x, d.y, 2.4, 0, Math.PI * 2);
        cx.fill();
        cx.restore();
        if (d.life <= 0) shotDrops.splice(i, 1);
      }
      if (!shotDrops.length) cx.clearRect(0, 0, w, h);
    }

    requestAnimationFrame(renderFrame);
  }

  function drawCircuit() {
    if (!cirCanvas || !result) return;
    const { w, h } = fit(cirCanvas, cirCtx);
    cirCtx.clearRect(0, 0, w, h);

    const n = result.n_qubits;
    const p = result.p_layers;
    const cols = 1 + p * 2 + 1;
    const left = 26, right = 14, top = 11;
    const uw = w - left - right;
    const stepX = uw / cols;
    const stepY = (h - top * 2) / Math.max(n - 1, 1);

    const px = left + sweepProg * uw;
    cirCtx.fillStyle = "rgba(29, 78, 216, 0.12)";
    cirCtx.fillRect(px - 16, 2, 32, h - 4);

    for (let q = 0; q < n; q++) {
      const y = top + q * stepY;
      cirCtx.fillStyle = "#787368";
      cirCtx.font = '500 8.5px "IBM Plex Mono", monospace';
      cirCtx.textAlign = "right";
      cirCtx.textBaseline = "middle";
      cirCtx.fillText(`q${q}`, left - 5, y);

      cirCtx.strokeStyle = "#cfc7b6";
      cirCtx.lineWidth = 1;
      cirCtx.beginPath();
      cirCtx.moveTo(left, y);
      cirCtx.lineTo(w - right, y);
      cirCtx.stroke();
    }

    for (let c = 0; c < cols; c++) {
      const x = left + (c + 0.5) * stepX;
      const lit = c <= activeLayer;
      if (c === 0 || c === cols - 1 || c % 2 === 0) {
        const lbl = c === 0 ? "H" : c === cols - 1 ? "M" : "Rx";
        const col = c === cols - 1 ? MINT : BUS_B;
        for (let q = 0; q < n; q++) {
          const y = top + q * stepY;
          cirCtx.fillStyle = lit ? "#fbf9f3" : "#ebe5d8";
          cirCtx.strokeStyle = lit ? col : "#b5ac99";
          cirCtx.fillRect(x - 7, y - 5, 14, 10);
          cirCtx.strokeRect(x - 7, y - 5, 14, 10);
          cirCtx.fillStyle = lit ? INK : "#787368";
          cirCtx.font = '600 7.5px "IBM Plex Mono", monospace';
          cirCtx.textAlign = "center";
          cirCtx.fillText(lbl, x, y + 0.5);
        }
      } else {
        cirCtx.fillStyle = lit ? "rgba(200, 75, 38, 0.14)" : "#ebe5d8";
        cirCtx.strokeStyle = lit ? BUS_A : "#b5ac99";
        cirCtx.fillRect(x - 8, top - 5, 16, h - top * 2 + 10);
        cirCtx.strokeRect(x - 8, top - 5, 16, h - top * 2 + 10);
      }
    }
  }

  function drawRace() {
    if (!raceCanvas || !result) return;
    const { w, h } = fit(raceCanvas, raceCtx);
    raceCtx.clearRect(0, 0, w, h);

    const q = result.qaoa_trace || [];
    const g = result.classical.greedy.trace || [];
    const sa = result.classical.annealing.trace || [];
    const all = [...q, ...g, ...sa, result.ground_energy];
    const lo = Math.min(...all) - 0.3, hi = Math.max(...all) + 0.3;
    const span = Math.max(hi - lo, 0.5);
    const padL = 28, padR = 12, padT = 10, padB = 12;
    const gw = w - padL - padR, gh = h - padT - padB;
    const toY = (v) => padT + ((hi - v) / span) * gh;

    raceCtx.strokeStyle = MINT;
    raceCtx.setLineDash([4, 3]);
    raceCtx.beginPath();
    raceCtx.moveTo(padL, toY(result.ground_energy));
    raceCtx.lineTo(w - padR, toY(result.ground_energy));
    raceCtx.stroke();
    raceCtx.setLineDash([]);

    const curve = (arr, col, lbl, ly) => {
      raceCtx.strokeStyle = col;
      raceCtx.lineWidth = 1.8;
      raceCtx.beginPath();
      arr.forEach((val, i) => {
        const x = padL + (i / Math.max(arr.length - 1, 1)) * gw;
        const y = toY(val);
        if (i === 0) raceCtx.moveTo(x, y);
        else raceCtx.lineTo(x, y);
      });
      raceCtx.stroke();
      raceCtx.fillStyle = col;
      raceCtx.font = '600 9px "IBM Plex Mono", monospace';
      raceCtx.textAlign = "right";
      raceCtx.fillText(lbl, w - padR, ly);
    };
    curve(g, BUS_A, "greedy", 13);
    curve(sa, "#b76e00", "annealing", 24);
    curve(q, BUS_B, "qaoa <Hc>", 35);
  }

  function renderBench() {
    if (!result) return;
    // Bloch cards
    if (blochCards.length !== result.n_qubits) {
      blochGrid.innerHTML = "";
      blochCards = [];
      for (let q = 0; q < result.n_qubits; q++) {
        const card = document.createElement("div");
        card.className = "q-bloch-card";
        const c = document.createElement("canvas");
        const meta = document.createElement("div");
        meta.className = "q-bloch-meta";
        meta.innerHTML = `<span>q${q}</span><span class="pv">50%</span>`;
        card.appendChild(c);
        card.appendChild(meta);
        card.addEventListener("pointerdown", (ev) => {
          dragBloch = true;
          lastMouse = { x: ev.clientX, y: ev.clientY };
        });
        card.addEventListener("click", () => {
          selectedNode = selectedNode === q ? -1 : q;
          blochCards.forEach((b, idx) => b.card.classList.toggle("selected", idx === selectedNode));
        });
        blochGrid.appendChild(card);
        blochCards.push({ card, canvas: c, ctx: c.getContext("2d"), pEl: meta.querySelector(".pv") });
      }
    }

    // Spectrum bars
    specBars.innerHTML = "";
    const maxP = Math.max(...result.spectrum.map((s) => s.prob), 0.08);
    result.spectrum.slice(0, 6).forEach((row) => {
      const el = document.createElement("div");
      el.className = "q-spec-row" + (row.is_optimal ? " opt" : "");
      const bw = Math.max(4, Math.round((row.prob / maxP) * 100));
      const deg = Math.round((row.phase * 180) / Math.PI);
      el.innerHTML = `
        <div class="q-ket"><span>|${row.ket}⟩</span>${row.is_optimal ? '<span class="q-opt">OPT</span>' : ""}</div>
        <div class="q-track"><div class="q-fill" style="width:${bw}%"></div></div>
        <div class="q-dial"><div class="q-hand" style="transform:rotate(${deg}deg)"></div></div>
        <div class="q-prob">${(row.prob * 100).toFixed(1)}% · ${row.shots}</div>
      `;
      el.addEventListener("mouseenter", () => { previewBits = row.bits; });
      el.addEventListener("mouseleave", () => { previewBits = null; });
      specBars.appendChild(el);
    });

    drawCircuit();
    drawRace();
  }

  function applyLayer(idx, ripple = false) {
    if (!result) return;
    activeLayer = idx;
    const total = result.layers.length;
    sweepProg = total > 1 ? idx / (total - 1) : 1;
    const layer = result.layers[idx];

    document.getElementById("q-scrub").max = String(total - 1);
    document.getElementById("q-scrub").value = String(idx);
    document.getElementById("q-layer-lbl").textContent = layer.label;
    const meanP = layer.bloch.reduce((a, b) => a + b.purity, 0) / layer.bloch.length;
    document.getElementById("q-purity").textContent = `purity ${meanP.toFixed(2)}`;

    if (idx < total - 1) {
      superMode = true;
      p1s = layer.bloch.map((b) => b.p1);
      document.getElementById("q-mode-tag").textContent = `SUPERPOSITION · ${layer.label}`;
    } else {
      superMode = false;
      const g = activeView === "greedy" ? result.classical.greedy.grid : activeView === "optimal" ? result.optimal_grid : result.shot_grid;
      activeBits = g.bits.slice();
      nodeStatus = g.node_status;
      p1s = layer.bloch.map((b) => b.p1);
      document.getElementById("q-mode-tag").textContent = activeView === "greedy" ? "CLASSICAL GREEDY" : activeView === "optimal" ? "EXACT GROUND" : "MEASURED COLLAPSE";
      if (ripple) {
        nodes.forEach((nd, i) => {
          const pt = toPx(nd.x, nd.y);
          ripples.push({ x: pt.x, y: pt.y, r: 10, a: 0.8, c: activeBits[i] === 0 ? BUS_A : BUS_B });
        });
      }
    }
    drawCircuit();
  }

  function playSeq() {
    if (!result) return;
    clearInterval(playTimer);
    let step = 0;
    applyLayer(0, false);
    if (window.Sfx) window.Sfx.pulse(0);
    playTimer = setInterval(() => {
      step++;
      if (step >= result.layers.length) {
        clearInterval(playTimer);
        return;
      }
      const fin = step === result.layers.length - 1;
      applyLayer(step, fin);
      if (fin) {
        fireShotsAnim();
        if (window.Sfx) window.Sfx.chord();
      } else if (window.Sfx) {
        window.Sfx.pulse(step);
      }
    }, 300);
  }

  function fireShotsAnim() {
    if (!shotCanvas || !result) return;
    const r = shotCanvas.getBoundingClientRect();
    const rows = specBars.querySelectorAll(".q-spec-row");
    for (let i = 0; i < 48; i++) {
      const idx = Math.min(rows.length - 1, Math.floor(Math.random() * rows.length));
      const row = rows[idx];
      shotDrops.push({
        x: Math.random() * r.width,
        y: -8 - Math.random() * 40,
        tx: 95 + Math.random() * Math.max(60, r.width - 170),
        ty: row ? row.offsetTop + 10 : r.height * 0.5,
        life: 1,
        c: result.spectrum[idx]?.is_optimal ? MINT : BUS_B,
      });
    }
  }

  function updateStats() {
    if (!result) return;
    const g = activeView === "greedy" ? result.classical.greedy.grid : activeView === "optimal" ? result.optimal_grid : result.shot_grid;
    document.getElementById("q-crit").textContent = `${g.critical_saved_pct}%`;
    document.getElementById("q-stab").textContent = `${g.stability_score}`;
    document.getElementById("q-ratio").textContent = `${result.approx_ratio.toFixed(3)}`;
    document.getElementById("q-buses").textContent = `${g.bus_a_mw >= 0 ? "+" : ""}${g.bus_a_mw} / ${g.bus_b_mw >= 0 ? "+" : ""}${g.bus_b_mw}`;
    document.getElementById("q-params").textContent = `γ=[${result.gammas.map((v) => v.toFixed(2)).join(",")}] β=[${result.betas.map((v) => v.toFixed(2)).join(",")}]`;
    const diff = (result.classical.greedy.energy - result.best_shot_energy).toFixed(2);
    document.getElementById("q-race-lbl").textContent = Number(diff) > 0.01 ? `QAOA ΔE=-${diff}` : `ground ${result.best_shot_energy.toFixed(2)}`;
  }

  async function solve(animate = true) {
    const resp = await fetch("/api/solve/quantum", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nodes, edges, p: pLayers, shots: 256, seed: shotSeed++ }),
    });
    result = await resp.json();
    updateStats();
    renderBench();
    if (animate) playSeq();
    else applyLayer(result.layers.length - 1, true);
  }

  function loadScen(id) {
    const sc = scenarios.find((s) => s.id === id) || scenarios[0];
    if (!sc) return;
    activeId = sc.id;
    nodes = JSON.parse(JSON.stringify(sc.nodes));
    edges = JSON.parse(JSON.stringify(sc.edges));
    document.getElementById("q-summary").textContent = sc.summary;
    document.querySelectorAll("#q-scen-strip button").forEach((b) => b.classList.toggle("solid", b.dataset.qid === sc.id));
    solve(true);
  }

  function bindMapEvents() {
    const posOf = (ev) => {
      const r = mapCanvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    };
    const hitN = (px, py) => nodes.findLastIndex((nd) => {
      const p = toPx(nd.x, nd.y);
      return Math.hypot(px - p.x, py - p.y) <= 22;
    });
    const hitE = (px, py) => {
      let best = -1, bd = 14;
      edges.forEach((e, i) => {
        const a = toPx(nodes[e.u].x, nodes[e.u].y), b = toPx(nodes[e.v].x, nodes[e.v].y);
        const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0;
        const d = Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    };

    mapCanvas.addEventListener("pointerdown", (ev) => {
      const p = posOf(ev); pointerPos = p;
      const nh = hitN(p.x, p.y);
      if (tool === "move") {
        if (nh >= 0) {
          dragNode = nh;
          selectedNode = nh;
          blochCards.forEach((b, idx) => b.card.classList.toggle("selected", idx === selectedNode));
        }
      } else if (tool === "fault") {
        const eh = hitE(p.x, p.y);
        if (eh >= 0) {
          edges[eh].faulted = !edges[eh].faulted;
          const a = toPx(nodes[edges[eh].u].x, nodes[edges[eh].u].y), b = toPx(nodes[edges[eh].v].x, nodes[edges[eh].v].y);
          for (let k = 0; k < 14; k++) {
            const ang = Math.random() * Math.PI * 2;
            sparks.push({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, vx: Math.cos(ang) * 2.2, vy: Math.sin(ang) * 2.2, life: 1, c: BUS_A });
          }
          if (window.Sfx) window.Sfx.fault();
          solve(false);
        }
      } else if (tool === "link") {
        if (nh >= 0) linkStart = nh;
      } else if (tool.startsWith("add_") && nodes.length < 10) {
        const nrm = toNorm(p.x, p.y), idx = nodes.length;
        const spec = tool === "add_hospital" ? ["hospital", -4.8, 3, `Clinic ${idx}`]
          : tool === "add_gen" ? ["solar", 9.0, 2, `Solar ${idx}`]
          : ["load", -4.2, 1, `Block ${idx}`];
        nodes.push({ id: idx, role: spec[0], mw: spec[1], priority: spec[2], label: spec[3], x: nrm.x, y: nrm.y });
        let near = 0, md = 1e9;
        for (let k = 0; k < idx; k++) {
          const d = Math.hypot(nodes[k].x - nrm.x, nodes[k].y - nrm.y);
          if (d < md) { md = d; near = k; }
        }
        edges.push({ u: idx, v: near, kind: spec[0] === "load" ? "split" : "couple", weight: 1.0, faulted: false });
        solve(false);
      }
    });

    mapCanvas.addEventListener("pointermove", (ev) => {
      const p = posOf(ev); pointerPos = p;
      if (dragNode >= 0) {
        const nrm = toNorm(p.x, p.y);
        nodes[dragNode].x = nrm.x; nodes[dragNode].y = nrm.y;
      }
      hoverNode = hitN(p.x, p.y);
      hoverEdge = hoverNode < 0 ? hitE(p.x, p.y) : -1;
      if (hoverNode >= 0 && nodes[hoverNode]) {
        const nd = nodes[hoverNode], pt = toPx(nd.x, nd.y);
        hudEl.innerHTML = `<div class="mono"><b>q${hoverNode} ${nd.label}</b><br>${nd.mw} MW · P(|1⟩)=${Math.round((p1s[hoverNode] || 0.5) * 100)}%</div>`;
        hudEl.style.left = `${Math.min(mw - 170, pt.x + 22)}px`;
        hudEl.style.top = `${Math.max(10, pt.y - 24)}px`;
        hudEl.classList.remove("hidden");
      } else {
        hudEl.classList.add("hidden");
      }
    });

    window.addEventListener("pointerup", (ev) => {
      dragNode = -1;
      if (tool === "link" && linkStart >= 0) {
        const p = posOf(ev), nh = hitN(p.x, p.y);
        if (nh >= 0 && nh !== linkStart && !edges.some((e) => (e.u === linkStart && e.v === nh) || (e.u === nh && e.v === linkStart))) {
          edges.push({ u: linkStart, v: nh, kind: "couple", weight: 1.0, faulted: false });
          solve(false);
        }
        linkStart = -1;
      }
      dragBloch = false;
    });

    window.addEventListener("pointermove", (ev) => {
      if (!dragBloch) return;
      yaw += (ev.clientX - lastMouse.x) * 0.015;
      pitch = Math.max(-1.1, Math.min(1.1, pitch + (ev.clientY - lastMouse.y) * 0.015));
      lastMouse = { x: ev.clientX, y: ev.clientY };
    });
  }

  return {
    async init() {
      mapCanvas = document.getElementById("q-map-canvas");
      mapCtx = mapCanvas.getContext("2d");
      cirCanvas = document.getElementById("q-circuit-canvas");
      cirCtx = cirCanvas.getContext("2d");
      raceCanvas = document.getElementById("q-race-canvas");
      raceCtx = raceCanvas.getContext("2d");
      shotCanvas = document.getElementById("q-shot-canvas");
      shotCtx = shotCanvas.getContext("2d");
      hudEl = document.getElementById("q-hud");
      blochGrid = document.getElementById("q-bloch-grid");
      specBars = document.getElementById("q-spec-bars");

      bindMapEvents();
      new ResizeObserver(() => requestAnimationFrame(() => {
        if (running) { drawCircuit(); drawRace(); }
      })).observe(cirCanvas.parentElement);

      const res = await fetch("/api/quantum/scenarios");
      scenarios = (await res.json()).scenarios || [];
      const strip = document.getElementById("q-scen-strip");
      strip.innerHTML = "";
      scenarios.forEach((sc) => {
        const b = document.createElement("button");
        b.className = "ink-btn small";
        b.dataset.qid = sc.id;
        b.textContent = sc.name;
        b.addEventListener("click", () => loadScen(sc.id));
        strip.appendChild(b);
      });

      document.getElementById("q-pdec").addEventListener("click", () => {
        if (pLayers > 1) { pLayers--; document.getElementById("q-pval").textContent = pLayers; solve(true); }
      });
      document.getElementById("q-pinc").addEventListener("click", () => {
        if (pLayers < 4) { pLayers++; document.getElementById("q-pval").textContent = pLayers; solve(true); }
      });
      document.getElementById("q-fault").addEventListener("click", () => {
        const ok = edges.map((e, i) => (!e.faulted ? i : -1)).filter((i) => i >= 0);
        if (ok.length) edges[ok[Math.floor(Math.random() * ok.length)]].faulted = true;
        else edges.forEach((e) => { e.faulted = false; });
        radar = 0.02;
        if (window.Sfx) window.Sfx.fault();
        solve(true);
      });
      document.getElementById("q-run").addEventListener("click", () => solve(true));
      document.getElementById("q-replay").addEventListener("click", playSeq);
      document.getElementById("q-scrub").addEventListener("input", (ev) => {
        clearInterval(playTimer);
        applyLayer(Number(ev.target.value), false);
      });
      document.getElementById("q-shots").addEventListener("click", async () => {
        await solve(false);
        fireShotsAnim();
      });
      document.getElementById("q-view-switch").addEventListener("click", (ev) => {
        const b = ev.target.closest(".seg-btn");
        if (!b || !result) return;
        activeView = b.dataset.qview;
        document.querySelectorAll("#q-view-switch .seg-btn").forEach((s) => s.classList.toggle("active", s === b));
        updateStats();
        applyLayer(result.layers.length - 1, true);
      });
      document.getElementById("q-tools").addEventListener("click", (ev) => {
        const b = ev.target.closest(".swatch");
        if (!b) return;
        if (b.id === "q-reset") { loadScen(activeId); return; }
        tool = b.dataset.qtool;
        linkStart = -1;
        document.querySelectorAll("#q-tools .swatch[data-qtool]").forEach((s) => s.classList.toggle("active", s === b));
      });

      if (scenarios.length) loadScen(scenarios[0].id);
    },
    onOpen() {
      running = true;
      requestAnimationFrame(renderFrame);
      requestAnimationFrame(() => { drawCircuit(); drawRace(); });
    },
    onClose() {
      running = false;
    },
  };
})();

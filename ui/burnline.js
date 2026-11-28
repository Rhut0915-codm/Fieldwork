// 01 Finance: Monte Carlo cash-flow fan chart + interactive life events.

window.Burnline = (() => {
  let canvas, ctx;
  let data = null;
  let events = [{ month: 4, amount: -1400, label: "Tax prep" }];
  let seed = 19;
  let reveal = 0;
  let animId = null;

  const sliders = {
    cash: () => document.getElementById("s-fin-cash"),
    inc: () => document.getElementById("s-fin-inc"),
    bills: () => document.getElementById("s-fin-bills"),
    vol: () => document.getElementById("s-fin-vol"),
    prob: () => document.getElementById("s-fin-prob"),
  };

  function fit() {
    if (!canvas) return { w: 600, h: 400 };
    const r = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, r.width);
    const h = Math.max(260, r.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function renderEvents() {
    const strip = document.getElementById("fin-events");
    if (!strip) return;
    strip.innerHTML = events.length
      ? ""
      : '<span class="mono muted" style="font-size:11px;">No scheduled shocks — add an event from the right panel or trigger a surprise bill.</span>';
    events.forEach((ev, idx) => {
      const chip = document.createElement("button");
      chip.className = "ev-chip";
      const sign = ev.amount >= 0 ? "+" : "-";
      chip.textContent = `M${ev.month}: ${ev.label} (${sign}$${Math.abs(ev.amount)}) ×`;
      chip.addEventListener("click", () => {
        events.splice(idx, 1);
        renderEvents();
        run();
      });
      strip.appendChild(chip);
    });
  }

  function draw() {
    if (!data || !canvas) return;
    const { w, h } = fit();
    ctx.clearRect(0, 0, w, h);

    const padL = 56, padR = 22, padT = 20, padB = 34;
    const gw = w - padL - padR;
    const gh = h - padT - padB;
    const months = data.months;
    const n = months.length;

    const allVals = [...data.p10, ...data.p90, 0];
    data.sample_paths.forEach((p) => allVals.push(...p));
    const lo = Math.min(...allVals) - 400;
    const hi = Math.max(...allVals) + 600;
    const span = Math.max(hi - lo, 1000);

    const toX = (m) => padL + (m / (n - 1)) * gw;
    const toY = (v) => padT + ((hi - v) / span) * gh;

    // Gridlines
    ctx.strokeStyle = "#e6dfd1";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#787368";
    ctx.font = '500 10.5px "IBM Plex Mono", monospace';
    for (let k = 0; k <= 4; k++) {
      const v = lo + (span * k) / 4;
      const y = toY(v);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("$" + Math.round(v / 100) * 100, padL - 8, y);
    }

    // Zero overdraft threshold line
    const y0 = toY(0);
    if (y0 >= padT && y0 <= h - padB) {
      ctx.save();
      ctx.strokeStyle = "#c84b26";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(w - padR, y0);
      ctx.stroke();
      ctx.fillStyle = "#c84b26";
      ctx.textAlign = "left";
      ctx.fillText("$0 OVERDRAFT LINE", padL + 6, y0 - 8);
      ctx.restore();
    }

    const maxIdx = Math.max(1, Math.floor((n - 1) * reveal));

    // P10-P90 envelope
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= maxIdx; i++) {
      if (i === 0) ctx.moveTo(toX(i), toY(data.p90[i]));
      else ctx.lineTo(toX(i), toY(data.p90[i]));
    }
    for (let i = maxIdx; i >= 0; i--) {
      ctx.lineTo(toX(i), toY(data.p10[i]));
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(200, 75, 38, 0.11)";
    ctx.fill();
    ctx.restore();

    // Individual stochastic trajectories
    data.sample_paths.forEach((path) => {
      const busted = path.some((v) => v < 0);
      ctx.strokeStyle = busted ? "rgba(200, 75, 38, 0.28)" : "rgba(24, 24, 22, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= maxIdx; i++) {
        const x = toX(i), y = toY(path[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // P10 & P90 dashed bounds + P50 median bold ink
    const drawCurve = (arr, color, lw, dash = []) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i <= maxIdx; i++) {
        const x = toX(i), y = toY(arr[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };
    drawCurve(data.p90, "#16794b", 1.5, [4, 3]);
    drawCurve(data.p10, "#c84b26", 1.5, [4, 3]);
    drawCurve(data.p50, "#181816", 2.6, []);

    // Scheduled event markers
    events.forEach((ev) => {
      const x = toX(ev.month);
      ctx.save();
      ctx.strokeStyle = ev.amount < 0 ? "#c84b26" : "#16794b";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, h - padB);
      ctx.stroke();
      ctx.fillStyle = ev.amount < 0 ? "#c84b26" : "#16794b";
      ctx.beginPath();
      ctx.arc(x, padT + 6, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Month labels
    ctx.fillStyle = "#787368";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    months.forEach((m) => {
      ctx.fillText(`M${m}`, toX(m), h - padB + 8);
    });
  }

  function animateReveal() {
    if (animId) cancelAnimationFrame(animId);
    reveal = 0.08;
    const step = () => {
      reveal = Math.min(1, reveal + 0.055);
      draw();
      if (reveal < 1) animId = requestAnimationFrame(step);
    };
    animId = requestAnimationFrame(step);
  }

  async function run() {
    const payload = {
      starting_cash: Number(sliders.cash().value),
      monthly_income: Number(sliders.inc().value),
      fixed_bills: Number(sliders.bills().value),
      volatility: Number(sliders.vol().value) / 100,
      shock_prob: Number(sliders.prob().value) / 100,
      events,
      seed,
    };

    document.getElementById("v-fin-cash").textContent = `$${payload.starting_cash.toLocaleString()}`;
    document.getElementById("v-fin-inc").textContent = `$${payload.monthly_income.toLocaleString()}`;
    document.getElementById("v-fin-bills").textContent = `$${payload.fixed_bills.toLocaleString()}`;
    document.getElementById("v-fin-vol").textContent = `${sliders.vol().value}%`;
    document.getElementById("v-fin-prob").textContent = `${sliders.prob().value}%`;

    const resp = await fetch("/api/solve/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    data = await resp.json();

    document.getElementById("fin-surv").textContent = `${data.survival_pct}%`;
    document.getElementById("fin-med").textContent = `$${Number(data.median_end).toLocaleString()}`;
    document.getElementById("fin-p10").textContent = `$${Number(data.p10_end).toLocaleString()}`;
    document.getElementById("fin-buf").textContent = `$${Number(data.recommended_buffer).toLocaleString()}`;
    animateReveal();
  }

  return {
    init() {
      canvas = document.getElementById("fin-canvas");
      ctx = canvas.getContext("2d");
      new ResizeObserver(() => requestAnimationFrame(draw)).observe(canvas.parentElement);

      Object.values(sliders).forEach((fn) => fn().addEventListener("input", run));
      document.getElementById("fin-reseed").addEventListener("click", () => { seed++; run(); });
      document.getElementById("fin-shock").addEventListener("click", () => {
        const m = 2 + Math.floor(Math.random() * 9);
        events.push({ month: m, amount: -1650, label: "Surprise ER / Repair" });
        renderEvents();
        if (window.Sfx) window.Sfx.fault();
        run();
      });
      document.getElementById("fin-clear-ev").addEventListener("click", () => {
        events = [];
        renderEvents();
        run();
      });
      document.querySelectorAll("[data-ev]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const kind = btn.dataset.ev;
          if (kind === "tax") events.push({ month: 4, amount: -1800, label: "Quarterly tax" });
          if (kind === "bonus") events.push({ month: 6, amount: 2200, label: "Retainer" });
          if (kind === "car") events.push({ month: 8, amount: -1300, label: "Auto repair" });
          renderEvents();
          run();
        });
      });
      renderEvents();
      run();
    },
    onOpen() {
      requestAnimationFrame(draw);
    },
  };
})();

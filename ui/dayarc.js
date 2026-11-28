// 04 Lifestyle: 24-hour circadian orbital dial + Borbely Process S/C + caffeine clearance.

window.Dayarc = (() => {
  let dialCanvas, dialCtx, waveCanvas, waveCtx;
  let data = null;
  let doses = [
    { hour: 8.0, mg: 95, label: "Morning coffee" },
    { hour: 14.5, mg: 75, label: "Afternoon espresso" },
  ];
  let hoverHour = null;
  let reveal = 1;

  function fmtHr(hr) {
    const h = ((Math.floor(hr) % 24) + 24) % 24;
    const m = Math.round((hr - Math.floor(hr)) * 60) % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function fit(c, cx) {
    const r = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, r.width);
    const h = Math.max(200, r.height);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function hrAngle(hr) {
    return ((hr % 24) / 24) * Math.PI * 2 - Math.PI / 2;
  }

  function drawDial(now) {
    if (!dialCanvas || !data) return;
    const { w, h } = fit(dialCanvas, dialCtx);
    dialCtx.clearRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.52;
    const R = Math.min(w, h) * 0.36;
    const wake = Number(document.getElementById("s-cir-wake").value);
    const bed = Number(document.getElementById("s-cir-bed").value) % 24;

    // Sleep window arc
    dialCtx.strokeStyle = "rgba(29, 78, 216, 0.25)";
    dialCtx.lineWidth = 18;
    dialCtx.beginPath();
    dialCtx.arc(cx, cy, R, hrAngle(bed), hrAngle(wake), false);
    dialCtx.stroke();

    // Daylight active arc
    dialCtx.strokeStyle = "rgba(183, 110, 0, 0.20)";
    dialCtx.beginPath();
    dialCtx.arc(cx, cy, R, hrAngle(wake), hrAngle(bed), false);
    dialCtx.stroke();

    // Outer clock ring + ticks
    dialCtx.strokeStyle = "#b5ac99";
    dialCtx.lineWidth = 1.2;
    dialCtx.beginPath();
    dialCtx.arc(cx, cy, R + 9, 0, Math.PI * 2);
    dialCtx.stroke();

    dialCtx.fillStyle = "#787368";
    dialCtx.font = '500 10px "IBM Plex Mono", monospace';
    dialCtx.textAlign = "center";
    dialCtx.textBaseline = "middle";
    for (let h = 0; h < 24; h += 3) {
      const a = hrAngle(h);
      dialCtx.fillText(String(h).padStart(2, "0"), cx + Math.cos(a) * (R + 22), cy + Math.sin(a) * (R + 22));
    }

    // Melatonin onset marker
    const melA = hrAngle(data.melatonin_hr);
    dialCtx.fillStyle = "#1d4ed8";
    dialCtx.beginPath();
    dialCtx.arc(cx + Math.cos(melA) * R, cy + Math.sin(melA) * R, 5, 0, Math.PI * 2);
    dialCtx.fill();

    // Caffeine markers around dial
    doses.forEach((d) => {
      const a = hrAngle(d.hour);
      dialCtx.fillStyle = "#c84b26";
      dialCtx.beginPath();
      dialCtx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 5.5, 0, Math.PI * 2);
      dialCtx.fill();
    });

    // Wake & Bed markers
    [[wake, "#16794b", "W"], [bed, "#181816", "B"]].forEach(([hr, col, lbl]) => {
      const a = hrAngle(hr);
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      dialCtx.fillStyle = col;
      dialCtx.beginPath();
      dialCtx.arc(x, y, 8, 0, Math.PI * 2);
      dialCtx.fill();
      dialCtx.fillStyle = "#fff";
      dialCtx.font = '600 9px "IBM Plex Mono", monospace';
      dialCtx.fillText(lbl, x, y + 0.5);
    });

    // Gentle rotating clock sweep hand
    const sweepHr = hoverHour !== null ? hoverHour : ((now * 0.0015) % 24);
    const sa = hrAngle(sweepHr);
    dialCtx.strokeStyle = "#181816";
    dialCtx.lineWidth = 1.4;
    dialCtx.beginPath();
    dialCtx.moveTo(cx, cy);
    dialCtx.lineTo(cx + Math.cos(sa) * (R - 14), cy + Math.sin(sa) * (R - 14));
    dialCtx.stroke();

    dialCtx.fillStyle = "#181816";
    dialCtx.font = '600 13px "IBM Plex Mono", monospace';
    dialCtx.fillText(fmtHr(sweepHr), cx, cy - 4);
    dialCtx.fillStyle = "#787368";
    dialCtx.font = '500 10px "IBM Plex Mono", monospace';
    dialCtx.fillText(`sleep ${data.sleep_quality}%`, cx, cy + 14);
  }

  function drawWave() {
    if (!waveCanvas || !data) return;
    const { w, h } = fit(waveCanvas, waveCtx);
    waveCtx.clearRect(0, 0, w, h);

    const padL = 38, padR = 16, padT = 20, padB = 30;
    const gw = w - padL - padR;
    const gh = h - padT - padB;
    const hrs = data.hours;
    const toX = (hr) => padL + (hr / 24) * gw;
    const toY = (pct) => padT + ((100 - pct) / 100) * gh;

    // Gridlines
    waveCtx.strokeStyle = "#e6dfd1";
    waveCtx.fillStyle = "#787368";
    waveCtx.font = '500 10px "IBM Plex Mono", monospace';
    for (let p = 0; p <= 100; p += 25) {
      const y = toY(p);
      waveCtx.beginPath();
      waveCtx.moveTo(padL, y);
      waveCtx.lineTo(w - padR, y);
      waveCtx.stroke();
      waveCtx.textAlign = "right";
      waveCtx.fillText(String(p), padL - 6, y + 3);
    }

    // Bedtime marker
    const bed = Number(document.getElementById("s-cir-bed").value) % 24;
    waveCtx.strokeStyle = "#1d4ed8";
    waveCtx.setLineDash([4, 4]);
    waveCtx.beginPath();
    waveCtx.moveTo(toX(bed), padT);
    waveCtx.lineTo(toX(bed), h - padB);
    waveCtx.stroke();
    waveCtx.setLineDash([]);
    waveCtx.fillStyle = "#1d4ed8";
    waveCtx.textAlign = "left";
    waveCtx.fillText("BEDTIME", toX(bed) + 4, padT + 10);

    const plot = (arr, col, lw) => {
      waveCtx.strokeStyle = col;
      waveCtx.lineWidth = lw;
      waveCtx.beginPath();
      const maxI = Math.floor((arr.length - 1) * reveal);
      for (let i = 0; i <= maxI; i++) {
        const x = toX(hrs[i]), y = toY(arr[i]);
        if (i === 0) waveCtx.moveTo(x, y);
        else waveCtx.lineTo(x, y);
      }
      waveCtx.stroke();
    };

    const caffNorm = data.caffeine_mg.map((mg) => Math.min(100, (mg / 240) * 100));
    plot(data.sleep_pressure, "#787368", 1.5);
    plot(caffNorm, "#c84b26", 2.0);
    plot(data.alertness, "#b76e00", 2.6);

    if (hoverHour !== null) {
      const idx = Math.min(hrs.length - 1, Math.max(0, Math.round((hoverHour / 24) * (hrs.length - 1))));
      const hx = toX(hrs[idx]);
      waveCtx.strokeStyle = "#181816";
      waveCtx.lineWidth = 1;
      waveCtx.beginPath();
      waveCtx.moveTo(hx, padT);
      waveCtx.lineTo(hx, h - padB);
      waveCtx.stroke();
      waveCtx.fillStyle = "#181816";
      waveCtx.fillText(`${fmtHr(hrs[idx])} · alert ${data.alertness[idx]}% · ${data.caffeine_mg[idx]}mg`, padL + 6, h - 8);
    } else {
      waveCtx.fillStyle = "#b76e00";
      waveCtx.fillText("ALERTNESS %", padL + 4, padT + 10);
      waveCtx.fillStyle = "#c84b26";
      waveCtx.fillText("CAFFEINE PLASMA", padL + 95, padT + 10);
      waveCtx.fillStyle = "#787368";
      waveCtx.fillText("SLEEP PRESSURE", padL + 215, padT + 10);
    }

    waveCtx.textAlign = "center";
    for (let hr = 0; hr <= 24; hr += 4) {
      waveCtx.fillStyle = "#787368";
      waveCtx.fillText(`${String(hr).padStart(2, "0")}h`, toX(hr), h - padB + 16);
    }
  }

  function renderDoses() {
    const list = document.getElementById("cir-doses");
    if (!list) return;
    list.innerHTML = doses.length
      ? ""
      : '<span class="mono muted" style="font-size:11px;">Zero caffeine logged — click above to add coffee or cold brew.</span>';
    doses.forEach((d, idx) => {
      const item = document.createElement("div");
      item.className = "dose-item";
      item.innerHTML = `<span>${fmtHr(d.hour)} · ${d.label}</span><span>${d.mg} mg ×</span>`;
      item.addEventListener("click", () => {
        doses.splice(idx, 1);
        renderDoses();
        run();
      });
      list.appendChild(item);
    });
  }

  async function run() {
    const wake = Number(document.getElementById("s-cir-wake").value);
    const bed = Number(document.getElementById("s-cir-bed").value);
    const sun = Number(document.getElementById("s-cir-sun").value);
    const half = Number(document.getElementById("s-cir-half").value);
    const dhr = Number(document.getElementById("s-cir-dhr").value);

    document.getElementById("v-cir-wake").textContent = fmtHr(wake);
    document.getElementById("v-cir-bed").textContent = fmtHr(bed % 24);
    document.getElementById("v-cir-sun").textContent = fmtHr(sun);
    document.getElementById("v-cir-half").textContent = `${half.toFixed(1)} h`;
    document.getElementById("v-cir-dhr").textContent = fmtHr(dhr);

    const resp = await fetch("/api/solve/circadian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wake_hr: wake,
        bed_hr: bed % 24,
        sunlight_hr: sun,
        half_life_h: half,
        caffeine_events: doses,
      }),
    });
    data = await resp.json();

    document.getElementById("cir-qual").textContent = `${data.sleep_quality}%`;
    document.getElementById("cir-caff").textContent = `${data.bedtime_caff_mg} mg`;
    document.getElementById("cir-hrs").textContent = `${data.sleep_hours} h`;
    document.getElementById("cir-peak").textContent = `${data.peak_alert}%`;
    drawWave();
  }

  let running = false;
  function tick(now) {
    if (!running) return;
    drawDial(now);
    requestAnimationFrame(tick);
  }

  return {
    init() {
      dialCanvas = document.getElementById("cir-dial-canvas");
      dialCtx = dialCanvas.getContext("2d");
      waveCanvas = document.getElementById("cir-wave-canvas");
      waveCtx = waveCanvas.getContext("2d");

      new ResizeObserver(() => requestAnimationFrame(drawWave)).observe(waveCanvas);
      waveCanvas.addEventListener("pointermove", (ev) => {
        const r = waveCanvas.getBoundingClientRect();
        const u = Math.max(0, Math.min(1, (ev.clientX - r.left - 38) / Math.max(r.width - 54, 1)));
        hoverHour = u * 24;
        drawWave();
      });
      waveCanvas.addEventListener("pointerleave", () => {
        hoverHour = null;
        drawWave();
      });

      dialCanvas.addEventListener("pointermove", (ev) => {
        const r = dialCanvas.getBoundingClientRect();
        const dx = ev.clientX - r.left - r.width * 0.5;
        const dy = ev.clientY - r.top - r.height * 0.52;
        const ang = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
        hoverHour = (ang / (Math.PI * 2)) * 24;
        drawWave();
      });
      dialCanvas.addEventListener("pointerleave", () => {
        hoverHour = null;
        drawWave();
      });

      ["s-cir-wake", "s-cir-bed", "s-cir-sun", "s-cir-half", "s-cir-dhr"].forEach((id) => {
        document.getElementById(id).addEventListener("input", run);
      });

      document.querySelectorAll("[data-dose]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mg = Number(btn.dataset.dose);
          const hr = Number(document.getElementById("s-cir-dhr").value);
          doses.push({ hour: hr, mg, label: mg >= 140 ? "Cold brew" : "Coffee" });
          doses.sort((a, b) => a.hour - b.hour);
          renderDoses();
          if (window.Sfx) window.Sfx.tick(580);
          run();
        });
      });

      document.getElementById("cir-clear").addEventListener("click", () => {
        doses = [];
        renderDoses();
        run();
      });

      renderDoses();
      run();
    },
    onOpen() {
      running = true;
      requestAnimationFrame(tick);
      requestAnimationFrame(drawWave);
    },
    onClose() {
      running = false;
    },
  };
})();

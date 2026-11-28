// 02 Biomedical: Live 60fps ECG strip-chart + breathing resonance pacer + Welch FFT.

window.Vagal = (() => {
  let stripCanvas, stripCtx, pacerCanvas, pacerCtx, fftCanvas, fftCtx;
  let data = null;
  let manualBeats = [];
  let running = false;
  let lastBreathPhase = 0;

  const sBpm = () => document.getElementById("s-bio-bpm");
  const sStress = () => document.getElementById("s-bio-stress");
  const sHr = () => document.getElementById("s-bio-hr");

  function fit(c, cx) {
    const r = c.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(160, r.width);
    const h = Math.max(90, r.height);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function pqrst(phase) {
    // phase in [0, 1) across one cardiac cycle
    if (phase < 0.12) return 0.12 * Math.sin((phase / 0.12) * Math.PI);
    if (phase >= 0.17 && phase < 0.21) return -0.18 * Math.sin(((phase - 0.17) / 0.04) * Math.PI);
    if (phase >= 0.21 && phase < 0.27) return 1.0 * Math.sin(((phase - 0.21) / 0.06) * Math.PI);
    if (phase >= 0.27 && phase < 0.32) return -0.26 * Math.sin(((phase - 0.27) / 0.05) * Math.PI);
    if (phase >= 0.44 && phase < 0.64) return 0.28 * Math.sin(((phase - 0.44) / 0.20) * Math.PI);
    return 0;
  }

  function drawFFT() {
    if (!data || !fftCanvas) return;
    const { w, h } = fit(fftCanvas, fftCtx);
    fftCtx.clearRect(0, 0, w, h);

    const padL = 8, padR = 8, padT = 12, padB = 20;
    const gw = w - padL - padR;
    const gh = h - padT - padB;
    const bars = data.psd;
    const bw = gw / bars.length;

    // Highlight 0.08 - 0.12 Hz vagal resonance window
    const resX0 = padL + ((0.08 - 0.02) / 0.38) * gw;
    const resX1 = padL + ((0.12 - 0.02) / 0.38) * gw;
    fftCtx.fillStyle = "rgba(22, 121, 75, 0.12)";
    fftCtx.fillRect(resX0, padT, resX1 - resX0, gh);

    bars.forEach((b, idx) => {
      const x = padL + idx * bw + 1;
      const bh = Math.max(2, b.norm * gh);
      const inRes = b.hz >= 0.075 && b.hz <= 0.125;
      fftCtx.fillStyle = inRes ? "#16794b" : "#b91c48";
      fftCtx.fillRect(x, padT + gh - bh, Math.max(3, bw - 2), bh);
    });

    fftCtx.fillStyle = "#787368";
    fftCtx.font = '500 9.5px "IBM Plex Mono", monospace';
    fftCtx.fillText("0.04 Hz", padL, h - 6);
    fftCtx.fillStyle = "#16794b";
    fftCtx.fillText("0.10 Hz resonance", resX0 - 12, h - 6);
  }

  function renderFrame(now) {
    if (!running) return;
    const t = now * 0.001;
    const bpm = Number(sBpm().value);
    const stress = Number(sStress().value) / 100;
    const baseHr = Number(sHr().value);
    const fResp = bpm / 60;

    // 1. Breathing pacer ring
    if (pacerCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      pacerCanvas.width = 180 * dpr;
      pacerCanvas.height = 180 * dpr;
      pacerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pacerCtx.clearRect(0, 0, 180, 180);

      const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * fResp * t);
      const inhaling = Math.sin(2 * Math.PI * fResp * t) >= 0;
      const cueEl = document.getElementById("bio-cue");
      if (cueEl) cueEl.textContent = inhaling ? "inhale" : "exhale";

      if (inhaling !== lastBreathPhase) {
        lastBreathPhase = inhaling;
        if (window.Sfx) window.Sfx.tick(inhaling ? 392 : 293.6);
      }

      pacerCtx.strokeStyle = "#d8d0c0";
      pacerCtx.lineWidth = 1.5;
      pacerCtx.beginPath();
      pacerCtx.arc(90, 90, 74, 0, Math.PI * 2);
      pacerCtx.stroke();

      const r = 34 + wave * 38;
      pacerCtx.fillStyle = "#b91c48";
      pacerCtx.beginPath();
      pacerCtx.arc(90, 90, r, 0, Math.PI * 2);
      pacerCtx.fill();
    }

    // 2. Oscilloscope strip (ECG + HR wave + Respiration wave)
    if (stripCanvas) {
      const { w, h } = fit(stripCanvas, stripCtx);
      stripCtx.clearRect(0, 0, w, h);

      // Subtle paper grid
      stripCtx.strokeStyle = "#ece5d8";
      stripCtx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 28) {
        stripCtx.beginPath();
        stripCtx.moveTo(gx, 0);
        stripCtx.lineTo(gx, h);
        stripCtx.stroke();
      }
      for (let gy = 0; gy < h; gy += 28) {
        stripCtx.beginPath();
        stripCtx.moveTo(0, gy);
        stripCtx.lineTo(w, gy);
        stripCtx.stroke();
      }

      const ecgBase = h * 0.28;
      const hrBase = h * 0.60;
      const respBase = h * 0.85;
      const secSpan = 8.0;

      // ECG trace
      stripCtx.strokeStyle = "#b91c48";
      stripCtx.lineWidth = 2;
      stripCtx.beginPath();
      for (let x = 0; x < w; x += 2) {
        const ts = t - ((w - x) / w) * secSpan;
        const rsaMod = (6 + 12 * Math.exp(-Math.pow((fResp - 0.10) / 0.045, 2))) * (1 - 0.5 * stress);
        const instHr = baseHr + stress * 16 + rsaMod * Math.sin(2 * Math.PI * fResp * ts);
        const cyclePhase = ((ts * (instHr / 60)) % 1 + 1) % 1;
        const y = ecgBase - pqrst(cyclePhase) * 58;
        if (x === 0) stripCtx.moveTo(x, y);
        else stripCtx.lineTo(x, y);
      }
      stripCtx.stroke();

      // Instantaneous HR tachogram wave
      stripCtx.strokeStyle = "#181816";
      stripCtx.lineWidth = 1.8;
      stripCtx.beginPath();
      for (let x = 0; x < w; x += 3) {
        const ts = t - ((w - x) / w) * secSpan;
        const rsaMod = (6 + 12 * Math.exp(-Math.pow((fResp - 0.10) / 0.045, 2))) * (1 - 0.5 * stress);
        const y = hrBase - rsaMod * 1.45 * Math.sin(2 * Math.PI * fResp * ts);
        if (x === 0) stripCtx.moveTo(x, y);
        else stripCtx.lineTo(x, y);
      }
      stripCtx.stroke();

      // Respiration envelope
      stripCtx.strokeStyle = "#16794b";
      stripCtx.lineWidth = 1.6;
      stripCtx.beginPath();
      for (let x = 0; x < w; x += 3) {
        const ts = t - ((w - x) / w) * secSpan;
        const y = respBase - 18 * Math.sin(2 * Math.PI * fResp * ts);
        if (x === 0) stripCtx.moveTo(x, y);
        else stripCtx.lineTo(x, y);
      }
      stripCtx.stroke();

      // Manual tap spikes
      manualBeats = manualBeats.filter((bt) => t - bt < secSpan);
      manualBeats.forEach((bt) => {
        const bx = w - ((t - bt) / secSpan) * w;
        stripCtx.strokeStyle = "#1d4ed8";
        stripCtx.lineWidth = 2;
        stripCtx.beginPath();
        stripCtx.moveTo(bx, 10);
        stripCtx.lineTo(bx, h - 10);
        stripCtx.stroke();
      });

      stripCtx.fillStyle = "#787368";
      stripCtx.font = '500 10px "IBM Plex Mono", monospace';
      stripCtx.fillText("ECG LEAD II", 10, 16);
      stripCtx.fillText("HEART RATE TACHOGRAM (RSA)", 10, hrBase - 32);
      stripCtx.fillText(`RESPIRATION (${bpm.toFixed(1)} BPM / ${fResp.toFixed(2)} Hz)`, 10, respBase - 26);
    }

    requestAnimationFrame(renderFrame);
  }

  async function run() {
    const bpm = Number(sBpm().value);
    const stress = Number(sStress().value) / 100;
    const hr = Number(sHr().value);
    document.getElementById("v-bio-bpm").textContent = `${bpm.toFixed(1)} bpm`;
    document.getElementById("v-bio-stress").textContent = `${sStress().value}%`;
    document.getElementById("v-bio-hr").textContent = `${hr} bpm`;

    const resp = await fetch("/api/solve/biomedical", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ breath_bpm: bpm, stress, base_hr: hr }),
    });
    data = await resp.json();

    document.getElementById("bio-rmssd").textContent = `${data.rmssd_ms} ms`;
    document.getElementById("bio-coh").textContent = `${data.coherence}%`;
    document.getElementById("bio-lfhf").textContent = `${data.lf_hf}`;
    document.getElementById("bio-peak").textContent = `${data.peak_hz} Hz`;
    drawFFT();
  }

  return {
    init() {
      stripCanvas = document.getElementById("bio-strip-canvas");
      stripCtx = stripCanvas.getContext("2d");
      pacerCanvas = document.getElementById("bio-pacer-canvas");
      pacerCtx = pacerCanvas.getContext("2d");
      fftCanvas = document.getElementById("bio-fft-canvas");
      fftCtx = fftCanvas.getContext("2d");

      [sBpm(), sStress(), sHr()].forEach((el) => el.addEventListener("input", run));
      document.querySelectorAll("[data-bio-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (btn.dataset.bioPreset === "calm") {
            sBpm().value = "6.0"; sStress().value = "15"; sHr().value = "62";
          } else {
            sBpm().value = "15.0"; sStress().value = "85"; sHr().value = "92";
          }
          run();
        });
      });
      document.getElementById("bio-tap").addEventListener("click", () => {
        manualBeats.push(performance.now() * 0.001);
        if (window.Sfx) window.Sfx.tick(660);
      });
      run();
    },
    onOpen() {
      running = true;
      requestAnimationFrame(renderFrame);
      requestAnimationFrame(drawFFT);
    },
    onClose() {
      running = false;
    },
  };
})();

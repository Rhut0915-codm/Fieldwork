import math
import numpy as np


def sim_finance(
    starting_cash=2400.0,
    monthly_income=4100.0,
    fixed_bills=3550.0,
    volatility=0.28,
    shock_prob=0.18,
    shock_amount=1600.0,
    events=None,
    months=12,
    paths=400,
    seed=19,
):
    rng = np.random.default_rng(seed)
    months = max(6, min(int(months), 24))
    paths = max(80, min(int(paths), 800))
    events = events or []

    event_delta = np.zeros(months + 1, dtype=np.float64)
    for ev in events:
        m = int(ev.get("month", 1))
        if 1 <= m <= months:
            event_delta[m] += float(ev.get("amount", 0.0))

    bal = np.zeros((paths, months + 1), dtype=np.float64)
    bal[:, 0] = float(starting_cash)

    # Monthly log-normal/normal earnings fluctuation + discrete surprise bill shocks
    for m in range(1, months + 1):
        inc_noise = rng.normal(1.0, float(volatility), size=paths)
        inc_noise = np.clip(inc_noise, 0.35, 1.85)
        income = float(monthly_income) * inc_noise

        shocks = (rng.random(paths) < float(shock_prob)).astype(np.float64) * float(shock_amount)
        net = income - float(fixed_bills) - shocks + event_delta[m]
        bal[:, m] = bal[:, m - 1] + net

    p10 = np.percentile(bal, 10, axis=0)
    p50 = np.percentile(bal, 50, axis=0)
    p90 = np.percentile(bal, 90, axis=0)

    ever_broke = np.any(bal < 0.0, axis=1)
    survival_pct = round(float(100.0 * (1.0 - np.mean(ever_broke))), 1)

    min_per_path = np.min(bal, axis=1)
    safe_buffer = max(0.0, round(float(-np.percentile(min_per_path, 10) + 500.0), 0))

    sample_idx = np.linspace(0, paths - 1, min(36, paths), dtype=int)
    sample_paths = np.round(bal[sample_idx], 1).tolist()

    return {
        "months": list(range(months + 1)),
        "p10": np.round(p10, 1).tolist(),
        "p50": np.round(p50, 1).tolist(),
        "p90": np.round(p90, 1).tolist(),
        "sample_paths": sample_paths,
        "survival_pct": survival_pct,
        "median_end": round(float(p50[-1]), 0),
        "p10_end": round(float(p10[-1]), 0),
        "recommended_buffer": safe_buffer,
    }


def sim_biomedical(breath_bpm=6.0, stress=0.35, base_hr=68.0, duration_s=45.0, seed=11):
    rng = np.random.default_rng(seed)
    breath_bpm = max(4.0, min(float(breath_bpm), 18.0))
    stress = max(0.0, min(float(stress), 1.0))
    base_hr = max(48.0, min(float(base_hr), 115.0))

    f_resp = breath_bpm / 60.0  # Hz; 6 bpm = 0.10 Hz vagal resonance
    resonance_gain = math.exp(-((f_resp - 0.10) / 0.045) ** 2)

    # Generate beat-to-beat RR intervals around mean HR with RSA modulation + sympathetic drift
    t = 0.0
    t_beats = []
    hr_series = []
    mean_rr = 60.0 / (base_hr + stress * 18.0)
    rsa_amp = (0.045 + 0.095 * resonance_gain) * (1.0 - 0.55 * stress)

    while t < duration_s:
        rsa = rsa_amp * math.sin(2.0 * math.pi * f_resp * t)
        symp = 0.022 * stress * math.sin(2.0 * math.pi * 0.065 * t + 0.7)
        jitter = float(rng.normal(0.0, 0.008 + 0.008 * stress))
        rr = max(0.42, min(1.45, mean_rr + rsa + symp + jitter))
        t += rr
        t_beats.append(round(t, 3))
        hr_series.append(round(60.0 / rr, 2))

    rr_arr = np.diff(np.array([0.0] + t_beats)) * 1000.0  # ms
    diffs = np.diff(rr_arr)
    rmssd = float(np.sqrt(np.mean(diffs ** 2))) if len(diffs) else 0.0
    sdnn = float(np.std(rr_arr)) if len(rr_arr) else 0.0

    # Uniformly resample RR tachogram at 4 Hz for PSD
    fs = 4.0
    t_grid = np.arange(t_beats[0], t_beats[-1], 1.0 / fs)
    rr_interp = np.interp(t_grid, t_beats, rr_arr)
    rr_detrend = rr_interp - np.mean(rr_interp)
    win = np.hanning(len(rr_detrend))
    spec = np.abs(np.fft.rfft(rr_detrend * win)) ** 2
    freqs = np.fft.rfftfreq(len(rr_detrend), d=1.0 / fs)

    lf_mask = (freqs >= 0.04) & (freqs < 0.15)
    hf_mask = (freqs >= 0.15) & (freqs <= 0.40)
    lf_power = float(np.sum(spec[lf_mask]))
    hf_power = max(float(np.sum(spec[hf_mask])), 1e-6)
    total_power = max(float(np.sum(spec[(freqs >= 0.04) & (freqs <= 0.40)])), 1e-6)

    peak_idx = int(np.argmax(spec[(freqs >= 0.04) & (freqs <= 0.40)]))
    band_freqs = freqs[(freqs >= 0.04) & (freqs <= 0.40)]
    peak_hz = float(band_freqs[peak_idx]) if len(band_freqs) else f_resp
    band_vals = spec[(freqs >= 0.04) & (freqs <= 0.40)]
    coherence = min(99.0, round(100.0 * float(np.max(band_vals)) * 2.4 / total_power, 1)) if len(band_vals) else 0.0

    # Downsample PSD bins (0.02 .. 0.42 Hz) for rendering
    bins = np.linspace(0.02, 0.40, 24)
    psd_bars = []
    for i in range(len(bins) - 1):
        m = (freqs >= bins[i]) & (freqs < bins[i + 1])
        val = float(np.mean(spec[m])) if np.any(m) else 0.0
        psd_bars.append({"hz": round(float(bins[i]), 3), "power": round(val, 2)})

    max_p = max([b["power"] for b in psd_bars] + [1.0])
    for b in psd_bars:
        b["norm"] = round(b["power"] / max_p, 3)

    return {
        "breath_bpm": breath_bpm,
        "resp_hz": round(f_resp, 3),
        "t_beats": t_beats,
        "hr_bpm": hr_series,
        "rmssd_ms": round(rmssd, 1),
        "sdnn_ms": round(sdnn, 1),
        "lf_hf": round(lf_power / hf_power, 2),
        "peak_hz": round(peak_hz, 3),
        "coherence": coherence,
        "psd": psd_bars,
    }


# Cell codes: 0=asphalt, 1=building, 2=trees, 3=cool roof, 4=park, 5=water
SURFACE_PROPS = {
    0: {"albedo": 0.08, "evap": 0.00, "height": 0.0, "label": "Asphalt"},
    1: {"albedo": 0.22, "evap": 0.00, "height": 3.0, "label": "Building"},
    2: {"albedo": 0.20, "evap": 0.34, "height": 1.6, "label": "Tree Canopy"},
    3: {"albedo": 0.72, "evap": 0.02, "height": 3.0, "label": "Cool Roof"},
    4: {"albedo": 0.26, "evap": 0.24, "height": 0.1, "label": "Permeable Park"},
    5: {"albedo": 0.10, "evap": 0.46, "height": 0.0, "label": "Water / Mist"},
}


def default_city_grid():
    rows, cols = 20, 30
    grid = np.zeros((rows, cols), dtype=np.int32)
    # Dense urban blocks separated by hot asphalt avenues
    for r0, c0, bh, bw in [(2, 3, 4, 5), (2, 11, 5, 6), (2, 20, 4, 6),
                           (10, 3, 5, 6), (10, 12, 4, 5), (10, 20, 5, 6)]:
        grid[r0:r0 + bh, c0:c0 + bw] = 1
    # A couple small baseline trees
    grid[7, 9] = 2
    grid[16, 18] = 2
    return grid.tolist()


def _solve_thermal_field(grid_arr, hour=14.5, wind_deg=35.0, wind_speed=2.4):
    rows, cols = grid_arr.shape
    ambient = 27.5 + 5.5 * math.sin(math.pi * max(0.0, min(1.0, (hour - 6.0) / 14.0)))
    solar_norm = max(0.0, math.sin(math.pi * max(0.0, min(1.0, (hour - 6.0) / 13.5))))
    sun_az = math.radians((hour - 6.0) * 14.0 - 84.0)
    dx_sun = -math.sin(sun_az)
    dy_sun = math.cos(sun_az) * 0.65

    albedo = np.zeros((rows, cols), dtype=np.float64)
    evap = np.zeros((rows, cols), dtype=np.float64)
    height = np.zeros((rows, cols), dtype=np.float64)
    for code, props in SURFACE_PROPS.items():
        mask = grid_arr == code
        albedo[mask] = props["albedo"]
        evap[mask] = props["evap"]
        height[mask] = props["height"]

    shade = np.zeros((rows, cols), dtype=np.float64)
    if solar_norm > 0.05:
        for step in (1, 2, 3):
            sr = np.clip(np.round(np.arange(rows)[:, None] - dy_sun * step).astype(int), 0, rows - 1)
            sc = np.clip(np.round(np.arange(cols)[None, :] - dx_sun * step).astype(int), 0, cols - 1)
            blocker = height[sr, sc] >= (step * 0.9)
            shade = np.maximum(shade, blocker.astype(np.float64) * 0.65)

    shade[grid_arr == 2] = np.maximum(shade[grid_arr == 2], 0.72)

    solar_gain = 10.5 * solar_norm * (1.0 - albedo) * (1.0 - shade)
    latent_cool = 9.0 * evap * (0.4 + 0.6 * solar_norm)
    target = ambient + solar_gain - latent_cool

    # Wind advection + thermal diffusion relaxation
    wx = math.cos(math.radians(wind_deg)) * float(wind_speed) * 0.08
    wy = math.sin(math.radians(wind_deg)) * float(wind_speed) * 0.08
    T = target.copy()
    for _ in range(38):
        lap = (
            np.roll(T, 1, axis=0) + np.roll(T, -1, axis=0)
            + np.roll(T, 1, axis=1) + np.roll(T, -1, axis=1)
            - 4.0 * T
        )
        grad_x = 0.5 * (np.roll(T, -1, axis=1) - np.roll(T, 1, axis=1))
        grad_y = 0.5 * (np.roll(T, -1, axis=0) - np.roll(T, 1, axis=0))
        T = T + 0.14 * lap - wx * grad_x - wy * grad_y + 0.24 * (target - T)
        T[0, :] = ambient + 1.0
        T[-1, :] = ambient + 1.0
        T[:, 0] = ambient + 1.0
        T[:, -1] = ambient + 1.0

    return T, shade


def sim_heat(grid=None, hour=14.5, wind_deg=35.0, wind_speed=2.4):
    base_arr = np.array(default_city_grid(), dtype=np.int32)
    cur_arr = np.array(grid if grid is not None else default_city_grid(), dtype=np.int32)

    T_cur, shade = _solve_thermal_field(cur_arr, hour=hour, wind_deg=wind_deg, wind_speed=wind_speed)
    T_base, _ = _solve_thermal_field(base_arr, hour=hour, wind_deg=wind_deg, wind_speed=wind_speed)

    mean_cur = float(np.mean(T_cur))
    mean_base = float(np.mean(T_base))
    drop = max(0.0, mean_base - mean_cur)
    peak_c = float(np.max(T_cur))
    cool_cells = int(np.sum((cur_arr == 2) | (cur_arr == 3) | (cur_arr == 4) | (cur_arr == 5)))
    kwh_saved = round(drop * 420.0 + cool_cells * 3.5, 0)

    return {
        "rows": int(cur_arr.shape[0]),
        "cols": int(cur_arr.shape[1]),
        "temp": np.round(T_cur, 2).tolist(),
        "baseline_temp": np.round(T_base, 2).tolist(),
        "shade": np.round(shade, 2).tolist(),
        "mean_c": round(mean_cur, 2),
        "peak_c": round(peak_c, 2),
        "drop_c": round(drop, 2),
        "kwh_saved": kwh_saved,
    }


def sim_circadian(
    wake_hr=7.0,
    bed_hr=23.25,
    caffeine_events=None,
    sunlight_hr=7.5,
    half_life_h=5.7,
):
    caffeine_events = caffeine_events if caffeine_events is not None else [
        {"hour": 8.0, "mg": 95, "label": "Morning Coffee"},
        {"hour": 14.5, "mg": 75, "label": "Afternoon Espresso"},
    ]
    hours = np.linspace(0.0, 24.0, 97)  # 15-min steps
    wake_hr = float(wake_hr) % 24.0
    bed_hr = float(bed_hr) % 24.0
    half_life_h = max(3.0, min(float(half_life_h), 9.0))

    # Circadian phase aligned to wake + morning sunlight anchor
    acrophase = (wake_hr + 9.2 + 0.35 * (float(sunlight_hr) - wake_hr)) % 24.0
    process_c = 0.5 + 0.5 * np.cos(2.0 * math.pi * (hours - acrophase) / 24.0)

    # Homeostatic sleep pressure builds while awake, clears exponentially during sleep
    sleep_dur = (wake_hr - bed_hr) % 24.0
    if sleep_dur < 3.0:
        sleep_dur = 7.5
    awake_dur = 24.0 - sleep_dur

    process_s = np.zeros_like(hours)
    for i, hr in enumerate(hours):
        since_wake = (hr - wake_hr) % 24.0
        if since_wake <= awake_dur:
            process_s[i] = 0.14 + 0.78 * (1.0 - math.exp(-since_wake / 13.5))
        else:
            asleep_t = since_wake - awake_dur
            peak_s = 0.14 + 0.78 * (1.0 - math.exp(-awake_dur / 13.5))
            process_s[i] = 0.14 + (peak_s - 0.14) * math.exp(-asleep_t / 3.8)

    # First-order caffeine plasma concentration across 24h cycle
    caff_mg = np.zeros_like(hours)
    for ev in caffeine_events:
        t0 = float(ev.get("hour", 8.0))
        dose = float(ev.get("mg", 0.0))
        for i, hr in enumerate(hours):
            dt = (hr - t0) % 24.0
            # Include residual tail wrapping up to 24h
            caff_mg[i] += dose * (0.5 ** (dt / half_life_h))

    caff_boost = np.minimum(0.28, caff_mg / 420.0)
    alertness = np.clip((process_c * 0.62 + (1.0 - process_s) * 0.45 + caff_boost) * 100.0, 5.0, 100.0)

    # Evaluate residual caffeine right at target bedtime
    bed_idx = int(np.argmin(np.abs(hours - bed_hr)))
    bed_caff = float(caff_mg[bed_idx])
    melatonin_onset = (bed_hr - 1.5) % 24.0
    sleep_quality = max(18.0, min(99.0, round(96.0 - bed_caff * 0.46 - max(0.0, 7.5 - sleep_dur) * 6.5, 1)))
    peak_alert = round(float(np.max(alertness)), 0)

    return {
        "hours": np.round(hours, 2).tolist(),
        "alertness": np.round(alertness, 1).tolist(),
        "sleep_pressure": np.round(process_s * 100.0, 1).tolist(),
        "circadian": np.round(process_c * 100.0, 1).tolist(),
        "caffeine_mg": np.round(caff_mg, 1).tolist(),
        "bedtime_caff_mg": round(bed_caff, 1),
        "sleep_quality": sleep_quality,
        "sleep_hours": round(sleep_dur, 1),
        "peak_alert": peak_alert,
        "melatonin_hr": round(melatonin_onset, 2),
    }

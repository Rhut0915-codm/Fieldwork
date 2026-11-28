import math
import numpy as np

SCENARIOS = [
    {
        "id": "bayview_surge",
        "name": "Bayview Storm Surge",
        "tag": "Hurricane Islanding",
        "summary": (
            "Coastal flooding knocked out the main 138kV feed. Split the district into two "
            "islands so St. Jude Hospital and the Desalination Plant stay powered by local solar and micro-turbines."
        ),
        "nodes": [
            {"id": 0, "label": "Solar + BESS North", "role": "solar", "mw": 14.0, "priority": 2, "x": 0.20, "y": 0.22},
            {"id": 1, "label": "St. Jude Hospital", "role": "hospital", "mw": -6.5, "priority": 3, "x": 0.44, "y": 0.18},
            {"id": 2, "label": "Harbor Micro-Turbine", "role": "gen", "mw": 12.0, "priority": 2, "x": 0.78, "y": 0.26},
            {"id": 3, "label": "Desalination Plant", "role": "water", "mw": -5.5, "priority": 3, "x": 0.76, "y": 0.64},
            {"id": 4, "label": "East Pier Condos", "role": "load", "mw": -4.8, "priority": 1, "x": 0.56, "y": 0.80},
            {"id": 5, "label": "Substation B4", "role": "substation", "mw": -2.2, "priority": 2, "x": 0.46, "y": 0.48},
            {"id": 6, "label": "Cold Storage Dock", "role": "load", "mw": -5.4, "priority": 1, "x": 0.18, "y": 0.72},
            {"id": 7, "label": "Fire Dispatch Hub", "role": "hospital", "mw": -2.4, "priority": 3, "x": 0.22, "y": 0.47},
        ],
        "edges": [
            {"u": 0, "v": 1, "kind": "couple", "weight": 1.3, "faulted": False},
            {"u": 0, "v": 7, "kind": "couple", "weight": 1.1, "faulted": False},
            {"u": 1, "v": 5, "kind": "couple", "weight": 0.9, "faulted": False},
            {"u": 2, "v": 3, "kind": "couple", "weight": 1.4, "faulted": False},
            {"u": 2, "v": 5, "kind": "split", "weight": 0.8, "faulted": False},
            {"u": 5, "v": 6, "kind": "split", "weight": 1.0, "faulted": False},
            {"u": 3, "v": 4, "kind": "split", "weight": 1.1, "faulted": False},
            {"u": 6, "v": 4, "kind": "split", "weight": 0.9, "faulted": False},
            {"u": 7, "v": 6, "kind": "couple", "weight": 0.7, "faulted": False},
            {"u": 1, "v": 2, "kind": "couple", "weight": 0.8, "faulted": True},
        ],
    },
    {
        "id": "ridge_fire",
        "name": "Sierra Ridge Fire",
        "tag": "PSPS De-Energize",
        "summary": (
            "Wildfire protocol severed canyon lines. Route foothill clinics and water pumps "
            "across dual battery banks while isolating high-risk brush feeders."
        ),
        "nodes": [
            {"id": 0, "label": "Canyon Hydro", "role": "gen", "mw": 11.5, "priority": 2, "x": 0.18, "y": 0.25},
            {"id": 1, "label": "Ridge Clinic", "role": "hospital", "mw": -4.0, "priority": 3, "x": 0.46, "y": 0.20},
            {"id": 2, "label": "Water Booster #2", "role": "water", "mw": -5.0, "priority": 3, "x": 0.78, "y": 0.30},
            {"id": 3, "label": "Town Solar Array", "role": "solar", "mw": 9.5, "priority": 2, "x": 0.80, "y": 0.72},
            {"id": 4, "label": "Timber Mill", "role": "load", "mw": -6.0, "priority": 1, "x": 0.48, "y": 0.78},
            {"id": 5, "label": "Pinecrest Homes", "role": "load", "mw": -4.5, "priority": 1, "x": 0.20, "y": 0.70},
            {"id": 6, "label": "Junction Tie", "role": "substation", "mw": -1.5, "priority": 2, "x": 0.48, "y": 0.48},
        ],
        "edges": [
            {"u": 0, "v": 1, "kind": "couple", "weight": 1.3, "faulted": False},
            {"u": 0, "v": 6, "kind": "couple", "weight": 1.0, "faulted": False},
            {"u": 1, "v": 2, "kind": "couple", "weight": 0.9, "faulted": True},
            {"u": 2, "v": 3, "kind": "couple", "weight": 1.4, "faulted": False},
            {"u": 3, "v": 4, "kind": "split", "weight": 1.1, "faulted": False},
            {"u": 4, "v": 5, "kind": "split", "weight": 1.0, "faulted": False},
            {"u": 5, "v": 6, "kind": "split", "weight": 0.9, "faulted": False},
            {"u": 6, "v": 3, "kind": "couple", "weight": 0.8, "faulted": False},
        ],
    },
    {
        "id": "campus_micro",
        "name": "Lab Ring (6-Qubit)",
        "tag": "Minimal Bench",
        "summary": (
            "Compact 6-bus test loop built for inspecting gate-by-gate phase separation, "
            "Bloch entanglement inside the sphere, and custom edits."
        ),
        "nodes": [
            {"id": 0, "label": "Fuel Cell", "role": "gen", "mw": 9.0, "priority": 2, "x": 0.24, "y": 0.28},
            {"id": 1, "label": "Bio Lab", "role": "hospital", "mw": -4.0, "priority": 3, "x": 0.52, "y": 0.18},
            {"id": 2, "label": "Roof PV", "role": "solar", "mw": 8.0, "priority": 2, "x": 0.78, "y": 0.34},
            {"id": 3, "label": "Data Vault", "role": "water", "mw": -4.2, "priority": 3, "x": 0.74, "y": 0.72},
            {"id": 4, "label": "Dorm Wing", "role": "load", "mw": -4.6, "priority": 1, "x": 0.44, "y": 0.80},
            {"id": 5, "label": "Gym Load", "role": "load", "mw": -3.8, "priority": 1, "x": 0.20, "y": 0.64},
        ],
        "edges": [
            {"u": 0, "v": 1, "kind": "couple", "weight": 1.3, "faulted": False},
            {"u": 1, "v": 2, "kind": "split", "weight": 1.1, "faulted": False},
            {"u": 2, "v": 3, "kind": "couple", "weight": 1.3, "faulted": False},
            {"u": 3, "v": 4, "kind": "split", "weight": 1.0, "faulted": False},
            {"u": 4, "v": 5, "kind": "split", "weight": 1.0, "faulted": False},
            {"u": 5, "v": 0, "kind": "split", "weight": 0.9, "faulted": False},
        ],
    },
]


def build_ising(nodes, edges):
    n = len(nodes)
    J = np.zeros((n, n), dtype=np.float64)
    h = np.zeros(n, dtype=np.float64)

    mw = np.array([float(nd.get("mw", 0.0)) for nd in nodes], dtype=np.float64)
    scale = max(float(np.max(np.abs(mw))), 1.0)
    norm_mw = mw / scale

    for i in range(n):
        for j in range(i + 1, n):
            J[i, j] += 0.65 * norm_mw[i] * norm_mw[j]

    for e in edges:
        if e.get("faulted"):
            continue
        u, v = int(e["u"]), int(e["v"])
        if u == v or u < 0 or v < 0 or u >= n or v >= n:
            continue
        a, b = (u, v) if u < v else (v, u)
        cap = float(e.get("weight", 1.0))
        J[a, b] += (-1.35 * cap) if e.get("kind", "couple") == "couple" else (1.15 * cap)

    anchor = None
    best_gen = -1e9
    for idx, nd in enumerate(nodes):
        val = float(nd.get("mw", 0.0))
        if nd.get("role") in ("gen", "solar") and val > best_gen:
            best_gen = val
            anchor = idx

    for idx, nd in enumerate(nodes):
        role = nd.get("role", "load")
        prio = float(nd.get("priority", 1.0))
        if idx == anchor:
            h[idx] -= 0.95
        elif role in ("hospital", "water"):
            h[idx] -= 0.45 * prio
        elif role == "load" and prio <= 1.0:
            h[idx] += 0.12

    return J, h


def hamiltonian_diag(n, J, h):
    dim = 1 << n
    idx = np.arange(dim, dtype=np.int32)
    spins = np.empty((n, dim), dtype=np.float64)
    for k in range(n):
        spins[k] = 1.0 - 2.0 * ((idx >> (n - 1 - k)) & 1)

    diag = h @ spins
    for i in range(n):
        for j in range(i + 1, n):
            w = J[i, j]
            if w != 0.0:
                diag += w * spins[i] * spins[j]
    return diag


def bloch_vectors(psi, n):
    tensor = psi.reshape((2,) * n)
    out = []
    for k in range(n):
        view = np.moveaxis(tensor, k, 0)
        a, b = view[0], view[1]
        p0 = float(np.sum(np.abs(a) ** 2))
        p1 = float(np.sum(np.abs(b) ** 2))
        cross = np.vdot(a, b)
        rx = float(2.0 * np.real(cross))
        ry = float(2.0 * np.imag(cross))
        rz = p0 - p1
        purity = math.sqrt(rx * rx + ry * ry + rz * rz)
        out.append({
            "x": round(rx, 4),
            "y": round(ry, 4),
            "z": round(rz, 4),
            "p1": round(p1, 4),
            "purity": round(min(purity, 1.0), 4),
        })
    return out


def apply_mixer(psi, n, beta):
    c = math.cos(beta)
    s = -1j * math.sin(beta)
    tensor = psi.reshape((2,) * n).copy()
    for k in range(n):
        view = np.moveaxis(tensor, k, 0)
        a = view[0].copy()
        b = view[1].copy()
        view[0] = c * a + s * b
        view[1] = s * a + c * b
    return tensor.reshape(-1)


def run_circuit(n, diag, gammas, betas, record_layers=False):
    dim = 1 << n
    psi = np.full(dim, 1.0 / math.sqrt(dim), dtype=np.complex128)
    layers = []
    if record_layers:
        layers.append({
            "step": 0,
            "kind": "init",
            "label": "H|+>",
            "bloch": bloch_vectors(psi, n),
        })

    for l_idx, (gamma, beta) in enumerate(zip(gammas, betas), start=1):
        psi = psi * np.exp(-1j * float(gamma) * diag)
        if record_layers:
            layers.append({
                "step": l_idx * 2 - 1,
                "kind": "cost",
                "label": f"Uc({gamma:.2f})",
                "bloch": bloch_vectors(psi, n),
            })
        psi = apply_mixer(psi, n, float(beta))
        if record_layers:
            layers.append({
                "step": l_idx * 2,
                "kind": "mixer",
                "label": f"Um({beta:.2f})",
                "bloch": bloch_vectors(psi, n),
            })

    probs = np.abs(psi) ** 2
    energy = float(np.dot(probs, diag))
    return psi, probs, energy, layers


def _nelder_mead(fn, x0, step=0.16, max_evals=130):
    dim = len(x0)
    simplex = [x0.copy()]
    for i in range(dim):
        pt = x0.copy()
        pt[i] += step
        simplex.append(pt)

    vals = [fn(pt) for pt in simplex]
    evals = len(vals)
    history = [float(min(vals))]

    while evals < max_evals:
        order = np.argsort(vals)
        simplex = [simplex[i] for i in order]
        vals = [vals[i] for i in order]
        history.append(float(vals[0]))

        if np.max(np.abs(np.array(vals) - vals[0])) < 1e-4:
            break

        centroid = np.mean(simplex[:-1], axis=0)
        xr = centroid + (centroid - simplex[-1])
        vr = fn(xr)
        evals += 1

        if vals[0] <= vr < vals[-2]:
            simplex[-1], vals[-1] = xr, vr
            continue
        if vr < vals[0]:
            xe = centroid + 2.0 * (xr - centroid)
            ve = fn(xe)
            evals += 1
            simplex[-1], vals[-1] = (xe, ve) if ve < vr else (xr, vr)
            continue
        if vr < vals[-1]:
            xc = centroid + 0.5 * (xr - centroid)
            vc = fn(xc)
            evals += 1
            if vc <= vr:
                simplex[-1], vals[-1] = xc, vc
                continue
        else:
            xc = centroid - 0.5 * (centroid - simplex[-1])
            vc = fn(xc)
            evals += 1
            if vc < vals[-1]:
                simplex[-1], vals[-1] = xc, vc
                continue

        best = simplex[0]
        for i in range(1, len(simplex)):
            simplex[i] = best + 0.5 * (simplex[i] - best)
            vals[i] = fn(simplex[i])
            evals += 1

    idx = int(np.argmin(vals))
    history.append(float(vals[idx]))
    return simplex[idx], float(vals[idx]), history


def evaluate_grid_bits(bits, nodes, edges):
    n = len(nodes)
    bus_mw = [0.0, 0.0]
    bus_load = [0.0, 0.0]

    for i, nd in enumerate(nodes):
        b = int(bits[i])
        mw = float(nd.get("mw", 0.0))
        bus_mw[b] += mw
        if mw < 0:
            bus_load[b] += -mw

    adj = [[] for _ in range(n)]
    intact_ties, split_ties = 0, 0
    for e in edges:
        if e.get("faulted"):
            continue
        u, v = int(e["u"]), int(e["v"])
        if bits[u] == bits[v]:
            adj[u].append(v)
            adj[v].append(u)
            intact_ties += 1
        else:
            split_ties += 1

    crit_total, crit_ok = 0, 0
    node_status = []
    for i in range(n):
        seen = {i}
        stack = [i]
        comp_mw = 0.0
        has_gen = False
        while stack:
            cur = stack.pop()
            mw_c = float(nodes[cur].get("mw", 0.0))
            comp_mw += mw_c
            if mw_c > 0:
                has_gen = True
            for nxt in adj[cur]:
                if nxt not in seen:
                    seen.add(nxt)
                    stack.append(nxt)

        is_crit = nodes[i].get("role") in ("hospital", "water") or float(nodes[i].get("priority", 1.0)) >= 2.5
        powered = has_gen and comp_mw >= -1.5
        if is_crit:
            crit_total += 1
            if powered:
                crit_ok += 1
        node_status.append({
            "bus": int(bits[i]),
            "powered": powered,
            "island_margin_mw": round(comp_mw, 2),
        })

    crit_pct = 100.0 if crit_total == 0 else round(100.0 * crit_ok / crit_total, 1)
    total_demand = max(bus_load[0] + bus_load[1], 1.0)
    imbalance = abs(bus_mw[0]) + abs(bus_mw[1])
    stability = max(0.0, min(100.0, round(100.0 - 38.0 * (imbalance / total_demand) - (100.0 - crit_pct) * 0.6, 1)))

    return {
        "bits": [int(x) for x in bits],
        "bus_a_mw": round(bus_mw[0], 1),
        "bus_b_mw": round(bus_mw[1], 1),
        "critical_saved_pct": crit_pct,
        "critical_ok": crit_ok,
        "critical_total": crit_total,
        "stability_score": stability,
        "intact_ties": intact_ties,
        "split_ties": split_ties,
        "node_status": node_status,
    }


def _classical_greedy(n, diag):
    cur = 0
    trace = [float(diag[cur])]
    for _ in range(n * 2):
        best_nxt, best_e = cur, diag[cur]
        for k in range(n):
            cand = cur ^ (1 << k)
            if diag[cand] < best_e:
                best_e = diag[cand]
                best_nxt = cand
        if best_nxt == cur:
            break
        cur = best_nxt
        trace.append(float(best_e))
    return cur, float(diag[cur]), trace


def _simulated_annealing(n, diag, rng, steps=45):
    cur = int(rng.integers(0, 1 << n))
    best, best_e = cur, float(diag[cur])
    trace = [best_e]
    t0, t1 = 2.4, 0.05
    for step in range(steps):
        temp = t0 * ((t1 / t0) ** (step / max(steps - 1, 1)))
        cand = cur ^ (1 << int(rng.integers(0, n)))
        de = float(diag[cand] - diag[cur])
        if de < 0 or rng.random() < math.exp(-de / max(temp, 1e-6)):
            cur = cand
            if diag[cur] < best_e:
                best, best_e = cur, float(diag[cur])
        trace.append(float(diag[cur]))
    return best, best_e, trace


def solve_microgrid(nodes, edges, p=2, shots=256, seed=42):
    n = len(nodes)
    if n < 2 or n > 11:
        raise ValueError("Grid supports between 2 and 11 buses.")
    p = max(1, min(int(p), 4))
    shots = max(16, min(int(shots), 2048))

    J, h = build_ising(nodes, edges)
    diag = hamiltonian_diag(n, J, h)
    e_min, e_max = float(np.min(diag)), float(np.max(diag))
    opt_idx = int(np.argmin(diag))

    e_std = max(float(np.std(diag)), 1e-6)
    diag_scaled = diag / e_std

    def eval_theta(theta):
        _, _, e, _ = run_circuit(n, diag_scaled, theta[:p], theta[p:], record_layers=False)
        return e

    best_seed, best_seed_e = None, 1e18
    ramp = np.linspace(0.2, 1.0, p)
    for g_scale in (0.35, 0.7, 1.1, 1.55, 2.1):
        for b_scale in (0.25, 0.5, 0.78, 1.05):
            th = np.concatenate([g_scale * ramp, b_scale * (1.05 - 0.7 * ramp)])
            val = eval_theta(th)
            if val < best_seed_e:
                best_seed_e, best_seed = val, th

    opt_theta, _, qaoa_trace_scaled = _nelder_mead(eval_theta, best_seed, step=0.16, max_evals=130)
    gammas = opt_theta[:p] / e_std
    betas = opt_theta[p:]
    qaoa_trace = [x * e_std for x in qaoa_trace_scaled]

    psi, probs, exp_energy, layers = run_circuit(n, diag, gammas, betas, record_layers=True)

    rng = np.random.default_rng(seed)
    sampled_idx = rng.choice(1 << n, size=shots, p=probs / np.sum(probs))
    counts = np.bincount(sampled_idx, minlength=1 << n)
    nonzero = np.flatnonzero(counts)
    best_shot_idx = int(nonzero[np.argmin(diag[nonzero])])
    best_shot_bits = [(best_shot_idx >> (n - 1 - k)) & 1 for k in range(n)]

    top_k = min(8, 1 << n)
    top_indices = np.argsort(probs)[::-1][:top_k]
    spectrum = []
    for idx in top_indices:
        idx = int(idx)
        bits = [(idx >> (n - 1 - k)) & 1 for k in range(n)]
        spectrum.append({
            "ket": "".join(str(b) for b in bits),
            "bits": bits,
            "prob": round(float(probs[idx]), 5),
            "phase": round(float(np.angle(psi[idx])), 4),
            "energy": round(float(diag[idx]), 4),
            "shots": int(counts[idx]),
            "is_optimal": bool(diag[idx] <= e_min + 1e-6),
        })

    g_idx, g_e, g_trace = _classical_greedy(n, diag)
    sa_idx, sa_e, sa_trace = _simulated_annealing(n, diag, rng)
    greedy_bits = [(g_idx >> (n - 1 - k)) & 1 for k in range(n)]
    sa_bits = [(sa_idx >> (n - 1 - k)) & 1 for k in range(n)]
    opt_bits = [(opt_idx >> (n - 1 - k)) & 1 for k in range(n)]

    approx_ratio = max(0.0, min(1.0, (e_max - exp_energy) / max(e_max - e_min, 1e-9)))

    return {
        "n_qubits": n,
        "p_layers": p,
        "shots": shots,
        "gammas": [round(float(x), 4) for x in gammas],
        "betas": [round(float(x), 4) for x in betas],
        "expected_energy": round(float(exp_energy), 4),
        "best_shot_energy": round(float(diag[best_shot_idx]), 4),
        "ground_energy": round(float(e_min), 4),
        "approx_ratio": round(float(approx_ratio), 4),
        "p_optimal_mass": round(float(np.sum(probs[diag <= e_min + 1e-6])), 4),
        "layers": layers,
        "spectrum": spectrum,
        "qaoa_trace": [round(x, 4) for x in qaoa_trace],
        "shot_grid": evaluate_grid_bits(best_shot_bits, nodes, edges),
        "optimal_grid": evaluate_grid_bits(opt_bits, nodes, edges),
        "classical": {
            "greedy": {"energy": round(g_e, 4), "trace": [round(x, 4) for x in g_trace], "grid": evaluate_grid_bits(greedy_bits, nodes, edges)},
            "annealing": {"energy": round(sa_e, 4), "trace": [round(x, 4) for x in sa_trace], "grid": evaluate_grid_bits(sa_bits, nodes, edges)},
        },
    }

# fieldwork

Five working prototypes for HackOut! tracks inside a single drafting desk:

1. **Finance (`burnline`)**: 400-path stochastic cash-flow runway & shock simulator (`models.sim_finance`).
2. **Biomedical (`vagal`)**: Live ECG/tachogram monitor, 0.10 Hz resonance breathing pacer, and Welch FFT HRV analyzer (`models.sim_biomedical`).
3. **Sustainability (`albedo`)**: Interactive 30x20 urban microclimate thermal PDE with solar shadow casting and wind streamlines (`models.sim_heat`).
4. **Lifestyle (`dayarc`)**: Borbely two-process sleep model combined with first-order caffeine pharmacokinetics on a 24h orbital dial (`models.sim_circadian`).
5. **Quantum (`phasecut`)**: Exact `2^n` NumPy QAOA statevector engine for storm microgrid islanding with 3D Bloch entanglement trails (`quantum_core.solve_microgrid`).

## Quickstart

Requires Python 3.10+ and NumPy.

```bash
python test_all.py
python app.py --open
```

Opens at `http://127.0.0.1:8742`.

## Submission note

Remember to disclose AI assistance used and ensure final code/designs comply
with the HackOut! build window rules (Jan 1 - Jan 31, 2027).

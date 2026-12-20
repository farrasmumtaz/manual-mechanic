# Phase T — Explainable Reinforcement Learning (XRL)

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `3502d4a` (Phase S, CI run `50662982927` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies (Python stdlib only), zero DB migrations, disabled by default (`XRL_ADVISORY_ENABLED=true` required), no Production/shared Supabase writes, no overwriting production ML artifacts, no physical control or real dispatch, stop after Phase T (do not start Phase U).

---

## 1. RL Feasibility Audit (T.1)

Real industrial offline RL is **not currently feasible** in ManualMechanic because real-world downtime, maintenance duration, procurement lead time, and cost trajectories are not uniformly persisted in `case_history`. Phase T therefore implements an explicitly labeled **simulation-based** tabular Q-learning research prototype — **not** offline RL on real historical trajectories.

---

## 2. Environment, Action Masking & Reward Design (T.2–T.6, T.8–T.9)

Added cohesive zero-new-dependency module: `ml/xrl.py`.

- **State space (36 bounded discrete states):** `(condition ∈ {0,1,2}, inventory ∈ {0,1,2}, order_pending ∈ {0,1}, workload ∈ {0,1})`.
- **Abstract actions:** `0: monitor_only`, `1: schedule_inspection`, `2: plan_maintenance`, `3: request_restock_plan`.
- **Deterministic masking (`eligible_actions`):** `plan_maintenance` requires `inventory > 0`; `request_restock_plan` requires `inventory < 2` and `order_pending == 0`. Applied identically to all baselines.
- **Provisional reward coefficients (`DEFAULT_REWARD_COEFFS`):** `healthy_bonus: +1.0`, `downtime_penalty: -8.0`, `degraded_penalty: -2.0`, `shortage_penalty: -4.0`, `procurement_cost: -2.0`, `inspection_cost: -0.6`, `maintenance_cost: -1.5`, `workload_cost: -0.5`.
- **Tabular Q-Learning:** seeded Q-table, `alpha=0.15`, `gamma=0.90`, `epsilon: 0.30 → 0.05`, explicit offline training only (never during API requests or startup).
- **Advisory API (`ml/app.py`):** `POST /xrl/advisory` returns `HTTP 404` unless `XRL_ADVISORY_ENABLED=true`.
- **Abstention codes:** `POLICY_UNAVAILABLE`, `INCOMPATIBLE_POLICY_VERSION`, `MISSING_STATE_FIELDS`, `INVALID_STATE`, `UNSUPPORTED_STATE`, `NO_ELIGIBLE_ACTIONS`.

---

## 3. Reproducible Held-Out Evaluation (T.12 — Synthetic Only)

Evaluated in `ml/tests/test_xrl.py` across 5 held-out seeds × 10 episodes = **50 episodes per baseline** (policy trained with `seed=42`, `episodes=400`, `179.37 ms`, artifact size `2,676 B`):

| Baseline | Mean Reward | Median Reward | Std Reward | Mean Downtime | Mean Shortages | Mean Proc. Cost | Violations | Avg Inf. (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **A. Random Eligible** | -83.612 | -76.6 | 43.382 | 4.88 | 5.00 | 6.32 | 0 | 0.00166 |
| **B. Heuristic** | -49.612 | **-40.7** | 40.599 | **1.56** | 3.96 | 9.32 | 0 | 0.00122 |
| **C. Tabular Q-Learning** | **-48.962** | -47.1 | **22.794** | 1.94 | **1.00** | 9.08 | 0 | 0.01246 |

---

## 4. Sensitivity Analysis (T.13 — 300 Training Episodes, 24 Eval Episodes)

| Scenario | B Heuristic Mean Reward | C Tabular Q Mean Reward | Violations |
|---|---:|---:|---:|
| `baseline` | **-47.717** | -76.450 | 0 |
| `downtime_2x` | **-60.383** | -99.708 | 0 |
| `slower_lead_time` | -63.650 | **-63.042** | 0 |

**Honest conclusion:** With fewer training episodes (`300`), the deterministic heuristic **outperforms** Tabular Q-learning in both `baseline` and `downtime_2x`. At `400` episodes Q-learning reduces reward variance and shortages in this toy simulator, but **does not** prove real-world maintenance improvement.

---

## 5. Verification, Rollback & Phase U Readiness

- **ML pytest (`test_xrl.py` + `test_explain.py`):** **12/12 passed** (`57.85 s`).
- **`frontend/` guard:** `git status --porcelain -- frontend/` and `git diff 3502d4a..HEAD -- frontend/` — **EMPTY**.
- **Rollback:** Unset `XRL_ADVISORY_ENABLED` (instant 404 off switch) or revert the Phase T commit on `phase-l-model-gateway`. Zero DB migrations, zero production ML artifact changes, zero frontend changes.
- **Phase U Readiness:** Phase T is closed and ready for review. **Do not start Phase U automatically.**

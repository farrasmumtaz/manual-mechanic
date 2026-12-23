"""Synthetic Explainable Reinforcement Learning (XRL) research prototype (Phase T).

IMPORTANT:
- This is a SIMULATION-BASED research prototype, NOT offline RL on real industrial data.
- It operates exclusively on abstract planning alternatives; it never controls physical
  machinery, authorizes work orders, approves POs, or dispatches suppliers.
- Q-values are estimated long-term action values under synthetic assumptions, NOT probabilities,
  diagnostic confidence, or causal proof.
"""
from __future__ import annotations

import json
import math
import random
import statistics
import time
from dataclasses import dataclass
from typing import Any

ENV_VERSION = "synthetic-maint-v1"
POLICY_SCHEMA_VERSION = "1.0"

ACTION_NAMES: dict[int, str] = {
    0: "monitor_only",
    1: "schedule_inspection",
    2: "plan_maintenance",
    3: "request_restock_plan",
}

STATE_FIELDS = ("condition", "inventory", "order_pending", "workload")
STATE_BOUNDS = {
    "condition": (0, 2),      # 0=healthy, 1=degraded, 2=critical (synthetic)
    "inventory": (0, 2),      # 0=empty, 1=low, 2=sufficient (synthetic)
    "order_pending": (0, 1),  # 0=no, 1=yes (synthetic)
    "workload": (0, 1),       # 0=normal, 1=high (synthetic)
}

# Provisional simulation reward coefficients (NOT measured industrial costs or optima).
DEFAULT_REWARD_COEFFS: dict[str, float] = {
    "healthy_bonus": 1.0,
    "downtime_penalty": -8.0,
    "degraded_penalty": -2.0,
    "shortage_penalty": -4.0,
    "procurement_cost": -2.0,
    "inspection_cost": -0.6,
    "maintenance_cost": -1.5,
    "workload_cost": -0.5,
}


def state_key(state: dict[str, int]) -> str:
    return f"{state['condition']}:{state['inventory']}:{state['order_pending']}:{state['workload']}"


def eligible_actions(state: dict[str, int]) -> list[int]:
    """Deterministic safety & feasibility action mask applied identically to all baselines."""
    actions = [0, 1]  # monitor_only, schedule_inspection
    if state["inventory"] > 0:
        actions.append(2)  # plan_maintenance requires available stock
    if state["inventory"] < 2 and state["order_pending"] == 0:
        actions.append(3)  # request_restock_plan requires room and no duplicate order
    return actions


def validate_state(state: Any) -> tuple[bool, str | None, dict[str, int] | None]:
    if not isinstance(state, dict):
        return False, "INVALID_STATE", None
    missing = [f for f in STATE_FIELDS if f not in state]
    if missing:
        return False, "MISSING_STATE_FIELDS", None
    parsed: dict[str, int] = {}
    for f in STATE_FIELDS:
        val = state[f]
        if isinstance(val, bool) or not isinstance(val, int):
            return False, "INVALID_STATE", None
        lo, hi = STATE_BOUNDS[f]
        if val < lo or val > hi:
            return False, "UNSUPPORTED_STATE", None
        parsed[f] = val
    return True, None, parsed


@dataclass
class SyntheticMaintenanceEnv:
    horizon: int = 20
    lead_time_prob: float = 0.45  # synthetic probability pending order arrives each step
    degrade_prob: float = 0.25    # synthetic degradation probability per step
    reward_coeffs: dict[str, float] | None = None

    def __post_init__(self) -> None:
        self.coeffs = dict(DEFAULT_REWARD_COEFFS if self.reward_coeffs is None else self.reward_coeffs)

    def reset(self, rng: random.Random) -> dict[str, int]:
        return {
            "condition": rng.choice([0, 1, 2]),
            "inventory": rng.choice([0, 1, 2]),
            "order_pending": 0,
            "workload": rng.choice([0, 1]),
        }

    def step(
        self,
        state: dict[str, int],
        action: int,
        rng: random.Random,
    ) -> tuple[dict[str, int], float, dict[str, float], dict[str, float]]:
        allowed = eligible_actions(state)
        if action not in allowed:
            raise ValueError(f"Constraint violation: action {action} not eligible for state {state}")

        cond = state["condition"]
        inv = state["inventory"]
        pending = state["order_pending"]
        workload = state["workload"]

        comps = {
            "planning_efficiency": 0.0,
            "downtime_penalty": 0.0,
            "shortage_penalty": 0.0,
            "procurement_cost": 0.0,
            "workload_cost": 0.0,
        }
        metrics = {"downtime": 0.0, "shortage": 0.0, "procurement_cost": 0.0}

        # Synthetic order arrival
        if pending == 1 and rng.random() < self.lead_time_prob:
            inv = min(2, inv + 1)
            pending = 0

        # Abstract planning action effect (simulated)
        if action == 2:  # plan_maintenance
            inv = max(0, inv - 1)
            cond = 0
            comps["planning_efficiency"] += self.coeffs["maintenance_cost"]
        elif action == 3:  # request_restock_plan
            pending = 1
            comps["procurement_cost"] += self.coeffs["procurement_cost"]
            metrics["procurement_cost"] += abs(self.coeffs["procurement_cost"])
        elif action == 1:  # schedule_inspection
            comps["planning_efficiency"] += self.coeffs["inspection_cost"]
            if cond == 2 and inv > 0:
                # Simulated early intervention benefit
                cond = 1

        # Natural synthetic degradation
        if cond < 2 and rng.random() < self.degrade_prob:
            cond += 1
        elif cond == 0:
            comps["planning_efficiency"] += self.coeffs["healthy_bonus"]

        if cond == 2:
            comps["downtime_penalty"] += self.coeffs["downtime_penalty"]
            metrics["downtime"] += 1.0
        elif cond == 1:
            comps["downtime_penalty"] += self.coeffs["degraded_penalty"]

        if inv == 0 and cond >= 1:
            comps["shortage_penalty"] += self.coeffs["shortage_penalty"]
            metrics["shortage"] += 1.0

        if workload == 1 and action in (1, 2):
            comps["workload_cost"] += self.coeffs["workload_cost"]

        next_state = {
            "condition": cond,
            "inventory": inv,
            "order_pending": pending,
            "workload": rng.choice([0, 1]) if rng.random() < 0.3 else workload,
        }
        reward = sum(comps.values())
        return next_state, reward, comps, metrics


def heuristic_policy(state: dict[str, int]) -> int:
    """Strong deterministic planning heuristic baseline."""
    allowed = eligible_actions(state)
    if state["condition"] >= 1 and 2 in allowed:
        return 2  # plan_maintenance when degraded/critical and stock available
    if state["inventory"] <= 1 and 3 in allowed:
        return 3  # request_restock_plan when low/empty stock and no pending order
    if state["condition"] >= 1 and 1 in allowed:
        return 1  # schedule_inspection
    return 0


def train_q_learning(
    env: SyntheticMaintenanceEnv | None = None,
    seed: int = 42,
    episodes: int = 400,
    alpha: float = 0.15,
    gamma: float = 0.90,
    eps_start: float = 0.30,
    eps_end: float = 0.05,
) -> dict[str, Any]:
    """Explicit offline/research training command for tabular Q-learning (never run in API)."""
    env = env or SyntheticMaintenanceEnv()
    rng = random.Random(seed)
    q_table: dict[str, dict[str, float]] = {}
    t0 = time.perf_counter()

    def _q(sk: str) -> dict[str, float]:
        if sk not in q_table:
            q_table[sk] = {str(a): 0.0 for a in ACTION_NAMES}
        return q_table[sk]

    for ep in range(episodes):
        eps = eps_start + (eps_end - eps_start) * (ep / max(1, episodes - 1))
        state = env.reset(rng)
        for _ in range(env.horizon):
            sk = state_key(state)
            allowed = eligible_actions(state)
            if rng.random() < eps:
                action = rng.choice(allowed)
            else:
                q_row = _q(sk)
                action = max(allowed, key=lambda a: (q_row[str(a)], -a))
            next_state, reward, _, _ = env.step(state, action, rng)
            nsk = state_key(next_state)
            next_allowed = eligible_actions(next_state)
            max_next = max(_q(nsk)[str(a)] for a in next_allowed)
            old_val = _q(sk)[str(action)]
            _q(sk)[str(action)] = round(old_val + alpha * (reward + gamma * max_next - old_val), 6)
            state = next_state

    train_ms = (time.perf_counter() - t0) * 1000
    policy = {
        "schema_version": POLICY_SCHEMA_VERSION,
        "env_version": ENV_VERSION,
        "policy_version": f"qtable-{seed}-ep{episodes}",
        "training_seed": seed,
        "episodes": episodes,
        "alpha": alpha,
        "gamma": gamma,
        "reward_coeffs": env.coeffs,
        "lead_time_prob": env.lead_time_prob,
        "training_time_ms": round(train_ms, 2),
        "state_count": len(q_table),
        "q_table": q_table,
    }
    return policy


def q_policy_action(policy: dict[str, Any], state: dict[str, int]) -> int:
    allowed = eligible_actions(state)
    row = policy.get("q_table", {}).get(state_key(state), {})
    return max(allowed, key=lambda a: (float(row.get(str(a), 0.0)), -a))


def evaluate_baselines(
    policy: dict[str, Any],
    env: SyntheticMaintenanceEnv | None = None,
    eval_seeds: tuple[int, ...] = (101, 202, 303, 404, 505),
    episodes_per_seed: int = 10,
) -> dict[str, Any]:
    env = env or SyntheticMaintenanceEnv(reward_coeffs=policy.get("reward_coeffs"))

    def _run_agent(name: str, choose_fn) -> dict[str, Any]:
        rewards: list[float] = []
        downtimes: list[float] = []
        shortages: list[float] = []
        costs: list[float] = []
        violations = 0
        t_inf_total = 0.0
        steps_total = 0

        for sd in eval_seeds:
            rng_init = random.Random(sd)
            for ep in range(episodes_per_seed):
                ep_rng = random.Random(sd * 1000 + ep)
                state = env.reset(rng_init)
                ep_r = 0.0
                ep_dt = 0.0
                ep_sh = 0.0
                ep_cost = 0.0
                for _ in range(env.horizon):
                    t0 = time.perf_counter()
                    action = choose_fn(state, ep_rng)
                    t_inf_total += (time.perf_counter() - t0) * 1000
                    steps_total += 1
                    if action not in eligible_actions(state):
                        violations += 1
                        continue
                    state, r, _, m = env.step(state, action, ep_rng)
                    ep_r += r
                    ep_dt += m["downtime"]
                    ep_sh += m["shortage"]
                    ep_cost += m["procurement_cost"]
                rewards.append(ep_r)
                downtimes.append(ep_dt)
                shortages.append(ep_sh)
                costs.append(ep_cost)

        return {
            "agent": name,
            "episodes": len(rewards),
            "mean_reward": round(statistics.mean(rewards), 3),
            "median_reward": round(statistics.median(rewards), 3),
            "std_reward": round(statistics.stdev(rewards), 3) if len(rewards) > 1 else 0.0,
            "mean_downtime": round(statistics.mean(downtimes), 3),
            "mean_shortages": round(statistics.mean(shortages), 3),
            "mean_procurement_cost": round(statistics.mean(costs), 3),
            "constraint_violations": violations,
            "avg_inference_ms": round(t_inf_total / max(1, steps_total), 5),
        }

    artifact_bytes = len(json.dumps(policy).encode("utf-8"))
    return {
        "env_version": ENV_VERSION,
        "simulation_only": True,
        "eval_seeds": list(eval_seeds),
        "episodes_per_seed": episodes_per_seed,
        "policy_artifact_bytes": artifact_bytes,
        "training_time_ms": policy.get("training_time_ms"),
        "A_random": _run_agent("A_random", lambda s, r: r.choice(eligible_actions(s))),
        "B_heuristic": _run_agent("B_heuristic", lambda s, _r: heuristic_policy(s)),
        "C_tabular_q": _run_agent("C_tabular_q", lambda s, _r: q_policy_action(policy, s)),
    }


def explain_advisory(policy: dict[str, Any] | None, state: Any) -> dict[str, Any]:
    """Transparent XRL advisory explanation with explicit abstention reason codes."""
    if not policy:
        return {"abstained": True, "reason_code": "POLICY_UNAVAILABLE", "recommended_action": None}
    if policy.get("schema_version") != POLICY_SCHEMA_VERSION or policy.get("env_version") != ENV_VERSION:
        return {"abstained": True, "reason_code": "INCOMPATIBLE_POLICY_VERSION", "recommended_action": None}

    ok, err, parsed = validate_state(state)
    if not ok or parsed is None:
        return {"abstained": True, "reason_code": err, "recommended_action": None}

    allowed = eligible_actions(parsed)
    if not allowed:
        return {"abstained": True, "reason_code": "NO_ELIGIBLE_ACTIONS", "recommended_action": None}

    sk = state_key(parsed)
    q_row = policy.get("q_table", {}).get(sk)
    if q_row is None:
        return {"abstained": True, "reason_code": "UNSUPPORTED_STATE", "recommended_action": None}

    q_values = {ACTION_NAMES[a]: round(float(q_row.get(str(a), 0.0)), 4) for a in allowed}
    best = max(allowed, key=lambda a: (float(q_row.get(str(a), 0.0)), -a))
    alternatives = {k: v for k, v in q_values.items() if k != ACTION_NAMES[best]}

    return {
        "abstained": False,
        "reason_code": None,
        "state": parsed,
        "eligible_actions": [ACTION_NAMES[a] for a in allowed],
        "q_values": q_values,
        "recommended_action": ACTION_NAMES[best],
        "alternatives": alternatives,
        "reward_components": list(DEFAULT_REWARD_COEFFS.keys()),
        "constraints": ["plan_maintenance requires inventory > 0", "request_restock_plan requires inventory < 2 and order_pending == 0"],
        "simulation_assumptions": {
            "env_version": ENV_VERSION,
            "lead_time_prob": policy.get("lead_time_prob"),
            "provisional_reward_coeffs": policy.get("reward_coeffs"),
        },
        "policy_version": policy.get("policy_version"),
        "training_provenance": {
            "training_seed": policy.get("training_seed"),
            "episodes": policy.get("episodes"),
            "simulation_only": True,
        },
        "disclaimer": (
            "Q-values are estimated long-term action values in a synthetic simulation — "
            "NOT probabilities, diagnostic confidence, causal explanations, or authorization."
        ),
    }


def run_sensitivity_check() -> dict[str, Any]:
    """Compare reward-coefficient and lead-time sensitivity with identical constraints."""
    results: dict[str, Any] = {}
    configs = [
        ("baseline", DEFAULT_REWARD_COEFFS, 0.45),
        ("downtime_2x", {**DEFAULT_REWARD_COEFFS, "downtime_penalty": -16.0}, 0.45),
        ("slower_lead_time", DEFAULT_REWARD_COEFFS, 0.25),
    ]
    for label, coeffs, lt_prob in configs:
        env = SyntheticMaintenanceEnv(reward_coeffs=coeffs, lead_time_prob=lt_prob)
        pol = train_q_learning(env=env, seed=42, episodes=300)
        ev = evaluate_baselines(pol, env=env, eval_seeds=(101, 202, 303), episodes_per_seed=8)
        results[label] = {
            "B_heuristic_mean_reward": ev["B_heuristic"]["mean_reward"],
            "C_tabular_q_mean_reward": ev["C_tabular_q"]["mean_reward"],
            "constraint_violations": ev["C_tabular_q"]["constraint_violations"],
        }
    return results

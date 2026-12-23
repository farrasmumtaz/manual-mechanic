export type AdaptivePlanMode = 'llm' | 'sensor_based' | 'observation_based';

export type AdaptiveStepStatus = 'pending' | 'completed' | 'blocked' | 'skipped';

export interface AdaptivePlanStep {
  id: string;
  action: string;
  status: AdaptiveStepStatus;
  reason?: string;
}

export interface AdaptivePlanRevision {
  at: number;
  trigger: string;
  detail: string;
  inserted_step_id?: string;
}

export type AdaptivePlanStatus =
  | 'active'
  | 'waiting_clarification'
  | 'waiting_approval'
  | 'escalated'
  | 'completed'
  | 'stopped_max_revisions'
  | 'failed';

export interface AdaptivePlan {
  version: 1;
  goal: string;
  mode: AdaptivePlanMode;
  status: AdaptivePlanStatus;
  steps: AdaptivePlanStep[];
  revisions: AdaptivePlanRevision[];
  max_revisions: number;
}

export interface AdaptiveObservation {
  tool?: string;
  error?: string;
  sensorValid?: boolean;
  requiresApproval?: boolean;
  escalated?: boolean;
  confidence?: number;
  conflictDetected?: boolean;
  at?: number;
}

const DEFAULT_MAX_REVISIONS = 5;

export function createInitialPlan(
  goal: string,
  mode: AdaptivePlanMode,
  maxRevisions = DEFAULT_MAX_REVISIONS,
): AdaptivePlan {
  const steps: AdaptivePlanStep[] =
    mode === 'observation_based'
      ? [
          { id: 'gather_context', action: 'search_manual_and_history', status: 'pending' },
          { id: 'assess_evidence', action: 'analyze_evidence', status: 'pending' },
          { id: 'clarify_or_recommend', action: 'clarify_or_recommend', status: 'pending' },
        ]
      : [
          { id: 'read_sensors', action: 'get_sensor_data', status: 'pending' },
          { id: 'validate_sensors', action: 'check_sensor_validity', status: 'pending' },
          { id: 'diagnose', action: 'detect_and_classify', status: 'pending' },
          { id: 'evidence_lookup', action: 'search_manual_and_history', status: 'pending' },
          { id: 'decide_action', action: 'decide_or_escalate', status: 'pending' },
        ];

  return {
    version: 1,
    goal: goal.slice(0, 300),
    mode,
    status: 'active',
    steps,
    revisions: [],
    max_revisions: Math.max(1, maxRevisions),
  };
}

function addStepOnce(plan: AdaptivePlan, step: AdaptivePlanStep): string | undefined {
  if (plan.steps.some((s) => s.id === step.id)) return undefined;
  plan.steps.push(step);
  return step.id;
}

export function revisePlanOnObservation(
  plan: AdaptivePlan,
  obs: AdaptiveObservation,
): AdaptivePlan {
  const next: AdaptivePlan = {
    ...plan,
    steps: plan.steps.map((s) => ({ ...s })),
    revisions: plan.revisions.map((r) => ({ ...r })),
  };
  const at = obs.at ?? Date.now();

  const markStep = (id: string, status: AdaptiveStepStatus, reason?: string) => {
    const target = next.steps.find((s) => s.id === id);
    if (target) {
      target.status = status;
      if (reason) target.reason = reason.slice(0, 200);
    }
  };

  if (obs.tool === 'get_sensor_data' && !obs.error) {
    markStep('read_sensors', 'completed');
  }
  if (obs.tool === 'check_sensor_validity' && !obs.error && obs.sensorValid !== false) {
    markStep('validate_sensors', 'completed');
  }
  if ((obs.tool === 'detect_anomaly' || obs.tool === 'classify_fault') && !obs.error) {
    markStep('diagnose', 'completed');
  }
  if ((obs.tool === 'search_manual' || obs.tool === 'search_history') && !obs.error) {
    markStep('evidence_lookup', 'completed');
  }

  const pushRevision = (trigger: string, detail: string, insertedStepId?: string) => {
    if (next.revisions.length >= next.max_revisions) {
      next.status = 'stopped_max_revisions';
      return false;
    }
    next.revisions.push({
      at,
      trigger,
      detail: detail.slice(0, 240),
      ...(insertedStepId ? { inserted_step_id: insertedStepId } : {}),
    });
    return true;
  };

  if (obs.sensorValid === false) {
    markStep('validate_sensors', 'blocked', 'Data sensor tidak valid');
    markStep('diagnose', 'skipped', 'Ditunda sampai sensor valid');
    const inserted = addStepOnce(next, {
      id: 'verify_sensor',
      action: 'verify_sensor_hardware',
      status: 'pending',
      reason: 'Validasi sensor gagal',
    });
    if (pushRevision('invalid_sensor', 'Diagnosis dihentikan karena pembacaan sensor tidak valid.', inserted)) {
      next.status = 'waiting_clarification';
    }
    return next;
  }

  if (obs.conflictDetected) {
    const inserted = addStepOnce(next, {
      id: 'clarify_evidence',
      action: 'request_technician_clarification',
      status: 'pending',
      reason: 'Konflik bukti terdeteksi',
    });
    if (pushRevision('evidence_conflict', 'Tindakan otomatis ditahan sampai konflik bukti diklarifikasi.', inserted)) {
      next.status = 'waiting_clarification';
    }
    return next;
  }

  if (obs.requiresApproval) {
    markStep('decide_action', 'blocked', 'Memerlukan persetujuan supervisor');
    const inserted = addStepOnce(next, {
      id: 'request_human_approval',
      action: 'supervisor_approval',
      status: 'pending',
      reason: 'Risiko tinggi atau guardrail aktif',
    });
    if (pushRevision('requires_approval', 'Tindakan ditahan menunggu persetujuan supervisor.', inserted)) {
      next.status = 'waiting_approval';
    }
    return next;
  }

  if (obs.escalated) {
    markStep('decide_action', 'completed', 'Dieskalasi ke teknisi senior');
    if (pushRevision('escalated', 'Kasus dieskalasi ke teknisi senior.')) {
      next.status = 'escalated';
    }
    return next;
  }

  if (obs.error) {
    const stepId = `recover_${obs.tool ?? 'step'}`;
    const inserted = addStepOnce(next, {
      id: stepId,
      action: 'recover_or_clarify',
      status: 'pending',
      reason: obs.error.slice(0, 200),
    });
    pushRevision('tool_error', obs.error, inserted);
    return next;
  }

  if (typeof obs.confidence === 'number') {
    if (obs.confidence < 0.5) {
      const inserted = addStepOnce(next, {
        id: 'escalate_low_confidence',
        action: 'escalate_to_senior',
        status: 'pending',
        reason: `Keyakinan rendah (${Math.round(obs.confidence * 100)}%)`,
      });
      if (pushRevision('low_confidence', `Keyakinan model ${Math.round(obs.confidence * 100)}% < 50%.`, inserted)) {
        next.status = 'escalated';
      }
    } else if (obs.confidence < 0.8 && next.status === 'active') {
      if (pushRevision('ambiguous_confidence', `Keyakinan model ${Math.round(obs.confidence * 100)}% memerlukan klarifikasi.`)) {
        next.status = 'waiting_clarification';
      }
    }
  }

  return next;
}

export function completePlan(plan: AdaptivePlan, finalStatus: AdaptivePlanStatus): AdaptivePlan {
  return {
    ...plan,
    status: finalStatus,
    steps: plan.steps.map((s) =>
      s.status === 'pending' && finalStatus === 'completed'
        ? { ...s, status: 'completed' }
        : { ...s },
    ),
    revisions: plan.revisions.map((r) => ({ ...r })),
  };
}

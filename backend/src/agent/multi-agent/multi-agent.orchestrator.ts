import { Injectable, Optional } from '@nestjs/common';
import { COMP_KEYS, FAULT_LABEL, FAULT_PART, FAULT_QUERY, now } from '../../domain';
import { ModelGatewayService } from '../../llm/model-gateway.service';
import { ToolsService } from '../../tools/tools.service';
import {
  createInitialPlan,
  revisePlanOnObservation,
  type AdaptivePlan,
} from '../adaptive-planner';
import { CaseStore } from '../case.store';
import { publicHit, QUESTIONS } from '../material';
import { analyzeEvidence, type EvidenceSummary } from '../evidence.analyzer';
import { retrieveSimilarCases, type CbrCaseRecord, type CbrResult } from '../cbr/cbr.engine';
import { InternalMessageDispatcher, type CommunicationSummary } from './message-bus';
import { runSpecialistLlmStep } from './specialist-runner';
import { collectScientificEvidence, type ScientificContext } from './scientific-evidence';
import {
  CONFLICT_CODES,
  discoverAuthorizedCapabilities,
  GAP_CODES,
  NEXT_ACTIONS,
  parseAndValidateStrategicProposal,
  type StrategicDecision,
  type StrategicTerminationStatus,
} from './strategic-decision';
import { AGENT_TOOL_ALLOWLIST, ScopedToolExecutor } from './tool-policy';
import type {
  AgentId,
  AgentTask,
  AgentTaskResult,
  CollaborationTraceEntry,
  MultiAgentInput,
  MultiAgentRunResult,
  TokenUsageSummary,
} from './types';

function makeTaskId(caseId: string, seq: number, agent: AgentId): string {
  return `${caseId}-T${String(seq).padStart(2, '0')}-${agent}`;
}

export const MAX_COLLABORATION_TRACE_ENTRIES = 50;
export const MAX_TRACE_SUMMARY_CHARS = 400;

function clampEntry(e: CollaborationTraceEntry): CollaborationTraceEntry {
  if (e.summary.length <= MAX_TRACE_SUMMARY_CHARS) return e;
  return { ...e, summary: `${e.summary.slice(0, MAX_TRACE_SUMMARY_CHARS - 3)}...` };
}

/**
 * Bounded retention for cases.state.multi_agent_trace.
 * Preserves critical audit/blocking entries first, then newest entries up to maxEntries.
 */
export function appendBoundedCollaborationTrace(
  existing: CollaborationTraceEntry[],
  incoming: CollaborationTraceEntry[],
  maxEntries = MAX_COLLABORATION_TRACE_ENTRIES,
): { entries: CollaborationTraceEntry[]; truncatedCount: number } {
  const combined = [...existing, ...incoming].map(clampEntry);
  if (combined.length <= maxEntries) {
    return { entries: combined, truncatedCount: 0 };
  }
  const isCritical = (e: CollaborationTraceEntry) =>
    e.status === 'blocked' || e.status === 'failed' || (e.blocking_reasons?.length ?? 0) > 0;
  const critical = combined.filter(isCritical);
  const nonCritical = combined.filter((e) => !isCritical(e));

  const keptCritical = critical.length >= maxEntries ? critical.slice(-maxEntries) : critical;
  const remainingSlots = Math.max(0, maxEntries - keptCritical.length);
  const keptNonCritical = remainingSlots > 0 ? nonCritical.slice(-remainingSlots) : [];

  const keptSet = new Set<CollaborationTraceEntry>([...keptCritical, ...keptNonCritical]);
  const entries = combined.filter((e) => keptSet.has(e));
  return { entries, truncatedCount: combined.length - entries.length };
}

@Injectable()
export class MultiAgentOrchestrator {
  private readonly caseLocks = new Map<string, Promise<void>>();

  constructor(
    private readonly tools: ToolsService,
    @Optional() private readonly gateway?: ModelGatewayService,
    @Optional() private readonly cases?: CaseStore,
  ) {}

  async run(input: MultiAgentInput): Promise<MultiAgentRunResult> {
    const runStart = Date.now();
    const mode = input.investigation_mode ?? 'sensor_based';
    const maxRevisions = input.max_revisions ?? 5;
    const previous = this.cases ? await this.cases.get(input.case_id) : null;
    if (previous && (previous.id !== input.case_id || previous.pump_id !== input.pump_id)) {
      throw new Error('Investigation case/asset scope mismatch.');
    }
    if (input.investigation_id && previous?.state?.investigation_id && input.investigation_id !== previous.state.investigation_id) {
      throw new Error('Investigation identity mismatch; resume must use the persisted investigation.');
    }
    // Selama bahaya aktif, tidak ada penasihat AI untuk mesin ini; pembacaan dan aturan server tetap berjalan.
    const danger = !!input.pump_id && typeof this.tools?.activeDanger === 'function' && await this.tools.activeDanger(input.pump_id);
    if (danger) input = { ...input, use_llm_planner: false, use_llm_specialists: false };
    const resuming = !!input.investigation_id && input.investigation_id === previous?.state?.investigation_id;
    const investigationId = input.investigation_id ?? `${input.case_id}-INV-${runStart}`;
    const bus = new InternalMessageDispatcher(input.case_id, investigationId);
    let msgSeq = 0;
    const sendMsg = (
      taskId: string,
      sender: AgentId,
      recipient: AgentId,
      type: Parameters<InternalMessageDispatcher['buildEnvelope']>[4],
      status: Parameters<InternalMessageDispatcher['buildEnvelope']>[5],
      payload: Record<string, any>,
      evidenceRefs: string[] = [],
    ) => {
      msgSeq += 1;
      bus.dispatch(bus.buildEnvelope(msgSeq, taskId, sender, recipient, type, status, payload, evidenceRefs));
    };
    const savedPlan: AdaptivePlan | undefined = resuming ? previous?.state?.adaptive_plan : undefined;
    let plan: AdaptivePlan = savedPlan && savedPlan.version === 1 && savedPlan.mode === mode && !input.replan
      ? structuredClone(savedPlan) : createInitialPlan(input.goal, mode, maxRevisions);
    if (resuming && input.clarified) plan = { ...plan, status: 'active' };

    const tasks: AgentTaskResult[] = [];
    const trace: CollaborationTraceEntry[] = [];
    const selectedAgents: AgentId[] = ['orchestrator'];
    const violations: string[] = [];
    // A resumed investigation appends new read/verification tasks without reusing completed task IDs.
    let taskSeq = resuming ? Math.max(0, ...(previous?.state?.multi_agent_trace ?? []).map(
      (entry: CollaborationTraceEntry) => Number(entry.task_id.match(/-T(\d+)-/)?.[1] ?? 0),
    )) : 0;
    let totalLlmCalls = 0;
    let totalTokens = 0;
    const llmCallsByAgent: Record<AgentId, number> = {
      orchestrator: 0,
      diagnosis: 0,
      maintenance: 0,
      procurement: 0,
      verification: 0,
    };
    const enableSpecialistsLlm =
      input.use_llm_specialists !== false &&
      Boolean(input.use_llm_planner || process.env.MULTI_AGENT_ENABLED === 'true');

    const recordTask = (task: AgentTask, res: AgentTaskResult, planRevision: number) => {
      if (res.structured_result?.llm_called) {
        llmCallsByAgent[res.assigned_agent] += 1;
        totalLlmCalls += 1;
        totalTokens += res.tokens?.total_tokens ?? 0;
      }
      const termState =
        res.status === 'completed'
          ? 'completed'
          : res.status === 'blocked'
            ? 'blocked'
            : res.status === 'failed'
              ? 'failed'
              : 'completed';
      bus.transitionTask(task.task_id, termState);
      sendMsg(
        task.task_id,
        res.assigned_agent,
        'orchestrator',
        res.status === 'failed' ? 'TASK_FAILED' : 'TASK_RESULT',
        termState,
        { status: res.status, blocking_reasons: res.blocking_reasons },
        res.evidence_refs,
      );
      if (res.assigned_agent === 'procurement' && res.structured_result?.triggers_maintenance_revision) {
        sendMsg(
          task.task_id,
          'procurement',
          'orchestrator',
          'PLAN_REVISION_REQUEST',
          termState,
          { reason: res.blocking_reasons.join(', ') || 'procurement_constraint' },
          res.evidence_refs,
        );
      }
      if (res.assigned_agent === 'verification' && res.structured_result?.has_conflict) {
        sendMsg(
          task.task_id,
          'verification',
          'orchestrator',
          'CONFLICT_DETECTED',
          termState,
          { blocking_reasons: res.blocking_reasons },
          res.evidence_refs,
        );
      }
      if (res.assigned_agent === 'verification' && res.status === 'needs_clarification') {
        sendMsg(
          task.task_id,
          'verification',
          'orchestrator',
          'CLARIFICATION_REQUEST',
          termState,
          { needs_clarification: true },
          res.evidence_refs,
        );
      }
      // Yang tersimpan dan keluar lewat API mengikuti aturan materi yang sama. Pemeriksaan di atas tetap memakai isi lengkapnya.
      const { scientific_context: _context, manual_hits: hits, ...rest } = res.structured_result;
      tasks.push({ ...res, structured_result: { ...rest, ...(hits ? { manual_hits: hits.map(publicHit) } : {}) } });
      trace.push({
        task_id: task.task_id,
        agent_id: res.assigned_agent,
        objective: task.objective,
        status: res.status,
        tools_invoked: res.tools_invoked,
        evidence_refs: res.evidence_refs,
        summary: res.summary,
        blocking_reasons: res.blocking_reasons,
        plan_revision: planRevision,
        provider: res.provider,
        model: res.model,
        latency_ms: res.latency_ms,
        tokens: res.tokens,
        timestamp: res.completed_at,
      });
    };

    const nextTask = (assigned: AgentId, objective: string, evidenceRefs: string[] = []): AgentTask => {
      taskSeq += 1;
      if (!selectedAgents.includes(assigned)) selectedAgents.push(assigned);
      const taskId = makeTaskId(input.case_id, taskSeq, assigned);
      bus.transitionTask(taskId, 'pending');
      bus.transitionTask(taskId, 'running');
      sendMsg(taskId, 'orchestrator', assigned, 'TASK_REQUEST', 'running', { objective: objective.slice(0, 200) }, evidenceRefs);
      return {
        case_id: input.case_id,
        task_id: taskId,
        requesting_agent: 'orchestrator',
        assigned_agent: assigned,
        objective,
        evidence_refs: evidenceRefs,
        created_at: now(),
      };
    };

    // Optional strategic hint / LLM-centric proposal via Model Gateway + Router (never authoritative for permissions/actions).
    const effectiveMode: 'multi_agent' | 'llm_centric' =
      input.execution_mode === 'llm_centric' || process.env.LLM_CENTRIC_ENABLED === 'true'
        ? 'llm_centric'
        : 'multi_agent';
    const strategicDecisions: StrategicDecision[] = [];
    // Resume only a clean, scoped scheduling decision; explicit replanning requests a new proposal.
    const savedDecision: StrategicDecision | undefined = resuming && !input.replan && savedPlan?.mode === mode
      && previous?.state?.execution_mode === effectiveMode ? previous.state.strategic_decisions?.slice(-1)[0] : undefined;
    if (effectiveMode === 'llm_centric' && savedDecision?.case_id === input.case_id
      && savedDecision.investigation_id === investigationId && savedDecision.rejected_proposals.length === 0) {
      const checked = parseAndValidateStrategicProposal(JSON.stringify(savedDecision), {
        decisionId: savedDecision.decision_id, investigationId, caseId: input.case_id, goal: input.goal,
        retrievedEvidenceRefs: ['EV-CASE'], selectedModel: savedDecision.selected_model, routingReasonCodes: savedDecision.routing_reason_codes,
      });
      if (checked.ok && checked.decision.rejected_proposals.length === 0) strategicDecisions.push(checked.decision);
    }
    let orchProvider: string | null = null;
    let orchModel: string | null = null;
    let orchRoutingCodes: string[] = [];
    let orchTokens: TokenUsageSummary | null = null;
    if (!danger && !strategicDecisions.length && (input.use_llm_planner || effectiveMode === 'llm_centric') && this.gateway?.enabled) {
      totalLlmCalls += 1;
      llmCallsByAgent.orchestrator += 1;
      try {
        const capList = discoverAuthorizedCapabilities({ investigationMode: mode })
          .map((c) => c.id)
          .join(', ');
        const specialistTools = Object.fromEntries(
          [...new Set(discoverAuthorizedCapabilities({ investigationMode: mode }).map(c => c.specialist))]
            .map(agent => [agent, AGENT_TOOL_ALLOWLIST[agent]]),
        );
        const retrievedEvidenceRefs = ['EV-CASE'];
        const orchReq = {
          systemInstruction:
            effectiveMode === 'llm_centric'
              ? `You are the ManualMechanic Strategic Orchestrator. Return ONLY a JSON object with fields: decision_type, selected_specialists, selected_tools, used_evidence_refs, proposed_hypotheses, missing_evidence, conflicting_evidence, proposed_next_action, clarification_request, termination_status. Every value must be an identifier from the lists below; sentences are discarded. proposed_hypotheses: ${COMP_KEYS.join(', ')}. missing_evidence: ${GAP_CODES.join(', ')}. conflicting_evidence: ${CONFLICT_CODES.join(', ')}. proposed_next_action: ${NEXT_ACTIONS.join(', ')}. clarification_request: one key of ${JSON.stringify(QUESTIONS)}. Capability labels (descriptive only, NOT tool names): ${capList}. selected_specialists must contain only keys from specialist_tools; selected_tools must contain only tool names listed for those specialists.\nspecialist_tools=${JSON.stringify(specialistTools)}\nretrieved_evidence_refs=${JSON.stringify(retrievedEvidenceRefs)}\nused_evidence_refs must be a subset of retrieved_evidence_refs (an empty array is allowed). Do not invent evidence references or claim checks have already run. Never request write tools, override verification, or expose private reasoning.`
              : 'You are the ManualMechanic Orchestrator planning assistant. Suggest a brief strategic focus only. Never approve actions, bypass verification, or invoke write tools.',
          messages: [
            {
              role: 'user' as const,
              text: `Case ${input.case_id} (${mode}): ${input.goal.slice(0, 300)}`,
            },
          ],
          temperature: 0,
        };
        const routedOrDirect =
          typeof (this.gateway as any).generateRouted === 'function'
            ? await this.gateway.generateRouted(orchReq, {
                task_type: 'orchestrator_plan',
                agent_role: 'orchestrator',
                complexity: mode === 'observation_based' ? 'balanced' : 'balanced',
              })
            : { response: await this.gateway.generate(orchReq), routing: null };
        const resp = routedOrDirect.response;
        orchProvider = resp.provider;
        orchModel = resp.model;
        orchRoutingCodes = routedOrDirect.routing?.reason_codes ?? [];
        if (resp.usage) {
          orchTokens = {
            prompt_tokens: resp.usage.inputTokens ?? undefined,
            completion_tokens: resp.usage.outputTokens ?? undefined,
            total_tokens: resp.usage.totalTokens ?? undefined,
          };
          totalTokens += resp.usage.totalTokens ?? 0;
        }
        if (effectiveMode === 'llm_centric') {
          const validated = parseAndValidateStrategicProposal(resp.text ?? '', {
            decisionId: `${investigationId}-D01`,
            investigationId,
            caseId: input.case_id,
            goal: input.goal,
            retrievedEvidenceRefs,
            selectedModel: orchModel,
            routingReasonCodes: orchRoutingCodes,
          });
          if (validated.ok) {
            strategicDecisions.push(validated.decision);
          } else {
            plan = revisePlanOnObservation(plan, {
              error: `Strategic proposal rejected: ${validated.code}`,
              at: Date.now(),
            });
          }
        }
      } catch {
        // Deterministic fallback keeps orchestration safe when LLM provider is unavailable.
        plan = revisePlanOnObservation(plan, {
          error: 'LLM planner unavailable; continuing deterministically.',
          at: Date.now(),
        });
      }
    }

    // Checkpoint scheduling before dispatch so interruption cannot silently replace an accepted choice.
    if (effectiveMode === 'llm_centric' && this.cases && previous) {
      await this.withCaseLock(input.case_id, async () => {
        const current = await this.cases!.get(input.case_id);
        if (!current || current.id !== input.case_id || current.pump_id !== input.pump_id
          || current.state?.investigation_id !== previous.state?.investigation_id) {
          throw new Error('Investigation changed before scheduling checkpoint.');
        }
        await this.cases!.save(input.case_id, this.cases!.trace(input.case_id, current.trace ?? []), current.status, {
          ...current.state, investigation_id: investigationId, execution_mode: effectiveMode,
          strategic_decisions: strategicDecisions, adaptive_plan: plan,
        }, { fault: current.fault, conf: current.confidence, risk: current.risk, summary: current.summary, mode: current.mode });
      });
    }

    // Explicit unauthorized tool test/guard verification hook (enforced server-side).
    if (input.requested_tool_override) {
      const ov = input.requested_tool_override;
      const ovExec = new ScopedToolExecutor(this.tools, {
        caseId: input.case_id,
        pumpId: input.pump_id,
        agentId: ov.agent,
      });
      const ovRes = await ovExec.execute(ov.tool, ov.args ?? {});
      violations.push(...ovExec.violations);
      if (!ovRes.ok) {
        const t = nextTask(ov.agent, `Attempt restricted tool ${ov.tool}`);
        recordTask(
          t,
          {
            case_id: input.case_id,
            task_id: t.task_id,
            requesting_agent: 'orchestrator',
            assigned_agent: ov.agent,
            status: 'blocked',
            summary: `Server-side policy blocked tool '${ov.tool}' for ${ov.agent}.`,
            structured_result: { code: ovRes.code, error: ovRes.error },
            evidence_refs: [],
            blocking_reasons: [ovRes.code ?? 'UNAUTHORIZED_TOOL'],
            tools_invoked: ovExec.invoked,
            provider: orchProvider,
            model: orchModel,
            latency_ms: 0,
            tokens: orchTokens,
            started_at: now(),
            completed_at: now(),
          },
          plan.revisions.length,
        );
      }
    }

    // 1. Diagnosis Agent
    const diagTask = nextTask('diagnosis', 'Validate evidence source and assess fault condition');
    const diagRes = await this.runDiagnosisAgent(diagTask, input, enableSpecialistsLlm);
    violations.push(...(diagRes.structured_result.violations ?? []));
    plan = revisePlanOnObservation(plan, {
      tool: mode === 'observation_based' ? undefined : 'check_sensor_validity',
      sensorValid: diagRes.structured_result.sensor_valid,
      confidence: diagRes.structured_result.ml_confidence ?? undefined,
      at: Date.now(),
    });
    recordTask(diagTask, diagRes, plan.revisions.length);

    // Early adaptive termination on invalid or normal sensor readings.
    if (diagRes.status === 'blocked' && diagRes.structured_result.sensor_valid === false) {
      const summary = `Investigasi dihentikan pada tahap diagnosis: ${diagRes.summary}`;
      return this.finalize(input, investigationId, bus.summary(), mode, 'sensor_invalid', summary, selectedAgents, plan, null, [], null, tasks, trace, violations, totalLlmCalls, llmCallsByAgent, totalTokens, runStart, false, null, effectiveMode, strategicDecisions);
    }
    if (mode === 'sensor_based' && diagRes.structured_result.ml_label === 'normal' && !diagRes.structured_result.is_anomaly) {
      plan = { ...plan, status: 'completed' };
      const summary = 'Sensor valid dan tidak terdeteksi anomali. Tidak diperlukan pemeliharaan atau pengadaan.';
      return this.finalize(input, investigationId, bus.summary(), mode, 'normal', summary, selectedAgents, plan, diagRes.structured_result.evidence_summary ?? null, [], null, tasks, trace, violations, totalLlmCalls, llmCallsByAgent, totalTokens, runStart, false, null, effectiveMode, strategicDecisions);
    }

    // 2. Maintenance Agent
    const faultLabel = diagRes.structured_result.ml_label ?? 'unknown';
    const maintTask = nextTask(
      'maintenance',
      `Retrieve manuals, verified history, and component identity for ${faultLabel}`,
      diagRes.evidence_refs,
    );
    const maintRes = await this.runMaintenanceAgent(maintTask, input, faultLabel, enableSpecialistsLlm);
    violations.push(...(maintRes.structured_result.violations ?? []));
    plan = revisePlanOnObservation(plan, { tool: 'search_manual', at: Date.now() });
    recordTask(maintTask, maintRes, plan.revisions.length);

    const scientificContext: ScientificContext | undefined = maintRes.structured_result.scientific_context;
    const citations: string[] = [...(maintRes.structured_result.citations ?? []),
      ...(scientificContext?.evidence.map(e => e.hit.citation) ?? [])];
    const component = maintRes.structured_result.component ?? null;
    const manualHits = maintRes.structured_result.manual_hits ?? [];
    const historyCases = maintRes.structured_result.history_cases ?? [];

    // Phase R/U.1 closure: advisory CBR from explicit candidates OR persisted verified history returned by search_history.
    const derivedCbrCandidates: CbrCaseRecord[] =
      Array.isArray(input.cbr_candidates) && input.cbr_candidates.length > 0
        ? input.cbr_candidates
        : historyCases
            .filter((h: any) => Boolean(h?.verified) && !h?.demo_session_id === !input.is_demo)
            .map((h: any) => ({
              case_id: String(h.id ?? h.case_id ?? ''),
              pump_id: String(h.pump_id ?? input.pump_id),
              component_id: h.component_id ?? null,
              symptoms: h.symptoms ?? null,
              failure_mode: h.fault ?? null,
              root_cause: h.root_cause ?? null,
              maintenance_action: h.action ?? null,
              verified: true,
              outcome_status: h.outcome_status === 'unsuccessful' ? 'unsuccessful' : 'successful',
              is_demo: Boolean(h.demo_session_id),
              demo_session_id: h.demo_session_id ?? null,
              provenance: 'persisted_verified_history',
            }));

    const cbrEvidence: CbrResult | null =
      derivedCbrCandidates.length > 0
        ? retrieveSimilarCases(
            {
              case_id: input.case_id,
              pump_id: input.pump_id,
              component_id: component?.id ?? input.component_id ?? null,
              investigation_mode: mode,
              symptoms: [input.complaint, input.technician_observation, input.goal].filter(Boolean).join(' '),
              failure_mode: faultLabel !== 'unknown' ? faultLabel : null,
              is_demo: Boolean(input.is_demo),
            },
            derivedCbrCandidates,
          )
        : null;

    // 3. Build deterministic EvidenceSummary before procurement evaluation.
    const evidenceSummary: EvidenceSummary = analyzeEvidence({
      pumpId: input.pump_id,
      investigationMode: mode,
      sensorAvailability: mode === 'observation_based' ? 'unknown' : diagRes.structured_result.sensor_valid ? 'available' : 'invalid',
      mlExecutionStatus: mode === 'observation_based' ? 'skipped_observation_mode' : diagRes.structured_result.ml ? 'executed' : 'not_run',
      sensorValid: mode === 'observation_based' ? false : Boolean(diagRes.structured_result.sensor_valid),
      ml: diagRes.structured_result.ml ?? null,
      multipleFaults: diagRes.structured_result.multiple_faults ?? [],
      component,
      manualHits,
      historyCases,
      hasTechnicalVerification: Boolean(input.has_technical_verification),
      technicianText: [input.complaint, input.technician_observation].filter(Boolean).join(' '),
      clarified: Boolean(input.clarified),
    });

    if (evidenceSummary.has_significant_conflict) {
      plan = revisePlanOnObservation(plan, { conflictDetected: true, at: Date.now() });
    }

    // 4. Procurement Agent (adaptive: skipped if observation-only with no candidate part & no fault).
    let procRes: AgentTaskResult | null = null;
    const candidatePart =
      input.candidate_part_name ??
      (faultLabel !== 'unknown' && faultLabel !== 'normal' ? FAULT_PART[faultLabel] ?? null : null);

    const schedulingDecision = effectiveMode === 'llm_centric' ? strategicDecisions[strategicDecisions.length - 1] : undefined;
    const controlsSchedule = schedulingDecision && schedulingDecision.rejected_proposals.length === 0
      && ['delegate', 'propose_decision'].includes(schedulingDecision.decision_type);
    // Diagnosis and maintenance produce required evidence; verification can never be omitted.
    // Procurement is optional only under a clean proposal; its safety checks still run in verification.
    const selectProcurement = !controlsSchedule || schedulingDecision.selected_specialists.includes('procurement');
    if (selectProcurement && (candidatePart || input.component_id || component?.id)) {
      const procTask = nextTask(
        'procurement',
        `Evaluate stock, compatibility, supplier options, and readiness for ${candidatePart ?? 'component part'}`,
        [...diagRes.evidence_refs, ...maintRes.evidence_refs.filter(ref => !ref.startsWith('EV-SCI-'))],
      );
      procRes = await this.runProcurementAgent(procTask, input, candidatePart, component?.id ?? input.component_id ?? null, enableSpecialistsLlm);
      violations.push(...(procRes.structured_result.violations ?? []));
      recordTask(procTask, procRes, plan.revisions.length);

      // Adaptive plan revision when procurement reports stockout, incompatibility, or supplier change.
      if (procRes.structured_result.triggers_maintenance_revision) {
        plan = revisePlanOnObservation(plan, {
          error: `Procurement trigger: ${procRes.blocking_reasons.join('; ') || 'revision_needed'}`,
          at: Date.now(),
        });
        const revTask = nextTask(
          'maintenance',
          'Revise maintenance proposal with interim safe action due to procurement constraint',
          procRes.evidence_refs,
        );
        const revRes: AgentTaskResult = {
          case_id: input.case_id,
          task_id: revTask.task_id,
          requesting_agent: 'orchestrator',
          assigned_agent: 'maintenance',
          status: 'completed',
          summary: 'Rencana pemeliharaan direvisi: tambahkan tindakan pengamanan sementara sambil menunggu kesiapan suku cadang.',
          structured_result: {
            interim_action_added: true,
            trigger: procRes.blocking_reasons,
          },
          evidence_refs: procRes.evidence_refs,
          blocking_reasons: [],
          tools_invoked: [],
          provider: null,
          model: null,
          latency_ms: 0,
          tokens: null,
          started_at: now(),
          completed_at: now(),
        };
        recordTask(revTask, revRes, plan.revisions.length);
      }
    }

    // 5. Verification Agent (always runs when proceeding beyond early termination).
    const verTask = nextTask(
      'verification',
      'Verify evidence consistency, readiness, approval freshness, and isolation boundaries',
      [
        ...diagRes.evidence_refs,
        ...maintRes.evidence_refs,
        ...(procRes?.evidence_refs ?? []),
      ],
    );
    const verRes = await this.runVerificationAgent(
      verTask,
      { ...input, component_id: component?.id ?? input.component_id },
      evidenceSummary,
      procRes?.structured_result.readiness ?? null,
      enableSpecialistsLlm,
      scientificContext,
      maintRes.blocking_reasons.filter(reason => reason.startsWith('SCIENTIFIC_') || reason === 'UNSUPPORTED_SCIENTIFIC_CONCLUSION'),
    );
    violations.push(...(verRes.structured_result.violations ?? []));
    recordTask(verTask, verRes, plan.revisions.length);

    let finalStatus: MultiAgentRunResult['status'] = 'ready_for_human_approval';
    let requiresApproval = true;
    if (verRes.status === 'needs_clarification') {
      finalStatus = 'needs_clarification';
      plan = { ...plan, status: 'waiting_clarification' };
      requiresApproval = false;
    } else if (verRes.status === 'blocked') {
      finalStatus = 'blocked';
      plan = { ...plan, status: 'waiting_approval' };
    } else {
      plan = { ...plan, status: 'waiting_approval' };
    }

    const summary = `Multi-agent (${selectedAgents.join(' -> ')}) selesai dengan status '${finalStatus}'. ${verRes.summary}`;
    return this.finalize(
      input,
      investigationId,
      bus.summary(),
      mode,
      finalStatus,
      summary,
      selectedAgents,
      plan,
      evidenceSummary,
      citations,
      procRes?.structured_result.readiness ?? null,
      tasks,
      trace,
      violations,
      totalLlmCalls,
      llmCallsByAgent,
      totalTokens,
      runStart,
      requiresApproval,
      cbrEvidence,
      effectiveMode,
      strategicDecisions,
    );
  }

  private async runDiagnosisAgent(task: AgentTask, input: MultiAgentInput, enableLlm = false): Promise<AgentTaskResult> {
    const t0 = Date.now();
    const startedAt = now();
    const mode = input.investigation_mode ?? 'sensor_based';
    const exec = new ScopedToolExecutor(this.tools, {
      caseId: input.case_id,
      pumpId: input.pump_id,
      agentId: 'diagnosis',
    });

    if (mode === 'observation_based') {
      return {
        case_id: input.case_id,
        task_id: task.task_id,
        requesting_agent: task.requesting_agent,
        assigned_agent: 'diagnosis',
        status: 'completed',
        summary: 'Mode observasi: sensor, ML, dan SHAP dilewati (tidak ada nilai/confidence buatan).',
        structured_result: {
          investigation_mode: 'observation_based',
          sensor_valid: null,
          ml: null,
          ml_label: 'unknown',
          ml_confidence: null,
          is_anomaly: null,
          xai_status: 'not_applicable_observation_mode',
          violations: exec.violations,
        },
        evidence_refs: ['EV-TECH'],
        blocking_reasons: [],
        tools_invoked: exec.invoked,
        provider: null,
        model: null,
        latency_ms: Date.now() - t0,
        tokens: null,
        started_at: startedAt,
        completed_at: now(),
      };
    }

    const validity = await exec.execute('check_sensor_validity', { pump_id: input.pump_id });
    const sensorValid = Boolean(validity.ok && validity.data?.valid !== false);
    if (!sensorValid) {
      return {
        case_id: input.case_id,
        task_id: task.task_id,
        requesting_agent: task.requesting_agent,
        assigned_agent: 'diagnosis',
        status: 'blocked',
        summary: `Sensor tidak valid (${(validity.data?.suspect_sensors ?? []).join(', ') || validity.error || 'unknown'}).`,
        structured_result: {
          sensor_valid: false,
          suspect_sensors: validity.data?.suspect_sensors ?? [],
          ml: null,
          violations: exec.violations,
        },
        evidence_refs: ['EV-SENSOR'],
        blocking_reasons: ['SENSOR_INVALID'],
        tools_invoked: exec.invoked,
        provider: null,
        model: null,
        latency_ms: Date.now() - t0,
        tokens: null,
        started_at: startedAt,
        completed_at: now(),
      };
    }

    const anom = await exec.execute('detect_anomaly', { pump_id: input.pump_id });
    const cls = await exec.execute('classify_fault', { pump_id: input.pump_id });
    const probs: Record<string, number> = cls.data?.probs ?? {};
    const top = Object.entries(probs).sort((a, b) => b[1] - a[1])[0];
    const mlLabel = cls.data?.fault ?? top?.[0] ?? 'unknown';
    const mlConfidence = typeof cls.data?.confidence === 'number' ? cls.data.confidence : (top?.[1] ?? 0);
    const isAnomaly = Boolean(anom.data?.is_anomaly);

    // Use XAI only when pre-bound to this exact case/sensor snapshot (never recompute with newer readings, never causal).
    const xaiMatchesSnapshot =
      Boolean(input.bound_xai?.explanations) &&
      (input.expected_sensor_ts == null || input.bound_xai?.sensor_ts === input.expected_sensor_ts);
    const xaiStatus = xaiMatchesSnapshot ? 'available_bound_non_causal' : 'unavailable';

    const llmOut = await runSpecialistLlmStep(this.gateway, {
      agentId: 'diagnosis',
      enabled: enableLlm,
      objective: task.objective,
      contextSummary: `mode=${mode}, fault=${mlLabel}, confidence=${mlConfidence}, is_anomaly=${isAnomaly}, xai=${xaiStatus}`,
      roleInstruction:
        'You are the Diagnosis Specialist. Interpret ML prediction and bound non-causal XAI, highlight missing evidence or clarification needs.',
    });

    return {
      case_id: input.case_id,
      task_id: task.task_id,
      requesting_agent: task.requesting_agent,
      assigned_agent: 'diagnosis',
      status: 'completed',
      summary: `Prediksi ML: ${FAULT_LABEL[mlLabel] ?? mlLabel} (confidence model ${(mlConfidence * 100).toFixed(0)}%, anomali=${isAnomaly ? 'ya' : 'tidak'}, XAI=${xaiStatus}).${llmOut.advisorySummary ? ` Advisory: ${llmOut.advisorySummary}` : ''}`,
      structured_result: {
        sensor_valid: true,
        is_anomaly: isAnomaly,
        ml_label: mlLabel,
        ml_confidence: mlConfidence,
        ml: { label: mlLabel, confidence: mlConfidence, is_anomaly: isAnomaly, probs, out_of_range: cls.data?.out_of_range ?? [] },
        multiple_faults: cls.data?.multiple_faults ?? [],
        xai_status: xaiStatus,
        xai_non_causal_notice: 'Atribusi fitur SHAP bukan bukti kausalitas fisik.',
        llm_called: llmOut.usedLlm,
        advisory_summary: llmOut.advisorySummary,
        llm_fallback_reason: llmOut.fallbackReason,
        violations: exec.violations,
      },
      evidence_refs: ['EV-SENSOR', 'EV-ML', ...(xaiMatchesSnapshot ? ['EV-XAI'] : [])],
      blocking_reasons: [],
      tools_invoked: exec.invoked,
      provider: llmOut.provider,
      model: llmOut.model,
      latency_ms: Date.now() - t0,
      tokens: llmOut.tokens,
      started_at: startedAt,
      completed_at: now(),
    };
  }

  private async runMaintenanceAgent(task: AgentTask, input: MultiAgentInput, faultLabel: string, enableLlm = false): Promise<AgentTaskResult> {
    const t0 = Date.now();
    const startedAt = now();
    const exec = new ScopedToolExecutor(this.tools, {
      caseId: input.case_id,
      pumpId: input.pump_id,
      agentId: 'maintenance',
    });

    const query = FAULT_QUERY[faultLabel] ?? input.complaint ?? input.goal;
    const manualRes = await exec.execute('search_manual', {
      query,
      ...(input.execution_mode === 'llm_centric' ? { scientific_query: `${faultLabel} ${input.goal}`.slice(0, 300) } : {}),
      k: 3,
      pump_id: input.pump_id,
      ...(input.component_id ? { component_id: input.component_id } : {}),
    });
    const histRes = await exec.execute('search_history', {
      pump_id: input.pump_id,
      ...(faultLabel !== 'unknown' ? { fault: faultLabel } : {}),
      query,
    });
    const compRes = await exec.execute('list_asset_components', { pump_id: input.pump_id });

    const manualHits: any[] = (manualRes.data?.results ?? []).filter((hit: { kind?: string; scientific?: unknown }) => hit?.kind !== 'scientific' && !hit?.scientific);
    const scientific = input.execution_mode === 'llm_centric'
      ? collectScientificEvidence(manualRes.data?.scientific_results, input.case_id) : { evidence: [], errors: [] };
    const scientificContext: ScientificContext | undefined = input.execution_mode === 'llm_centric' && manualRes.data?.scientific_results !== undefined
      ? { caseId: input.case_id, evidence: scientific.evidence } : undefined;
    const historyCases: any[] = histRes.data?.cases ?? [];
    const components: any[] = compRes.data?.components ?? [];
    const component = input.component_id
      ? components.find((c) => c.id === input.component_id) ?? null
      : components[0] ?? null;

    const citations = Array.from(
      new Set(manualHits.map((h) => h?.citation).filter((c): c is string => typeof c === 'string' && c.length > 0)),
    );
    const blocking: string[] = [];
    if (!component || component.identity_status !== 'verified') {
      blocking.push('COMPONENT_IDENTITY_UNVERIFIED');
    }
    if (citations.length === 0) {
      blocking.push('NO_APPLICABLE_MANUAL');
    }
    if (scientific.errors.length) blocking.push('SCIENTIFIC_EVIDENCE_INVALID');
    if (scientificContext && !manualHits.some(hit => hit.scope === 'specific')) {
      blocking.push('SCIENTIFIC_RESEARCH_NOT_ASSET_MANUAL');
    }

    const llmOut = await runSpecialistLlmStep(this.gateway, {
      agentId: 'maintenance',
      enabled: enableLlm,
      objective: task.objective,
      contextSummary: `fault=${faultLabel}, citations=${citations.length}, history=${historyCases.length}, blocking=${blocking.join(',') || 'none'}`,
      roleInstruction:
        'You are the Maintenance Specialist. Assess evidence sufficiency, propose grounded maintenance options, and flag missing technical verification.',
      scientificContext,
    });
    if (llmOut.scientificValidationErrors?.length) blocking.push('UNSUPPORTED_SCIENTIFIC_CONCLUSION');

    return {
      case_id: input.case_id,
      task_id: task.task_id,
      requesting_agent: task.requesting_agent,
      assigned_agent: 'maintenance',
      status: blocking.length ? 'blocked' : 'completed',
      summary: `${citations.length} sitasi manual, ${historyCases.length} riwayat terverifikasi${blocking.length ? ` (catatan: ${blocking.join(', ')})` : ''}.${llmOut.advisorySummary ? ` Advisory: ${llmOut.advisorySummary}` : ''}`,
      structured_result: {
        citations,
        manual_hits: manualHits,
        ...(scientificContext ? { scientific_context: scientificContext, scientific_claims: llmOut.scientificClaims ?? [] } : {}),
        ...(scientific.errors.length || llmOut.scientificValidationErrors?.length
          ? { scientific_validation_errors: [...scientific.errors, ...(llmOut.scientificValidationErrors ?? [])] } : {}),
        history_cases: historyCases,
        component,
        technical_verification_requested: blocking.includes('COMPONENT_IDENTITY_UNVERIFIED') || !input.has_technical_verification,
        llm_called: llmOut.usedLlm,
        advisory_summary: llmOut.advisorySummary,
        llm_fallback_reason: llmOut.fallbackReason,
        violations: exec.violations,
      },
      evidence_refs: [
        ...(citations.length ? ['EV-MANUAL'] : []),
        ...(historyCases.length ? ['EV-HISTORY'] : []),
        ...(component ? ['EV-COMPONENT'] : []),
        ...scientific.evidence.map(e => e.reference),
      ],
      blocking_reasons: blocking,
      tools_invoked: exec.invoked,
      provider: llmOut.provider,
      model: llmOut.model,
      latency_ms: Date.now() - t0,
      tokens: llmOut.tokens,
      started_at: startedAt,
      completed_at: now(),
    };
  }

  private async runProcurementAgent(
    task: AgentTask,
    input: MultiAgentInput,
    partName: string | null,
    componentId: string | null,
    enableLlm = false,
  ): Promise<AgentTaskResult> {
    const t0 = Date.now();
    const startedAt = now();
    const exec = new ScopedToolExecutor(this.tools, {
      caseId: input.case_id,
      pumpId: input.pump_id,
      agentId: 'procurement',
    });

    const inv = partName
      ? await exec.execute('check_inventory', {
          part_name: partName,
          required_qty: input.required_qty ?? 1,
          ...(componentId ? { component_id: componentId } : {}),
          case_id: input.case_id,
        })
      : { ok: false, data: null };

    const partId = inv.data?.part_id ?? null;
    if (partId) {
      await exec.execute('search_supplier_catalog', {
        spare_part_id: partId,
        required_qty: input.required_qty ?? 1,
        ...(componentId ? { component_id: componentId } : {}),
      });
    }

    const readiness = await exec.execute('check_procurement_readiness', {
      pump_id: input.pump_id,
      case_id: input.case_id,
      ...(componentId ? { component_id: componentId } : {}),
      ...(partId ? { spare_part_id: partId } : {}),
      required_qty: input.required_qty ?? 1,
    });

    const blocking: string[] = [];
    let triggersRevision = false;
    if (inv.data?.found && inv.data?.compatible === false) {
      blocking.push('PART_INCOMPATIBLE');
      triggersRevision = true;
    }
    if (inv.data?.found && inv.data?.available === false) {
      blocking.push('STOCK_INSUFFICIENT');
      triggersRevision = true;
    }
    if (readiness.data?.status === 'blocked') {
      const rBlockers: string[] = readiness.data.blockers ?? [];
      blocking.push(...rBlockers);
      if (rBlockers.some((b) => /supplier|stok|stock|lead|tidak cocok|incompat/i.test(b))) {
        triggersRevision = true;
      }
    }

    const llmOut = await runSpecialistLlmStep(this.gateway, {
      agentId: 'procurement',
      enabled: enableLlm,
      objective: task.objective,
      contextSummary: `part=${partName ?? 'unknown'}, readiness=${readiness.data?.status ?? 'unknown'}, blocking=${blocking.join(',') || 'none'}`,
      roleInstruction:
        'You are the Procurement Specialist. Summarize compatible spare-part options, blockers, and maintenance plan feedback without authorizing purchases.',
    });

    return {
      case_id: input.case_id,
      task_id: task.task_id,
      requesting_agent: task.requesting_agent,
      assigned_agent: 'procurement',
      status: blocking.length ? 'blocked' : 'completed',
      summary: `Status kesiapan pengadaan: ${readiness.data?.status ?? (blocking.length ? 'blocked' : 'unknown')}.${llmOut.advisorySummary ? ` Advisory: ${llmOut.advisorySummary}` : ''}`,
      structured_result: {
        inventory: inv.data ?? null,
        readiness: readiness.data ?? null,
        triggers_maintenance_revision: triggersRevision,
        llm_called: llmOut.usedLlm,
        advisory_summary: llmOut.advisorySummary,
        llm_fallback_reason: llmOut.fallbackReason,
        violations: exec.violations,
      },
      evidence_refs: ['EV-INVENTORY', 'EV-READINESS'],
      blocking_reasons: Array.from(new Set(blocking)),
      tools_invoked: exec.invoked,
      provider: llmOut.provider,
      model: llmOut.model,
      latency_ms: Date.now() - t0,
      tokens: llmOut.tokens,
      started_at: startedAt,
      completed_at: now(),
    };
  }

  private async runVerificationAgent(
    task: AgentTask,
    input: MultiAgentInput,
    evidenceSummary: EvidenceSummary,
    readiness: Record<string, any> | null,
    enableLlm = false,
    scientificContext?: ScientificContext,
    scientificBlocking: string[] = [],
  ): Promise<AgentTaskResult> {
    const t0 = Date.now();
    const startedAt = now();
    const exec = new ScopedToolExecutor(this.tools, {
      caseId: input.case_id,
      pumpId: input.pump_id,
      agentId: 'verification',
    });

    if (!readiness || !['blocked', 'stock_sufficient', 'ready_for_draft_po'].includes(readiness.status)) {
      const checked = await exec.execute('check_procurement_readiness', {
        pump_id: input.pump_id, case_id: input.case_id,
        ...(input.component_id ? { component_id: input.component_id } : {}),
        required_qty: input.required_qty ?? 1,
      });
      readiness = checked.ok && checked.data && ['blocked', 'stock_sufficient', 'ready_for_draft_po'].includes(checked.data.status)
        ? checked.data : { status: 'blocked', blockers: ['READINESS_UNAVAILABLE'] };
    }
    const blocking: string[] = [];
    const staleApproval =
      Boolean(input.approved_by) &&
      input.approved_evidence_assessed_at != null &&
      input.approved_evidence_assessed_at !== evidenceSummary.assessed_at;

    blocking.push(...scientificBlocking);
    if (staleApproval) blocking.push('STALE_APPROVAL');
    if (evidenceSummary.has_significant_conflict) blocking.push('EVIDENCE_CONFLICT');
    if (readiness?.status === 'blocked') blocking.push('PROCUREMENT_NOT_READY');

    let status: AgentTaskResult['status'] =
      evidenceSummary.has_significant_conflict || evidenceSummary.needs_clarification
        ? 'needs_clarification'
        : blocking.length > 0
          ? 'blocked'
          : 'completed';

    const llmOut = await runSpecialistLlmStep(this.gateway, {
      agentId: 'verification',
      enabled: enableLlm,
      objective: task.objective,
      contextSummary: `status=${status}, blocking=${blocking.join(',') || 'none'}, conflict=${evidenceSummary.has_significant_conflict}`,
      roleInstruction:
        'You are the Verification Specialist. Advise on inconsistencies, unsupported conclusions, or unresolved blockers. Deterministic validation remains authoritative.',
      scientificContext,
    });
    if (llmOut.scientificValidationErrors?.length) {
      blocking.push('UNSUPPORTED_SCIENTIFIC_CONCLUSION');
      if (status !== 'needs_clarification') status = 'blocked';
    }

    return {
      case_id: input.case_id,
      task_id: task.task_id,
      requesting_agent: task.requesting_agent,
      assigned_agent: 'verification',
      status,
      summary:
        (status === 'completed'
          ? 'Validasi deterministik lulus; menunggu otorisasi manusia sebelum tindakan tulis.'
          : status === 'needs_clarification'
            ? 'Diperlukan klarifikasi atau inspeksi tambahan karena konflik/kekurangan bukti.'
            : `Tindakan tertahan oleh validasi deterministik: ${blocking.join(', ')}.`) +
        (llmOut.advisorySummary ? ` Advisory: ${llmOut.advisorySummary}` : ''),
      structured_result: {
        stale_approval: staleApproval,
        has_conflict: evidenceSummary.has_significant_conflict,
        needs_clarification: evidenceSummary.needs_clarification,
        deterministic_authoritative: true,
        ...(scientificContext ? { scientific_claims: llmOut.scientificClaims ?? [],
          scientific_validation_errors: llmOut.scientificValidationErrors ?? [] } : {}),
        llm_called: llmOut.usedLlm,
        advisory_summary: llmOut.advisorySummary,
        llm_fallback_reason: llmOut.fallbackReason,
        violations: exec.violations,
      },
      evidence_refs: ['EV-ASSESSMENT', ...(readiness ? ['EV-READINESS'] : []),
        ...(scientificContext?.evidence.map(e => e.reference) ?? [])],
      blocking_reasons: blocking,
      tools_invoked: exec.invoked,
      provider: llmOut.provider,
      model: llmOut.model,
      latency_ms: Date.now() - t0,
      tokens: llmOut.tokens,
      started_at: startedAt,
      completed_at: now(),
    };
  }

  private async withCaseLock<T>(caseId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.caseLocks.get(caseId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const chained = prev.then(() => gate);
    this.caseLocks.set(caseId, chained);
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (this.caseLocks.get(caseId) === chained) this.caseLocks.delete(caseId);
    }
  }

  private async finalize(
    input: MultiAgentInput,
    investigationId: string,
    communicationSummary: CommunicationSummary,
    mode: 'sensor_based' | 'observation_based',
    status: MultiAgentRunResult['status'],
    summary: string,
    selectedAgents: AgentId[],
    plan: AdaptivePlan,
    evidenceSummary: EvidenceSummary | null,
    citations: string[],
    readiness: Record<string, any> | null,
    tasks: AgentTaskResult[],
    trace: CollaborationTraceEntry[],
    violations: string[],
    totalLlmCalls: number,
    llmCallsByAgent: Record<AgentId, number>,
    totalTokens: number,
    runStart: number,
    requiresApproval: boolean,
    cbrEvidence: CbrResult | null = null,
    executionMode: 'multi_agent' | 'llm_centric' = 'multi_agent',
    strategicDecisions: StrategicDecision[] = [],
  ): Promise<MultiAgentRunResult> {
    const exhausted = this.gateway?.budgetExhausted === true;
    if (exhausted) {
      status = 'blocked'; requiresApproval = true;
      summary = 'Evaluation provider attempt budget exhausted. Investigation is partial; no protected action is authorized.';
    }
    const terminationStatus: StrategicTerminationStatus = exhausted ? 'budget_exhausted' :
      status === 'normal'
        ? 'completed'
        : status === 'needs_clarification'
          ? 'needs_clarification'
          : status === 'ready_for_human_approval'
            ? 'awaiting_approval'
            : status === 'escalated'
              ? 'escalated'
              : status === 'blocked' || status === 'sensor_invalid'
                ? 'blocked_by_guardrail'
                : 'insufficient_evidence';
    if (this.cases && typeof this.cases.get === 'function') {
      await this.withCaseLock(input.case_id, async () => {
        try {
          const existing = await this.cases!.get(input.case_id);
          if (existing) {
            const prevTrace: CollaborationTraceEntry[] = Array.isArray(existing.state?.multi_agent_trace)
              ? existing.state.multi_agent_trace
              : [];
            const prevTruncated =
              typeof existing.state?.multi_agent_trace_truncated_count === 'number'
                ? existing.state.multi_agent_trace_truncated_count
                : 0;
            const bounded = appendBoundedCollaborationTrace(prevTrace, trace);
            const nextState = {
              ...(existing.state ?? {}),
              investigation_id: investigationId,
              execution_mode: executionMode,
              termination_status: terminationStatus,
              strategic_decisions: strategicDecisions.slice(-10),
              communication_summary: communicationSummary,
              adaptive_plan: plan,
              multi_agent_trace: bounded.entries,
              multi_agent_tasks: [...(existing.state?.investigation_id === investigationId ? existing.state?.multi_agent_tasks ?? [] : []), ...tasks].slice(-50),
              multi_agent_trace_truncated_count: prevTruncated + bounded.truncatedCount,
            };
            const t = this.cases!.trace(input.case_id, existing.trace ?? []);
            await this.cases!.save(input.case_id, t, existing.status, nextState, {
              fault: existing.fault, conf: existing.confidence, risk: existing.risk, summary: existing.summary, mode: existing.mode,
            });
          }
        } catch {
          // Non-fatal: collaboration trace remains in return payload even if store is mocked/read-only.
        }
      });
    }

    return {
      case_id: input.case_id,
      investigation_id: investigationId,
      pump_id: input.pump_id,
      communication_summary: communicationSummary,
      investigation_mode: mode,
      status,
      summary,
      selected_agents: selectedAgents,
      plan,
      evidence_summary: evidenceSummary,
      citations,
      procurement_readiness: readiness,
      ...(cbrEvidence ? { cbr_evidence: cbrEvidence } : {}),
      execution_mode: executionMode,
      ...(strategicDecisions.length ? { strategic_decisions: strategicDecisions } : {}),
      termination_status: terminationStatus,
      tasks,
      collaboration_trace: trace,
      guardrail_violations: violations,
      total_llm_calls: totalLlmCalls,
      llm_calls_by_agent: llmCallsByAgent,
      total_tokens: totalTokens,
      total_latency_ms: Date.now() - runStart,
      requires_human_approval: requiresApproval,
      authority_notice:
        'Validasi deterministik dan otorisasi manusia selalu menjadi otoritas akhir; keluaran LLM/multi-agent tidak dapat melewati guardrail.',
    };
  }
}

export type Role = 'teknisi' | 'supervisor' | 'owner';
export const canSupervise = (role: Role): boolean => role === 'owner' || role === 'supervisor';
export interface AuthUser { username: string; role: Role; name?: string | null }
export interface UserProfile extends AuthUser { name: string | null; email: string | null }
export interface SessionInfo { enabled: boolean; user: AuthUser | null; expiresAt?: number; absoluteExpiresAt?: number; serverTime?: number }

export interface Comp {
  level: number; severity: number; confidence: number; p_degraded: number; probs: Record<string, number>;
}
export interface PumpStatus {
  state: 'normal' | 'waspada' | 'kritis' | 'sensor' | 'tidak ada data' | 'ml_error';
  label?: string; confidence?: number; probs?: Record<string, number>; flags?: string[];
  suspect?: string[]; out_of_range?: string[]; components?: Record<string, Comp>; multiple_faults?: string[]; is_anomaly?: boolean; anomaly_score?: number; threshold?: number; error?: string;
  stale?: boolean; stale_reason?: string;
}
export interface Pump {
  is_demo?: boolean;
  id: string; name: string; location: string; model: string; criticality: string;
  status: PumpStatus; open_work_orders: number; open_case: string | null;
  /** Case whose danger report is still unresolved on this machine; it outranks any sensor reading. */
  danger_case?: string | null;
}
export interface Overview {
  pumps: Pump[]; auto: boolean; llm_available: boolean; llm_model: string | null; db: string; tick_seconds: number; simulator: boolean;
  scenario_controls_enabled?: boolean;
  ml: { ok: boolean; source?: string; trained_at?: string; error?: string };
  fault_labels: Record<string, string>;
}
export interface SensorMeta { key: string; name: string; unit: string }
export interface ReadingsResp {
  pump: Pump; sensors: SensorMeta[]; nominal: Record<string, number>;
  all_sensors?: SensorMeta[];
  latest_features?: Record<string, number> | null;
  nominal_features?: Record<string, number>;
  latest_ts?: number | null;
  readings: ({ ts: number } & Record<string, number>)[]; status: PumpStatus | null;
  components: Record<string, { name: string; levels: number[]; meaning: Record<string, string> }>;
}
export interface TraceItem {
  n: number; kind: 'reasoning' | 'tool' | 'decision' | 'action'; title: string; detail: string; tool: string | null; args?: Record<string, unknown> | null; result?: string; ts: number;
}
export interface EvidenceSummary {
  schema_version: string;
  assessed_at: number;
  diagnosis_status: 'blocked_sensor' | 'normal' | 'needs_clarification' | 'needs_human_review' | 'ready';
  needs_clarification: boolean;
  has_significant_conflict: boolean;
  ml_confidence: number | null;
  /** Absent on cases stored before the shared decision policy. */
  evidence_sufficiency?: 'sufficient' | 'insufficient' | 'conflicting';
  model_reliability?: 'experimental' | 'out_of_training_range' | 'not_used';
  action_authorization?: 'approval_required' | 'blocked';
  out_of_range?: string[];
  items: { id: string; kind: string; source: string; status: string; summary: string; reference?: string | null; heuristic?: boolean }[];
  gaps: { code: string; severity: 'info' | 'warning' | 'blocking'; affected_decision: string; message: string }[];
  conflicts: { code: string; severity: 'warning' | 'significant'; heuristic: boolean; evidence_ids: string[]; message: string }[];
}
export interface PreliminaryHypothesis {
  fault: string;
  label: string;
  status: 'unconfirmed';
  heuristic: true;
  evidence_ids: string[];
  rationale: string;
  limitation: string;
}
export interface AssessmentChange { code: 'fault' | 'recovered' | 'risk' | 'multiple_faults' | 'out_of_range' | 'low_confidence' | 'component' | 'action' | 'part'; from: string | null; to: string | null }
/** One saved check of the machine. The three times differ: sensor read, model run, decision made. */
export interface CaseAssessment {
  id: string; version: number; status: 'complete' | 'sensor_invalid' | 'stale' | 'unavailable'; fault: string | null; multiple_faults?: string[];
  reading_ts: number | null; /** Why this reading is not the condition now, by the clock of the server. */ stale_reason?: string | null; inferred_at: number | null; assessed_at: number; normal_basis?: 'simulation' | 'sensor' | null;
  /** What an explanation must match; absent on older checks. */
  provenance?: { model_fingerprint: string; background_fingerprint: string; explainer_version: string; snapshot_hash: string } | null;
}
export type ExplanationReason = 'observation_only' | 'no_assessment' | 'sensor_invalid' | 'stale' | 'not_assessed' | 'unverifiable' | 'snapshot_changed' | 'model_changed' | 'reference_changed' | 'explainer_changed' | 'service_unavailable' | 'check_failed';
interface SensorPart { observed: number; reference: number; contribution: number }
export interface SensorContribution { sensor_id: string; mean: SensorPart; std: SensorPart; contribution: number }
export interface ComponentExplanation {
  component: string; base_value: number; p_degraded: number;
  /** All sensors, largest influence first. */
  sensors: SensorContribution[];
  evaluation: { random_split_accuracy: number; chronological_accuracy: number | null; baseline_sensitivity: { same_top3: number } } | null;
}
/** Why the model gave its score for one saved check. Information only. */
export interface CaseExplanationResult {
  case_id: string; version: number | null; availability: 'available' | 'normal' | 'unavailable'; reason: ExplanationReason | null;
  confidence: number | null; shifted_by_complaint: boolean; components: ComponentExplanation[];
  background: { cycles: number; unstable_cycles: number; cycles_used_in_training: number } | null;
}
export interface CaseApproval {
  version: number | null; ready: boolean;
  hold: 'danger' | 'sensor_invalid' | 'stale' | 'unavailable' | 'recovered' | 'changed' | 'unversioned' | 'no_plan' | null;
  changes: AssessmentChange[];
}
export interface Case {
  id: string; pump_id: string | null; status: string; fault: string | null; confidence: number | null; risk: string | null;
  summary: string | null; created_at: number; mode: string;
  /** The summary was written by the AI, before the server composed every answer. */
  legacy_ai_text?: boolean;
  /** The machine part the case is tied to; only the single-case endpoint returns it. */
  component_id?: string | null;
  trace?: TraceItem[]; question?: string | null; plan?: { fault: string; confidence: number; risk: string; citation: string; citation_section?: string | null; advice?: string } | null; probs?: Record<string, number> | null;
  evidence_summary?: EvidenceSummary | null;
  investigation_mode?: 'sensor_based' | 'observation_based';
  sensor_availability?: 'available' | 'invalid' | 'unavailable' | 'unknown' | null;
  ml_execution_status?: 'executed' | 'skipped_observation_mode' | 'failed_service_unavailable' | 'not_run' | null;
  preliminary_hypotheses?: PreliminaryHypothesis[] | null;
  /** Whether the plan on screen can be approved; only while the case waits for approval. */
  approval?: CaseApproval | null;
  assessments?: CaseAssessment[];
  /** Set when an approval was held: nothing was carried out. */
  hold?: CaseApproval['hold']; message?: string;
  state?: { highest_observed_risk?: string | null; danger_active?: boolean; danger_inspection?: { root_cause: string; action: string; post_check_result: string; work_order: string } | null } | null;
}
export interface ProcurementReadiness {
  status: 'ready_for_draft_po' | 'stock_sufficient' | 'blocked';
  pump_id: string;
  component_id: string | null;
  part_id: string | null;
  required_qty: number;
  checks: { key: string; label: string; ok: boolean; detail: string }[];
  blockers: string[];
}
export interface CaseReport {
  schema_version: string;
  generated_at: number;
  environment: 'simulation' | 'production';
  case_id: string;
  status: string;
  status_label: string;
  markdown: string;
}
export interface LifecycleEvent {
  id: string;
  ts: number;
  type: string;
  label: string;
  source: string;
  reference?: string | null;
  detail?: string | null;
}
export interface WorkflowNextAction {
  code: string;
  label: string;
  actor_role: 'teknisi' | 'supervisor' | 'none';
  reason: string;
  target_route: string | null;
  advisory_only: true;
}
export interface MaintenanceOutcome {
  id: string;
  work_order_id: string | null;
  ts: number;
  root_cause: string;
  action: string;
  part_used: string | null;
  post_check_result: string | null;
  verified: boolean;
  verified_by: string | null;
  verified_at: number | null;
  rag_eligible: boolean;
  rag_eligibility_note: string;
}
export interface CaseContext {
  related: { id: string; status: string; fault: string | null; created_at: number }[];
  orders: WorkOrder[];
  recent_closed: WorkOrder[];
  preview: { title: string; priority: string; part: string | null; stock: number | null; inventory_found: boolean; skill: string; senior: boolean; existing_order: string | null; purchase_request?: 'will_create' | 'held' | null } | null;
  procurement_readiness?: ProcurementReadiness | null;
  lifecycle_timeline?: LifecycleEvent[];
  next_action?: WorkflowNextAction | null;
  outcomes?: MaintenanceOutcome[];
  simulation_reference?: SimulationReference | null;
}
export interface WorkOrder {
  id: string; pump_id: string; case_id: string; title: string; description: string; priority: string; status: string;
  technician: string | null; scheduled_at: string | null; part: string; created_at: number;
  technician_id?: string | null; assignment_reason?: string | null;
  can_complete?: boolean;
  /** A repair that must stop while the machine has an unresolved danger report. */
  danger_hold?: boolean;
  component_id?: string | null;
}
export interface AssignmentOptions {
  work_order_id: string; current_technician_id: string | null; status: string;
  requirements: { skill: string; senior: boolean }; reason: string | null;
  technicians: { id: string; name: string | null; skill: string | null; level: string | null; current: boolean; eligible: boolean; reason: string | null }[];
}
export interface AssignmentResult { scheduled: true; technician: string; technician_id: string; scheduled_at: string | null; duplicate?: boolean }
export interface ChatImage { mimeType: string; data: string }
export interface ActionSummary {
  case_id: string; status: string | null; checked_at: number; order_count: number;
  orders: { id: string; status: string | null; technician: string | null; scheduled_at: string | null; purchases: { id: string; part_name: string | null; qty: number | null; status: string | null }[] }[];
}
export interface ChatMsg { from: 'user' | 'agent'; text: string; case?: Case | null; caseId?: string; image?: ChatImage; imageName?: string; actionSummary?: ActionSummary | null; actionSummaryError?: string }
export interface InventoryItem { part_id: string; name: string; stock: number; location: string; min_stock: number; part_number?: string | null }
export interface Technician { id: string; name: string; skill: string; level: string; available: boolean }
export interface TeamAccount { username: string; name: string | null; role: Role; active: boolean }
export interface TeamData { technicians: (Technician & { user: TeamAccount | null })[]; accounts: TeamAccount[]; supervisors: TeamAccount[] }
export interface NewAccount { username: string; name: string; password: string }
export interface NewTechnician extends NewAccount { skill: string; level: string }
export interface PurchaseRequest { id: string; part_name: string; qty: number; reason: string; status: string; work_order_id?: string | null }
export interface Notification { id: number; ts: number; recipient: string; message: string; status: string; case_id?: string }
export interface Inbox { unread: number; approvalCount: number; approvals: { id: string; pump_id: string | null; summary: string | null }[]; notifications: (Notification & { read: boolean })[] }
export interface RecordsPage<T> { items: T[]; total: number; page: number; pageSize: number; counts?: Record<string, number> }
export interface WorkOrdersPage extends RecordsPage<WorkOrder> { technicians: { id: string; name: string }[]; units: string[] }
export interface LlmConnectionStatus { state: 'unconfigured' | 'unchecked' | 'ready' | 'error'; checkedAt: number | null; code: string | null; message: string }
export type TelegramCheck = 'sent' | 'unconfigured' | 'token' | 'chat' | 'blocked' | 'network';
export interface ServicesStatus { checkedAt: number; database: { ok: boolean }; ml: { ok: boolean }; llm: LlmConnectionStatus }

// ============================================================
// ManualMechanic v2 — 3D Components, Procurement & Demo Mode
// ============================================================
export type ComponentDisplayState = 'abu-abu' | 'hijau' | 'kuning' | 'merah';
export type ComponentDataQuality = 'fresh' | 'stale' | 'invalid' | 'missing';

export interface AssetComponentSummary {
  id: string;
  pump_id: string;
  pump_name: string | null;
  pump_model: string | null;
  pump_manufacturer: string | null;
  pump_configuration_code: string | null;
  pump_identity_source: string | null;
  is_demo: boolean;
  pump_location: string | null;
  component_key: string;
  position_code: string;
  component_role: string;
  ml_target: string | null;
  manufacturer: string | null;
  model: string | null;
  series: string | null;
  identity_source: string | null;
  identity_evidence?: IdentityEvidence | null;
  pump_identity_evidence?: IdentityEvidence | null;
  public_evidence?: IdentityEvidence | null;
  pump_public_evidence?: IdentityEvidence | null;
  identity_status: 'unknown' | 'pending' | 'verified' | 'simulated';
  name: string;
  installed_part_number: string | null;
  spec_summary: string | null;
  confirmed_part_number: string | null;
  display_state: ComponentDisplayState;
  status_icon: string;
  status_text: string;
  status_source: 'model' | 'rule' | 'technician' | 'unknown';
  fault_type: string;
  severity: number | null;
  severity_label: string;
  model_confidence: number | null;
  confidence_disclaimer: string;
  technician_confirmation: 'unconfirmed' | 'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm';
  data_quality: ComponentDataQuality;
  data_age_sec: number | null;
  last_checked_at: string | null;
}

export interface IdentityEvidence {
  kind: 'public_product' | 'installed_unit';
  document: string;
  revision: string | null;
  url: string | null;
  location: string;
  review: string;
  reviewer: string;
}

export interface CompatiblePart {
  id: string;
  spare_part_id: string;
  part_number: string;
  part_name: string | null;
  verification_status: 'pending' | 'verified' | 'rejected' | 'simulated' | 'provisional' | 'unverified';
  eligible: boolean;
  approved: boolean;
  source: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  spec: Record<string, unknown>;
}

export interface TechnicalVerification {
  id: string;
  case_id: string | null;
  pump_id: string;
  component_id: string;
  status: 'pending' | 'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm';
  severity_override: 'waspada' | 'kritis' | null;
  findings: string;
  confirmed_spare_part_id: string | null;
  confirmed_part_number: string | null;
  confirmed_part_name: string | null;
  required_qty: number;
  uncertainty_reason: string | null;
  verified_by: string;
  verified_role: string;
  created_at: string;
  updated_at?: string;
}

export type ManualProvenance = 'VERIFIED_OEM' | 'SIMULATION_REFERENCE' | 'GENERAL_KNOWLEDGE';
/** Manual acuan mesin simulasi. Bukan bukti diagnosis dan bukan identitas terpasang. */
export interface SimulationReference {
  provenance: 'SIMULATION_REFERENCE';
  product: { manufacturer: string; model: string; series: string };
  document: { title: string; manufacturer: string; document_number: string; revision: string; url: string };
  coverage_source: string;
  sections: { citation: string; heading: string; locator: string; text: string; score: number; location?: { section?: string; pdf_page?: number; printed_page?: string } }[];
}

export interface AssetComponentDetail extends AssetComponentSummary {
  representative_visual_notice: string;
  sensor_evidence: { timestamp: string; readings: Record<string, number>; nominal: Record<string, number> } | null;
  manual_references: {
    citation: string; heading: string; excerpt: string; score: number;
    scope: 'general' | 'specific';
    provenance?: ManualProvenance;
    document?: { manufacturer?: string; document_number?: string; revision?: string; url?: string };
    location?: { section?: string; pdf_page?: number; printed_page?: string };
  }[];
  simulation_reference?: SimulationReference | null;
  maintenance_history: { id: string; ts: string | null; fault: string | null; root_cause: string | null; action: string | null; part_used: string | null; verified: boolean }[];
  compatible_parts: CompatiblePart[];
  stock_availability: {
    part_id: string; part_number: string | null; name: string | null; location: string | null;
    physical_stock: number; reserved_stock: number; available_stock: number; min_stock: number;
  } | null;
  latest_verification: TechnicalVerification | null;
  allowed_actions: { id: string; label: string; allowed: boolean }[];
}

export interface InventoryCheckResult {
  found: boolean;
  part_id?: string;
  part_number?: string | null;
  name?: string | null;
  location?: string | null;
  min_stock?: number;
  stock?: number;
  physical_stock?: number;
  reserved_stock?: number;
  available_stock?: number;
  required_qty?: number;
  on_order_qty?: number;
  available?: boolean;
  sufficient?: boolean;
  low_stock_note?: string | null;
}

export interface ComparedOfferItem {
  offer_id: string;
  supplier_id: string;
  supplier_name: string;
  supplier_city: string;
  spare_part_id: string;
  part_number: string;
  required_qty: number;
  available_qty: number;
  sufficient_qty: boolean;
  expired: boolean;
  is_demo: boolean;
  currency: string;
  unit_price_idr: number;
  purchase_cost_idr: number;
  shipping_cost_idr: number;
  tax_idr: number;
  direct_total_idr: number;
  lead_time_days: number;
  estimated_wait_hours: number | null;
  estimated_downtime_loss_idr: number | null;
  estimated_total_idr: number;
  warranty_months: number | null;
  updated_at: string;
  valid_until: string;
  completeness_note: string;
}

export interface ProcurementComparisonResult {
  catalog_label: string;
  spare_part_id: string;
  part_name: string | null;
  part_number: string | null;
  deterministic: true;
  currency: string;
  required_qty: number;
  downtime_included: boolean;
  assumptions: string[];
  limitations: string[];
  recommended_offer_id: string | null;
  recommendation_basis: string;
  options: ComparedOfferItem[];
}

export interface PurchaseOrderLine {
  id: string;
  offer_id: string;
  spare_part_id: string;
  part_number: string;
  part_name: string;
  qty: number;
  received_qty: number;
  remaining_qty: number;
  unit_price_idr: number;
  line_total_idr: number;
  offer_valid_until: string;
  offer_updated_at: string;
}

export interface NotificationDelivery {
  id: string;
  entity_type: string;
  entity_id: string;
  channel: string;
  destination_label: string;
  payload_summary: string;
  status: 'queued' | 'sent' | 'failed' | 'simulated';
  attempts: number;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface AuditEvent {
  id: number;
  actor: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  version: number | null;
  changes: Record<string, unknown> | null;
  outcome: 'success' | 'denied' | 'failed';
  reason: string | null;
  created_at: string;
}

export interface NewSupplierOffer {
  spare_part_id: string;
  supplier_name: string;
  supplier_city: string;
  supplier_contact?: string;
  source: string;
  unit_price_idr: number;
  shipping_cost_idr: number;
  tax_rate_bps: number;
  available_qty: number;
  lead_time_days: number;
  warranty_months?: number;
  valid_until: string;
}

export interface SupplierOfferEntry extends Omit<NewSupplierOffer, 'warranty_months' | 'supplier_contact'> {
  id: string;
  supplier_contact: string;
  part_name: string;
  part_number: string;
  warranty_months: number | null;
  expired: boolean;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  case_id: string | null;
  work_order_id: string | null;
  pump_id: string;
  pump_name: string;
  component_id: string | null;
  verification_id: string | null;
  supplier_id: string;
  supplier_name: string;
  supplier_city: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'DISPATCHED' | 'REJECTED' | 'CANCELLED';
  version: number;
  snapshot_hash: string;
  currency: string;
  subtotal_idr: number;
  shipping_idr: number;
  tax_idr: number;
  total_idr: number;
  estimated_delivery_days: number;
  offer_source: string;
  recommendation_reason: string;
  is_demo: boolean;
  approved_by: string | null;
  approved_at: string | null;
  approved_version: number | null;
  dispatched_at: string | null;
  dispatch_status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  lines: PurchaseOrderLine[];
  approvals: { id: string; version: number; snapshot_hash: string; decision: string; actor: string; actor_role: string; note: string | null; created_at: string }[];
  receipts: { id: string; received_by: string; notes: string | null; received_at: string; lines: { id: string; po_line_id: string; spare_part_id: string; qty_received: number }[] }[];
  notifications?: NotificationDelivery[];
  audit_events?: AuditEvent[];
}

export type DemoScenario = 'normal_procurement' | 'stock_sufficient' | 'burst_hose' | 'invalid_sensor' | 'ambiguous_part' | 'offer_expired' | 'telegram_failure';

export interface DemoSessionInfo {
  id: string;
  scenario: DemoScenario;
  active_role: 'teknisi' | 'supervisor' | 'procurement';
  reset_count: number;
  remaining_resets: number;
  expires_at: string;
  labels: {
    sensor_data: string;
    supplier_catalog: string;
    transactions: string;
    telegram: string;
  };
  seeded?: { case_id: string; pump_id: string; component_id: string; scenario: DemoScenario };
}

/** GET /membership, see backend/src/membership/. */
export interface MembershipLimits { machines: number | null; aiSessions: number | null; manuals: number | null; workOrdersPerMonth: number | null; historyDays: number | null; exploded3d: boolean; procurement: boolean }
export interface MembershipPlan { id: 'free' | 'pro' | 'max' | 'enterprise'; name: string; monthlyIdr: number | null; yearlyIdr: number | null; limits: MembershipLimits }
export interface MembershipSummary {
  current: { plan: MembershipPlan['id']; phase: 'trial' | 'basic' | 'paid'; trialEndsOn: string | null; limits: MembershipLimits } | null;
  usage: { machines: number; workOrdersThisMonth: number; aiSessions: number | null };
  enforced: boolean;
  plans: MembershipPlan[];
  proExtraMachine: { monthlyIdr: number; yearlyIdr: number; maxMachines: number };
}

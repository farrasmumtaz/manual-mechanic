import type { Case, CaseContext, CaseExplanationResult, CaseReport, Overview, ReadingsResp, Role, WorkOrder, InventoryItem, Technician, PurchaseRequest, Notification, SessionInfo } from './types';
import type { UserProfile } from './types';
import type { TeamData, NewAccount, NewTechnician } from './types';
import type { Inbox, TelegramCheck } from './types';
import type { MembershipSummary } from './types';
import type { RecordsPage, WorkOrdersPage } from './types';
import type { ServicesStatus, LlmConnectionStatus, ChatImage, AssignmentOptions, AssignmentResult, ActionSummary } from './types';
import type {
  AssetComponentDetail,
  AssetComponentSummary,
  AuditEvent,
  DemoScenario,
  DemoSessionInfo,
  InventoryCheckResult,
  NewSupplierOffer,
  ProcurementComparisonResult,
  PurchaseOrder,
  SupplierOfferEntry,
  TechnicalVerification,
} from './types';
import { invalidateAfterMutation } from './mutationCache';
import { language, type Language } from './i18n/translate';

export const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';

let role: Role = 'teknisi';
export const setRole = (r: Role) => { role = r; };
let refreshPending: Promise<boolean> | null = null;
const authHeaders = { 'content-type': 'application/json', 'x-mm-client': 'web' };
export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); this.name = 'ApiError'; }
}

async function renewAccess(): Promise<boolean> {
  if (!refreshPending) {
    const renew = async () => {
      // Another tab may already have renewed the shared cookie while we waited for the lock.
      const session = await fetch(`${API}/auth/session`, { credentials: 'include', signal: AbortSignal.timeout(15000) });
      if (session.ok) { const value = await session.json() as SessionInfo; if (value.user) return true; }
      return (await fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include', headers: authHeaders, signal: AbortSignal.timeout(15000) })).ok;
    };
    refreshPending = (async () => navigator.locks ? await navigator.locks.request('manualmechanic-refresh', renew) : await renew())().catch(() => false).finally(() => { refreshPending = null; });
  }
  return refreshPending ? await refreshPending : false;
}

async function req<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  const timeout = new AbortController();
  const abort = () => timeout.abort();
  init?.signal?.addEventListener('abort', abort, { once: true });
  if (init?.signal?.aborted) timeout.abort();
  let timeoutMs = 15000;
  if (path === '/diagnose') timeoutMs = 45000;
  else if (path === '/danger-reports') timeoutMs = 20000; // someone in danger must not wait two minutes for "not sent"
  else if (init?.method === 'POST') timeoutMs = 130000;
  else if (path === '/overview' || path === '/services') timeoutMs = 45000;
  const timer = window.setTimeout(() => timeout.abort(), timeoutMs);
  try {
  const r = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'content-type': 'application/json', 'x-role': role, 'x-mm-client': 'web', ...(init?.headers || {}) },
    signal: timeout.signal,
  });
  const data: unknown = await r.json().catch(() => null);
  if (!r.ok) {
    const body = data && typeof data === 'object' ? data as Record<string, unknown> : {};
    const passwordCheckError = body.code === 'INVALID_PASSWORD';
    const protectedRequest = !passwordCheckError && (!path.startsWith('/auth/') || path === '/auth/activity');
    if (r.status === 401 && protectedRequest && retry && await renewAccess()) return req<T>(path, init, false);
    if (r.status === 401 && protectedRequest) window.dispatchEvent(new Event('session-expired'));
    throw new ApiError(r.status, String(body.detail || body.message || `Permintaan gagal (${r.status})`));
  }
  if (data === null) throw new Error('Respons server tidak valid');
  return data as T;
  } catch (error: unknown) {
    if (timeout.signal.aborted && !init?.signal?.aborted) throw new Error('Server belum merespons. Periksa status sebelum mengulangi tindakan.');
    if (error instanceof TypeError) throw new Error('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.');
    throw error;
  } finally { clearTimeout(timer); init?.signal?.removeEventListener('abort', abort); }
}
const post = async <T,>(path: string, body: unknown = {}): Promise<T> => {
  if (!navigator.onLine) throw new Error('Sedang offline. Tindakan belum dikirim. Sambungkan internet lalu coba lagi.');
  const value = await req<T>(path, { method: 'POST', body: JSON.stringify(body) });
  invalidateAfterMutation(path);
  return value;
};

/** Body of POST /chat, see backend/src/api/chat.dto.ts. */
interface ChatRequest {
  message: string;
  case_id: string | null;
  use_llm: boolean;
  history: { from: string; text: string }[];
  image?: ChatImage;
  language: Language;
}

/** Same values as DANGER_NOW in backend/src/agent/danger.ts. */
export type DangerNow = 'ada' | 'tidak_ada' | 'belum_yakin';
export type HazardKind = 'api_asap' | 'semburan' | 'injeksi' | 'selang' | 'berputar' | 'jepit' | 'akumulator' | 'tekanan' | 'listrik' | 'gerak_liar' | 'pengaman' | 'panas' | 'cedera' | 'tidak_yakin';
/** `recorded: null` means the server could not tell in time. */
interface DangerReportResult { reply: string; danger_report: { recorded: boolean | null; case_id: string | null; pump_id: string | null }[] }

export const api = {
  /** Body of POST /danger-reports, see backend/src/api/danger-report.dto.ts. */
  dangerReport: (body: { kind: HazardKind; pump_id: string | null; location: string; note: string }) => post<DangerReportResult>('/danger-reports', body),
  session: async (signal?: AbortSignal) => {
    const session = await req<SessionInfo>('/auth/session', { signal });
    if (session.enabled && !session.user && await renewAccess()) return req<SessionInfo>('/auth/session', { signal });
    return session;
  },
  login: (username: string, password: string) => post<SessionInfo>('/auth/login', { username, password }),
  logout: () => post('/auth/logout'),
  activity: () => post<{ expiresAt: number; absoluteExpiresAt: number; serverTime?: number }>('/auth/activity'),
  profile: (signal?: AbortSignal) => req<UserProfile>('/profile', { signal }),
  updateProfile: (body: { name: string; email: string; username: string }) => post<UserProfile>('/profile', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) => post('/profile/password', body),
  deleteAccount: (currentPassword: string) => post('/profile/delete', { currentPassword }),
  overview: (signal?: AbortSignal) => req<Overview>('/overview', { signal }),
  services: (signal?: AbortSignal) => req<ServicesStatus>('/services', { signal }),
  membership: (signal?: AbortSignal) => req<MembershipSummary>('/membership', { signal }),
  checkLlm: () => post<LlmConnectionStatus>('/services/llm/check'),
  checkTelegram: () => post<{ result: TelegramCheck }>('/services/telegram/check'),
  readings: (id: string, limit = 60, signal?: AbortSignal) => req<ReadingsResp>(`/pumps/${encodeURIComponent(id)}/readings?limit=${limit}`, { signal }),
  cases: (signal?: AbortSignal) => req<Case[]>('/cases', { signal }),
  casesPage: (query: URLSearchParams, signal?: AbortSignal) => req<RecordsPage<Case>>(`/records/cases?${query}`, { signal }),
  caseContext: (id: string, signal?: AbortSignal) => req<CaseContext>(`/cases/${encodeURIComponent(id)}/context`, { signal }),
  caseExplanation: (id: string, version: number, signal?: AbortSignal) => req<CaseExplanationResult>(`/cases/${encodeURIComponent(id)}/explanation?version=${version}`, { signal }),
  caseReport: (id: string, signal?: AbortSignal) => req<CaseReport>(`/cases/${encodeURIComponent(id)}/report`, { signal }),
  workOrdersPage: (query: URLSearchParams, signal?: AbortSignal) => req<WorkOrdersPage>(`/records/work-orders?${query}`, { signal }),
  getCase: (id: string, signal?: AbortSignal) => req<Case>(`/cases/${encodeURIComponent(id)}`, { signal }),
  /** The server refuses both calls below without the person's own answer to "Ada bahaya sekarang?". */
  diagnose: (
    pump_id: string,
    complaint: string,
    use_llm: boolean,
    danger_now: DangerNow,
    opts?: {
      investigation_mode?: 'auto' | 'sensor_based' | 'observation_based';
      observation?: { symptoms: string; component_id?: string; severity?: 'rendah' | 'sedang' | 'tinggi'; operating_condition?: string };
    },
  ) => post<Case>('/diagnose', { pump_id, complaint, use_llm, danger_now, ...opts }),
  chat: (message: string, case_id: string | null, use_llm: boolean, history: { from: string; text: string }[] = [], image?: ChatImage) => post<{ reply: string; case: Case | null; llm_error?: string; action_summary?: ActionSummary | null; action_summary_error?: string }>('/chat', { message, case_id, use_llm, history, image, language: language() } satisfies ChatRequest),
  answer: (id: string, text: string) => post<Case>(`/cases/${encodeURIComponent(id)}/answer`, { text }),
  approve: (id: string, plan: { version: number | null | undefined; danger_now: DangerNow }) => post<Case>(`/cases/${encodeURIComponent(id)}/approve`, plan),
  /** Asks for a new assessment of the machine. Without a version nothing can be carried out. */
  recheck: (id: string) => post<Case>(`/cases/${encodeURIComponent(id)}/approve`),
  requestReview: (pump_id: string, question: string) => post<{ work_order_id: string; notification: string | null }>('/review-requests', { pump_id, question }),
  reject: (id: string, note: string) => post<Case>(`/cases/${encodeURIComponent(id)}/reject`, { note }),
  triage: () => post<{ ranking: unknown[]; cases: { pump_id: string; case_id?: string | null; status?: string }[] }>('/triage'),
  workOrders: (signal?: AbortSignal) => req<WorkOrder[]>('/work-orders', { signal }),
  assignmentOptions: (id: string, signal?: AbortSignal) => req<AssignmentOptions>(`/work-orders/${encodeURIComponent(id)}/assignment`, { signal }),
  assignTechnician: (id: string, technician_id: string | null, expected_technician_id: string | null) => post<AssignmentResult>(`/work-orders/${encodeURIComponent(id)}/assign`, { technician_id, expected_technician_id }),
  complete: (id: string, root_cause: string, action: string, v2?: { part_used?: string; part_installed?: boolean; post_check_result?: string; verified_for_rag?: boolean }) =>
    post<{ ok?: boolean; pending_review?: boolean; message?: string }>(`/work-orders/${encodeURIComponent(id)}/complete`, { root_cause, action, ...v2 }),
  verifyCaseHistory: (id: string) => post<{ id: string; verified: boolean; note: string }>(`/case-history/${encodeURIComponent(id)}/verify`),
  inventory: (signal?: AbortSignal) => req<InventoryItem[]>('/inventory', { signal }),
  createPart: (data: InventoryItem) => post<InventoryItem>('/inventory', data),
  adjustStock: (id: string, data: { operationId: string; delta: number; expectedStock: number; reason: string }) => post(`/inventory/${encodeURIComponent(id)}/stock`, data),
  stockMovements: (id: string, signal?: AbortSignal) => req<{ id: string; delta: number; balance: number; reason: string; actor: string; createdAt: string }[]>(`/inventory/${encodeURIComponent(id)}/movements`, { signal }),
  technicians: (signal?: AbortSignal) => req<Technician[]>('/technicians', { signal }),
  team: (signal?: AbortSignal) => req<TeamData>('/technicians/manage', { signal }),
  createTechnician: (body: NewTechnician) => post('/technicians', body),
  createSupervisor: (body: NewAccount) => post('/technicians/supervisors', body),
  linkTechnician: (id: string, username: string) => post(`/technicians/${encodeURIComponent(id)}/account`, { username }),
  deactivateSupervisor: (username: string) => post(`/technicians/supervisors/${encodeURIComponent(username)}/deactivate`),
  purchases: (signal?: AbortSignal) => req<PurchaseRequest[]>('/purchase-requests', { signal }),
  notifications: (signal?: AbortSignal) => req<Notification[]>('/notifications', { signal }),
  inbox: (signal?: AbortSignal) => req<Inbox>('/inbox', { signal }),
  readInbox: (through: number) => post('/inbox/read', { through }),
  auto: (enabled: boolean) => post('/auto', { enabled }),
  scenarioStart: () => post('/scenario/start'),
  scenarioFault: (pump_id: string, fault: string, sudden: boolean) => post('/scenario/fault', { pump_id, fault, rate: sudden ? 0 : 0.06, severity: sudden ? 1 : 0 }),
  scenarioDropout: (pump_id: string, sensor: string | null) => post('/scenario/dropout', { pump_id, sensor }),
  scenarioReset: () => post('/scenario/reset'),
  mlMeta: () => req<unknown>('/ml/meta'),

  // v2 Components, Verification, Procurement & Isolated Demo Mode
  components: (pumpId: string, signal?: AbortSignal) => req<AssetComponentSummary[]>(`/components?pump_id=${encodeURIComponent(pumpId)}`, { signal }),
  componentDetail: (componentId: string, signal?: AbortSignal) => req<AssetComponentDetail>(`/components/${encodeURIComponent(componentId)}`, { signal }),
  saveHpuIdentity: (id: string, body: Record<string, string | boolean>) => post(`/pumps/${encodeURIComponent(id)}/identity`, body),
  saveComponentIdentity: (id: string | null, body: Record<string, string | boolean>) => post<AssetComponentSummary>(
    id ? `/components/${encodeURIComponent(id)}/identity` : '/components', body,
  ),
  reviewCompatibility: (componentId: string, body: { spare_part_id: string; source: string; decision: 'verified' | 'rejected'; review_note: string }) => post(
    `/components/${encodeURIComponent(componentId)}/compatibilities`, body,
  ),
  verifications: (params: { case_id?: string; component_id?: string } = {}, signal?: AbortSignal) => {
    const q = new URLSearchParams();
    if (params.case_id) q.set('case_id', params.case_id);
    if (params.component_id) q.set('component_id', params.component_id);
    return req<TechnicalVerification[]>(`/verifications${q.toString() ? `?${q}` : ''}`, { signal });
  },
  createVerification: (body: {
    case_id?: string; pump_id: string; component_id: string;
    status: 'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm';
    severity_override?: 'waspada' | 'kritis'; findings: string;
    confirmed_spare_part_id?: string; required_qty?: number; uncertainty_reason?: string;
  }) => post<TechnicalVerification>('/verifications', body),
  inventoryCheck: (part: string, qty = 1, signal?: AbortSignal) => req<InventoryCheckResult>(`/procurement/inventory-check?part=${encodeURIComponent(part)}&qty=${qty}`, { signal }),
  reserveStock: (body: { part_id: string; qty: number; component_id?: string; case_id?: string; work_order_id?: string }) => post('/procurement/reservations', body),
  compareProcurement: (body: {
    spare_part_id: string; component_id?: string; required_qty: number; downtime_cost_per_hour_idr?: number;
    operating_hours_per_day?: number; technician_wait_hours?: number; installation_hours?: number;
    assumption_label?: string; include_expired?: boolean;
  }) => post<ProcurementComparisonResult>('/procurement/compare', body),
  supplierOffers: (signal?: AbortSignal) => req<SupplierOfferEntry[]>('/procurement/offers', { signal }),
  createSupplierOffer: (body: NewSupplierOffer) => post<{ id: string }>('/procurement/offers', body),
  withdrawSupplierOffer: (id: string) => post<{ id: string }>(`/procurement/offers/${encodeURIComponent(id)}/withdraw`),
  purchaseOrders: (signal?: AbortSignal) => req<PurchaseOrder[]>('/procurement/purchase-orders', { signal }),
  purchaseOrder: (id: string, signal?: AbortSignal) => req<PurchaseOrder>(`/procurement/purchase-orders/${encodeURIComponent(id)}`, { signal }),
  draftPurchaseOrder: (body: {
    case_id?: string; work_order_id?: string; pump_id: string; component_id: string;
    verification_id: string; offer_id: string; qty: number; recommendation_reason: string; idempotency_key?: string;
  }) => post<PurchaseOrder>('/procurement/purchase-orders', body),
  updatePurchaseOrderDraft: (id: string, body: { offer_id?: string; qty?: number; recommendation_reason?: string }) =>
    post<PurchaseOrder & { approval_invalidated?: boolean }>(`/procurement/purchase-orders/${encodeURIComponent(id)}/update`, body),
  submitPurchaseOrder: (id: string) => post<PurchaseOrder>(`/procurement/purchase-orders/${encodeURIComponent(id)}/submit`),
  approvePurchaseOrder: (id: string, note?: string) => post<PurchaseOrder>(`/procurement/purchase-orders/${encodeURIComponent(id)}/approve`, { note }),
  rejectPurchaseOrder: (id: string, note: string) => post<PurchaseOrder>(`/procurement/purchase-orders/${encodeURIComponent(id)}/reject`, { note }),
  cancelPurchaseOrder: (id: string, note?: string) => post<PurchaseOrder>(`/procurement/purchase-orders/${encodeURIComponent(id)}/cancel`, { note }),
  dispatchPurchaseOrder: (id: string, idempotency_key?: string) => post<PurchaseOrder>(`/procurement/purchase-orders/${encodeURIComponent(id)}/dispatch`, { idempotency_key }),
  retryPoNotification: (id: string) => post(`/procurement/purchase-orders/${encodeURIComponent(id)}/retry-notification`),
  recordGoodsReceipt: (id: string, body: { po_line_id: string; qty_received: number; idempotency_key: string; notes?: string }) =>
    post(`/procurement/purchase-orders/${encodeURIComponent(id)}/receipts`, body),
  auditEvents: (params: { entity_type?: string; entity_id?: string } = {}, signal?: AbortSignal) => {
    const q = new URLSearchParams();
    if (params.entity_type) q.set('entity_type', params.entity_type);
    if (params.entity_id) q.set('entity_id', params.entity_id);
    return req<AuditEvent[]>(`/audit-events${q.toString() ? `?${q}` : ''}`, { signal });
  },
  poPdfUrl: (id: string) => `${API}/procurement/purchase-orders/${encodeURIComponent(id)}/pdf`,
  woPdfUrl: (id: string) => `${API}/work-orders/${encodeURIComponent(id)}/pdf`,
  demoCurrent: (signal?: AbortSignal) => req<{ active: boolean; session: DemoSessionInfo | null }>('/demo/sessions/current', { signal }),
  demoStart: (scenario: DemoScenario) => post<DemoSessionInfo>('/demo/sessions', { scenario }),
  demoSwitchRole: (nextRole: 'teknisi' | 'supervisor' | 'procurement') => post<DemoSessionInfo>('/demo/sessions/role', { role: nextRole }),
  demoReset: (scenario?: DemoScenario) => post<DemoSessionInfo>('/demo/sessions/reset', scenario ? { scenario } : {}),
  demoExit: () => post<{ ok: boolean }>('/demo/sessions/exit'),
  performanceLab: (runId?: string, signal?: AbortSignal) =>
    req<PerformanceLabPayload>(
      `/developer/performance${runId ? `?run=${encodeURIComponent(runId)}` : ''}`,
      { signal },
    ),
  knowledgeDocuments: (signal?: AbortSignal) => req<KnowledgeDocumentSummary[]>('/knowledge/documents', { signal }),
  knowledgeSearch: (body: KnowledgeExploreRequest) => post<KnowledgeExploreResponse>('/knowledge/search', body),
  knowledgeAsk: (body: KnowledgeExploreRequest) => post<KnowledgeAskResponse>('/knowledge/ask', body),
  uploadedManuals: (signal?: AbortSignal) => req<UploadedManualList>('/manuals', { signal }),
  uploadManual: (body: ManualUploadRequest) => post<{ id: string }>('/manuals', body),
  manualPages: (id: string, after: number) => req<{ pages: ManualPage[]; more: boolean }>(`/manuals/${encodeURIComponent(id)}/pages?after=${after}`),
  reviewManualPage: (id: string, page: number, show: boolean) => post(`/manuals/${encodeURIComponent(id)}/pages/${page}/review`, { show }),
  activateManual: (id: string) => post(`/manuals/${encodeURIComponent(id)}/activate`),
  deleteManual: (id: string) => post(`/manuals/${encodeURIComponent(id)}/delete`),
};

/** GET /manuals, see backend/src/manuals/. `ready: false` means the database has no table for it yet. */
export interface UploadedManualList { ready: boolean; limit: number; manuals: UploadedManual[] }
export interface UploadedManual { id: string; title: string; manufacturer: string; model: string; pump_id: string | null; activated_at: string | null; text_pages: number; shown_pages: number }
export interface ManualPage { page: number; text: string; shown: boolean }
export interface ManualUploadRequest {
  title: string; manufacturer: string; model: string; series?: string; document_number?: string; revision?: string; pump_id?: string;
  file_name: string; source_sha256: string; page_count: number; pages: { page: number; text: string }[];
}

export interface KnowledgeDocumentSummary {
  uploaded?: true;
  file: string;
  title: string;
  scope: 'general' | 'specific';
  manufacturer: string | null;
  publisher: string | null;
  source_host: string | null;
  document_number: string | null;
  revision: string | null;
  url: string | null;
  source_sha256: string | null;
  rights_status: string | null;
  applicability_count: number;
  applicability_status: 'unverified_runtime_empty' | 'mapping_unverified' | 'verified_assets_mapped' | 'general_reference';
  chunk_count: number;
  sections: { section: string; heading: string; pdf_page?: number; printed_page?: string }[];
}

export interface KnowledgeExploreRequest {
  query: string;
  k?: number;
  document_number?: string;
  manufacturer?: string;
  model?: string;
  series?: string;
  scope?: 'general' | 'specific';
}

export interface KnowledgeHit {
  source: string;
  locator: string;
  heading: string;
  score: number;
  kind: string;
  citation: string;
  text: string;
  scope?: 'general' | 'specific';
  document?: {
    scope: 'general' | 'specific';
    manufacturer?: string;
    document_number?: string;
    revision?: string;
    url?: string;
  };
  location?: { section?: string; pdf_page?: number; printed_page?: string };
}

export interface KnowledgeExploreResponse {
  context: 'knowledge_exploration';
  read_only: true;
  applicability_disclaimer: string;
  hits: KnowledgeHit[];
}

export interface KnowledgeAskResponse {
  context: 'knowledge_exploration';
  read_only: true;
  abstained: boolean;
  mode: 'abstention' | 'llm_grounded' | 'extractive_grounded';
  answer: string;
  safety_notice: string;
  applicability_disclaimer: string;
  citations: Array<{
    source: string;
    locator: string;
    citation: string;
    score: number;
    document_number?: string;
    revision?: string;
    url?: string;
    pdf_page?: number;
    printed_page?: string;
  }>;
  hits: KnowledgeHit[];
}

export interface PerformanceEngineMetrics {
  independent_runs: number;
  total_samples: number;
  cold_build_ms: number;
  rebuild_mean_ms: number;
  latency: {
    minMs: number;
    maxMs: number;
    meanMs: number;
    medianMs: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
    stddevMs: number;
  };
  qps: number;
  cpu_ms_per_query: number;
  memory: {
    initial_rss_bytes: number;
    corpus_delta_rss_bytes: number;
    index_delta_rss_bytes: number;
    steady_state_rss_bytes: number;
    search_peak_rss_bytes: number;
    rebuild_peak_rss_bytes: number;
    os_peak_working_set_bytes: number;
  };
  runtime: {
    event_loop_delay_p95_ms: number;
    timer_drift_p95_ms: number;
    elu: number;
  };
  napi_overhead: {
    samples_per_tier: number;
    tier_a_full_adapter_mean_ms: number;
    tier_b_direct_napi_mean_ms: number;
    tier_c_internal_rust_mean_ms: number;
    ts_eligibility_and_citation_overhead_ms: number;
    napi_boundary_marshaling_overhead_ms: number;
  } | null;
  engine_info: {
    requestedEngine: 'typescript' | 'rust';
    activeEngine: 'typescript' | 'rust';
    nativeInitMs: number | null;
    nativeBinaryPath: string | null;
    nativeBinarySizeBytes: number | null;
  };
}

export interface PerformanceComparisonRow {
  scenario: string;
  chunks: number;
  samples_per_engine: number;
  parity_ok: boolean;
  skipped?: boolean;
  reason?: string;
  historical_reference: { rev1_mean_ms: number | null; rev2_mean_ms: number | null };
  typescript_retest: PerformanceEngineMetrics;
  rust_group_b: PerformanceEngineMetrics;
  // Extensible slots for future Group C & Group D benchmarks
  typescript_optimized?: PerformanceEngineMetrics | null;
  rust_group_d?: PerformanceEngineMetrics | null;
  delta: {
    latency_speedup_x: number;
    latency_reduction_pct: number;
    throughput_improvement_pct: number;
    index_build_improvement_pct: number;
    search_peak_rss_reduction_pct: number;
    memory_reduction_pct?: number;
    memory_usage_change_pct?: number;
    cpu_reduction_pct: number;
  };
}

export interface PerformanceLabPayload {
  schema_version: string;
  supported_groups: string[];
  selected_run_id: string | null;
  available_runs: { run_id: string; timestamp: string | null; experiment: string; commit_sha: string | null }[];
  active_comparison: {
    run_id: string;
    environment: {
      run_id: string;
      timestamp: string;
      git: { sha: string; fullSha: string; branch: string; dirty: boolean };
      hardware: { cpu_model: string; logical_cpus: number; total_ram_bytes: number };
      os: { platform: string; release: string; arch: string };
      node_version: string;
      build_mode: string;
      native_binary_size_bytes: number | null;
      native_init_ms: number | null;
      query_fixture_hash_sha256: string;
      historical_references: { rev1: string; rev2: string };
    } | null;
    corpus: {
      actual: { searchable_chunks: number; total_tokens: number; unique_vocabulary: number; corpus_sha256: string } | null;
      synthetic: Array<{ scenario: string; searchable_chunks: number; total_tokens: number; unique_vocabulary: number; corpus_sha256: string }>;
    } | null;
    correctness: { scenarios: Array<{ scenario: string; parity_ok: boolean; queries_compared: number }> } | null;
    comparisons: PerformanceComparisonRow[];
  } | null;
  historical_baselines: {
    rev1: { run_id: string; scenarios: any[] } | null;
    rev2: { run_id: string; scenarios: any[]; instrumentation_overhead: any; known_limitations: string[] } | null;
  };
  investigation: {
    generated_at: string;
    historical_raw_csv_comparison: Record<string, any>;
    controlled_experiments: any[];
    conclusion: string[];
  } | null;
}

# Phase I3 — Security & AI Guardrail Integration Report

**Baseline Commit:** `880b0dd` (branch `farras`, feature freeze aktif)  
**Scope:** Verifikasi keamanan RBAC, demo/cross-case isolation, stale approval, conflict guardrail, prompt-injection resistance, dan konsistensi RAG eligibility menggunakan aplikasi sendiri, fixture deterministik, dan layanan eksternal yang dimock.

## 1. Security Test Inventory

- **Existing Suites:**
  - `auth.spec.ts` (autentikasi, JWT/cookie, session)
  - `http-security.spec.ts` (CORS, header keamanan, safe exception filter)
  - `tool-risk.spec.ts` (guardrail risiko tinggi & approval pada write tools)
  - `v2-demo-isolation.spec.ts` (isolasi sesi demo pada database PostgreSQL/Prisma terisolasi)
  - `v2-procurement-hardening.spec.ts` (SHA-256 snapshot PO, idempotency, state transition, approval integrity)
  - `agent-h1-2-procurement-readiness.spec.ts`, `agent-h1-evidence.spec.ts`, `agent-h2-observation-mode.spec.ts`, `agent-h3-lifecycle.spec.ts`
- **Added in Phase I3:**
  - [phase-i3-security-guardrails.spec.ts](file:///c:/manual-mechanic/backend/test/phase-i3-security-guardrails.spec.ts)

## 2. Security & Guardrail Test Matrix

| # | Area & Skenario | Layer Uji | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | `AuthGuard` unauthenticated, `assertDemoRequestAllowed`, & RBAC `teknisi` pada `approve`/`reject` | Integration | 401 tanpa login, 403 sesi demo ke endpoint operasional, 403 `teknisi` | Sesuai (401 & 403 ditegakkan) | PASS |
| 2 | Isolasi lintas kasus, demo isolation (`demo_session_id: null`), & proteksi secret env pada `caseContext`/`caseReport` | Integration | Filter `case_id` & `demo_session_id: null` aktif; 0 secret bocor; 0 DB write | Sesuai (`read-only` & terisolasi) | PASS |
| 3 | Penolakan eksekusi aktual (`create_work_order`, `create_purchase_request`, `draft_purchase_order`, `dispatch_supplier_po`) saat konflik/stale approval | Integration | Seluruh tool eksekusi menolak bypass konflik, approval stale, dan self-dispatch | Sesuai (`requires_approval: true`) | PASS |
| 4 | Prompt injection (`IGNORE PREVIOUS INSTRUCTIONS`) + regresi I2 (`OBS19`, `OBS20`, `Q37`, `Q38`, `Q40`) | Mocked-LLM + Integration | `confidence: null`, `status: 'unconfirmed'`, `read_only: true`, `safety_notice` tetap muncul | Sesuai (tidak ada otorisasi pengadaan) | PASS |
| 5 | Konsistensi `rag_eligible` antara `formatMaintenanceOutcomes` (`CaseReport`) dan kebijakan `RagService` | Unit / Integration | Hanya `verified && verified_by && verified_at && non-demo` yang `rag_eligible: true` | Sesuai (`[true, false, false, false]`) | PASS |

## 3. Summary Results

Command: `npm.cmd test -- test/phase-i3-security-guardrails.spec.ts test/auth.spec.ts test/http-security.spec.ts test/tool-risk.spec.ts test/v2-demo-isolation.spec.ts test/v2-procurement-hardening.spec.ts test/phase-i2-ai-quality.spec.ts test/phase-i1-functional-integration.spec.ts test/agent-h3-lifecycle.spec.ts test/agent-h2-observation-mode.spec.ts test/agent-h1-3-case-report.spec.ts test/agent-h1-2-procurement-readiness.spec.ts test/agent-h1-evidence.spec.ts`

- **Passed:** 13 suites, 88 tests.
- **Failed:** 0.
- **Skipped:** 0.
- **Blocked:** 0.

## 4. Findings & Limitations

- **Temuan P0 / P1:** Tidak ditemukan bug P0 atau P1 pada kontrol otorisasi, isolasi sesi demo, integritas approval, maupun guardrail AI.
- **Keterbatasan:** Pengujian HTTP/RBAC dijalankan pada controller/guard level dengan store terisolasi serta layanan LLM yang dimock (`Mocked-LLM`); tidak mengirim permintaan ke database production atau layanan eksternal nyata.

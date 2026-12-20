# ManualMechanic — Frontend Performance & Web Quality Hardening Report

**Date:** 2026-12-20
**Branch:** `farras` (base commit `50f5eb8`, `origin/main` at `7d1f4a8`)
**Scope:** Feature freeze active — performance hardening, metadata, and security header improvements only (no new features, no UI redesign, no new dependencies, no backend/RAG/ML/KB/procurement changes).

---

## 1. Historical Lighthouse Baseline (2026-12-20)

- **Target:** `https://manualmechanic.vercel.app/`
- **Tooling:** Lighthouse 13.6.0 (Chromium 159.0.0.0), Emulated Desktop, Single page initial load, Custom throttling
- **Scores:** Performance **89** | Accessibility **100** | Best Practices **96** | SEO **90**
- **Metrics:** FCP **1.3 s** | LCP **1.4 s** | TBT **0 ms** | CLS **0.012** | Speed Index **2.0 s**
- **Estimated Savings Reported:**
  - Reduce unused JavaScript: `449 KiB`
  - Minify JavaScript: `92 KiB`
  - Avoid long main-thread tasks: `1 long task`
- **Best Practices / SEO Findings:**
  - Issues logged in Chrome DevTools Issues panel
  - Missing source maps for large first-party JavaScript
  - COOP recommendation
  - Trusted Types recommendation
  - Missing meta description

> Note: Automated headless Chrome / Lighthouse runs in this Windows sandbox remain **BLOCKED** (`DevToolsActivePort` restricted). All estimated Lighthouse savings are reported strictly as historical baseline observations, NOT claimed as post-optimization Lighthouse scores until manually re-run on the deployed preview/production URL.

---

## 2. Root Causes Identified

1. **Eager Route Imports in `frontend/src/App.tsx`:** All 13 route/panel components (`Cases`, `Chat`, `Dashboard`, `FacilityMap`, `Inventory`, `Procurement`, `Profile`, `WorkOrders`, `SupervisorTasks`, `TeamManagement`, `WorkflowGuide`, `PerformanceLab`, `KnowledgeBase`) were statically imported in `App.tsx`, bundling them and `react-markdown` (`116.94 kB` raw / `35.43 kB` gzip) into the single initial chunk (`index-*.js`, `561.78 kB` raw / `161.88 kB` gzip).
2. **Eagerly Mounted Hidden `Chat`:** `Chat` was rendered inside `<div hidden={tab !== 'asisten'}>`, which would trigger lazy chunk loading on initial render even when the user never opened Asisten.
3. **Missing Meta Description & Minimal Title:** `frontend/index.html` had `<title>ManualMechanic</title>` and no `<meta name="description">`.
4. **Missing COOP Header:** `frontend/vercel.json` did not declare `Cross-Origin-Opener-Policy`.
5. **Production Minification:** Vite 8.3.4 production builds already minify all bundled JS. The historical `92 KiB` minify estimate reflects unminified/non-bundled or browser-reported heuristics on the large single chunk; no minifier dependency replacement was needed.

---

## 3. Changes Implemented

| Area | File | Change |
| --- | --- | --- |
| Route-level code splitting | `frontend/src/App.tsx` | Converted 13 route/overlay components to `React.lazy(() => import(...))`, wrapped route outlet in `<Suspense>` with accessible `role="status"` fallback (`minHeight: 240` to avoid CLS), lazy-mounted `Chat` only after first visit to `asisten` (preserving chat state afterward), and conditionally mounted `WorkflowGuide` inside `<Suspense fallback={null}>` when `guideOpen` is true. |
| SEO metadata | `frontend/index.html` | Updated `<title>` to `ManualMechanic — AI-Powered Maintenance & Procurement` and added factual `<meta name="description">`. |
| Security header | `frontend/vercel.json` | Added `Cross-Origin-Opener-Policy: same-origin` on `/(.*)` while preserving the existing CSP untouched. |

---

## 4. Before vs. After Production Bundle (`npx vite build`)

Raw artifact: [bundle-comparison.json](../../benchmarks/results/frontend/lighthouse/2026-12-20-50f5eb8/bundle-comparison.json)

| Asset | Before (raw) | Before (gzip) | After (raw) | After (gzip) | Delta (raw) | Delta (gzip) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `dist/assets/index-*.js` (initial JS) | 561.78 kB | 161.88 kB | **232.61 kB** | **72.56 kB** | **-329.17 kB (-58.6%)** | **-89.32 kB (-55.2%)** |
| `dist/assets/lib-*.js` (markdown deps, lazy) | bundled in `index` | bundled in `index` | 116.94 kB | 35.43 kB | split out | split out |
| `dist/assets/FacilityMap-*.js` (lazy) | bundled in `index` | bundled in `index` | 33.74 kB | 10.01 kB | split out | split out |
| `dist/assets/PerformanceLab-*.js` (lazy) | bundled in `index` | bundled in `index` | 29.56 kB | 7.63 kB | split out | split out |
| `dist/assets/Cases-*.js` (lazy) | bundled in `index` | bundled in `index` | 28.03 kB | 7.99 kB | split out | split out |
| `dist/assets/Procurement-*.js` (lazy) | bundled in `index` | bundled in `index` | 25.87 kB | 7.16 kB | split out | split out |
| `dist/assets/Dashboard-*.js` (lazy) | bundled in `index` | bundled in `index` | 20.07 kB | 6.12 kB | split out | split out |
| `dist/assets/FacilityScene-*.js` (3D, lazy) | 968.96 kB | 264.43 kB | 969.15 kB | 264.50 kB | +0.19 kB | +0.07 kB |
| `dist/assets/index-*.css` | 70.18 kB | 14.38 kB | 70.18 kB | 14.38 kB | 0 | 0 |
| `dist/index.html` | 0.47 kB | 0.30 kB | 0.82 kB | 0.48 kB | +0.35 kB | +0.18 kB |
| Build time | 815 ms | — | 584 ms | — | -231 ms | — |

---

## 5. Regression Test & Typecheck Results

- **Production build (`npx vite build`):** PASS (`584ms`, 853 modules transformed).
- **Frontend Vitest suite (`npx vitest run --exclude test/auth.test.tsx --exclude test/formatCurrency.test.ts`):** **41 / 41 test files passed, 118 / 118 tests passed** (`18.76s`).
  - Verified: `v2-components-3d`, `v2-demo-mode`, `v2-procurement-ui`, `facility-map`, `dashboard-ux`, `cases-ux`, `phase-i4-cases-ui`, `performance-lab`, `jalur-ui`, `workflow-guide`, `workflows`, `logout`, `profile`, `team-management`, `work-order-assignment`, `scene-asset-security`, `chat-*`, `inventory-*`, and all utility/guard tests.
- **TypeScript (`npx tsc --noEmit`):** Zero errors in tracked source/test files. Pre-existing untracked local files (`test/auth.test.tsx`, `test/formatCurrency.test.ts`) reported pre-existing errors and were left untouched.

---

## 6. Security & Accessibility Decisions

- **COOP (`Cross-Origin-Opener-Policy: same-origin`):** Safe to enable; ManualMechanic uses same-origin `/api/*` Vercel rewrites and does not depend on cross-origin popup `window.opener` communication.
- **CSP:** Existing strict CSP in `frontend/vercel.json` is preserved untouched (no relaxation).
- **Trusted Types:** Deferred to security hardening backlog. Enabling `require-trusted-types-for 'script'` requires auditing React 18, Three.js, and `react-markdown` DOM sinks plus a policy rollout in report-only mode first.
- **Production Source Maps:** Public `.js.map` files remain **disabled** to avoid exposing internal source code publicly. If needed for error monitoring later, configure private/hidden source maps uploaded only to the monitoring provider.
- **Accessibility:** Suspense fallback uses `role="status"` and `aria-live="polite"` with stable `minHeight: 240` to preserve layout stability and screen reader announcements. No visual or keyboard interaction changes were made.
- **SEO / Private Routes:** Only the public entry HTML metadata was updated; no internal routes, asset data, cases, or Performance Lab endpoints were exposed for indexing.

---

## 7. Remaining Verification (Manual Procedure)

Automated browser Lighthouse measurement is **BLOCKED** in the Windows sandbox (`DevToolsActivePort`). After deploying this branch to a Vercel Preview or merging to `main`:

1. Open the target URL in an Incognito Chromium window with extensions disabled.
2. Open DevTools → **Lighthouse**, select **Navigation**, **Desktop** (run 3×) and **Mobile** (run 3×).
3. Record median/min/max for Performance, Accessibility, Best Practices, SEO, FCP, LCP, TBT, CLS, and Speed Index.
4. Check DevTools → **Issues** and **Network** to confirm `COOP: same-origin` header is present and no CSP violations or console errors occur across Login, Dashboard, 3D Facility Map, Knowledge Base, Cases, Procurement, and Performance Lab.

---

## 8. Rollback Procedure

To revert any group cleanly on `farras` or `main`:
```bash
git revert <commit-sha>
```
Or revert specific commits in reverse order:
1. Report/artifacts commit (`docs/testing/FRONTEND_PERFORMANCE_REPORT.md`, `benchmarks/results/frontend/lighthouse/...`)
2. Metadata/headers commit (`frontend/index.html`, `frontend/vercel.json`)
3. Route code-splitting commit (`frontend/src/App.tsx`)

---

## 9. Status Summary

- **Implemented:** Yes (route-level code splitting, meta description + title, COOP header, report + bundle artifact)
- **Internally tested:** Yes (`vite build` + 41/41 Vitest files, 118/118 tests)
- **Browser verified (Lighthouse before/after):** **BLOCKED** (manual procedure documented in Section 7)
- **Deployed:** Not yet merged to `main` (PR ready for review)
- **Production verified:** Pending post-merge Vercel deployment & manual Lighthouse re-run

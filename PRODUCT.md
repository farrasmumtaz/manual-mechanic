# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the repository (README.md, docs/PRD.md, backend and frontend code) on 2026-12-11. The owner asked to proceed without an interview, so every section below is inferred, not confirmed. Correct anything that is wrong.

## Platform

web

## Users

- **Teknisi (maintenance technician):** checks hydraulic power units on the shop floor, reports symptoms, answers agent clarifications, verifies the needed spare part, and closes work orders with field results. Often on a phone or tablet near the machine.
- **Supervisor:** reviews agent recommendations and purchase orders, approves or rejects risky actions, manages stock and technician assignment. Mostly on a desktop in the maintenance office.
- **Owner:** has all supervisor rights and manages supervisor accounts.
- **Procurement (demo role):** dispatches approved purchase orders and records goods receipts.
- **Evaluators (GTNIC competition judges):** explore the prototype through "Coba Demo" with sandbox scenarios and switchable roles.

## Product Purpose

ManualMechanic joins the steps between "a sensor looks wrong" and "the part is installed": anomaly detection on six demo hydraulic units, a 3D view of the affected component, technician verification, warehouse stock check and reservation, deterministic supplier comparison, PO draft and approval, demo PO/WO PDFs and Telegram notification, goods receipt, case closure, and verified case history feeding RAG search. Success means a technician or supervisor finds what is wrong, what to do next, and who must decide, without hopping between systems.

## Positioning

One case thread runs from the ML signal through the technician's confirmation to an approved, idempotent PO and goods receipt, with every step audited. Risky actions always wait for a human, and data quality (fresh, stale, invalid, missing) is shown honestly instead of being shown as normal.

## Operating Context

- Six demo units, Pump-01 to Pump-06 (models HPU-75, HPU-55, HPU-37), each with four components: pump, valve, cooler, accumulator.
- Sensor data comes from a UCI-profile simulator; the ML models are IsolationForest plus four RandomForest classifiers. Model confidence is not a damage percentage.
- Case statuses, work orders, inventory with reservations, supplier offers (3 demo suppliers), PO lifecycle DRAFT, PENDING_APPROVAL, APPROVED, DISPATCHED, REJECTED, CANCELLED.
- Indonesian is the interface language.

## Capabilities and Constraints

- Stack in place: React 18, TypeScript, Vite, TanStack Query, React Three Fiber/Drei/Three.js on the frontend; NestJS + Prisma + PostgreSQL backend; FastAPI ML service. The backend API is the contract; redesign work touches the frontend only.
- 3D assets: `frontend/public/models/hydraulic-unit.glb` and `hydraulic-unit-detailed.glb` (Draco) are procedurally generated and labelled "Visualisasi representatif".
- All procurement data is demo, non-commercial; no real payments, ERP, or plant sensors.
- Roles are enforced by the backend; the UI only hides what a role cannot do.

## Brand Commitments

- Name: ManualMechanic. No logo asset beyond `frontend/public/favicon.svg`.
- Every demo artefact must stay labelled DEMO / simulasi.

## Evidence on Hand

- ML metrics in `backend/assets/ml_metrics.json`; chronological-split accuracy is weak for valve (34.78%) and accumulator (27.72%) and must not be presented as validated.
- No real customers, plant deployments, or measured downtime savings exist; do not invent them.

## Product Principles

1. The machine and its next step come first; tables are one click away, not the landing view.
2. A human decides anything risky; the interface shows who must decide and why.
3. Show data quality and model uncertainty honestly.
4. Every screen answers: what is wrong, how sure are we, what happens next, who acts.

## Accessibility & Inclusion

Keyboard operation, `prefers-reduced-motion` support for the 3D explosion, and a text list fallback for every 3D selection already exist and must be kept.

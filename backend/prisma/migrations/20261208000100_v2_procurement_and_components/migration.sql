-- ManualMechanic v2 additive migration: components, compatibility, procurement, approvals, receipts, audit, demo sessions.
-- Safe and non-destructive for existing v1 data.

-- 1. Additive columns on existing tables
ALTER TABLE "inventory" ADD COLUMN IF NOT EXISTS "part_number" TEXT;
ALTER TABLE "inventory" ADD COLUMN IF NOT EXISTS "unit" TEXT NOT NULL DEFAULT 'pcs';
ALTER TABLE "inventory" ADD COLUMN IF NOT EXISTS "spec_summary" TEXT;

ALTER TABLE "cases" ADD COLUMN IF NOT EXISTS "component_id" TEXT;
ALTER TABLE "cases" ADD COLUMN IF NOT EXISTS "demo_session_id" TEXT;
CREATE INDEX IF NOT EXISTS "cases_demo_session_id_idx" ON "cases"("demo_session_id");
-- Scope v1 one_open_case_per_pump index per demo_session_id so isolated demo sessions never collide with operational cases or each other.
DROP INDEX IF EXISTS "one_open_case_per_pump";
CREATE UNIQUE INDEX "one_open_case_per_pump" ON "cases"("pump_id", COALESCE("demo_session_id", ''))
  WHERE "status" IN ('diproses', 'menunggu_klarifikasi', 'menunggu_persetujuan');

ALTER TABLE "work_orders" ADD COLUMN IF NOT EXISTS "component_id" TEXT;
ALTER TABLE "work_orders" ADD COLUMN IF NOT EXISTS "demo_session_id" TEXT;
ALTER TABLE "work_orders" ADD COLUMN IF NOT EXISTS "part_consumed_qty" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS "work_orders_demo_session_id_idx" ON "work_orders"("demo_session_id");

ALTER TABLE "case_history" ADD COLUMN IF NOT EXISTS "verified" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "case_history" ADD COLUMN IF NOT EXISTS "part_used" TEXT;
ALTER TABLE "case_history" ADD COLUMN IF NOT EXISTS "post_check_result" TEXT;
ALTER TABLE "case_history" ADD COLUMN IF NOT EXISTS "verified_by" TEXT;
ALTER TABLE "case_history" ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(3);
ALTER TABLE "case_history" ADD COLUMN IF NOT EXISTS "demo_session_id" TEXT;
CREATE INDEX IF NOT EXISTS "case_history_verified_demo_idx" ON "case_history"("verified", "demo_session_id");

-- 2. New v2 tables
CREATE TABLE "asset_components" (
  "id" TEXT NOT NULL,
  "pump_id" TEXT NOT NULL,
  "component_key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "installed_part_number" TEXT NOT NULL,
  "spec_summary" TEXT,
  "status_override" TEXT,
  "status_source" TEXT NOT NULL DEFAULT 'model',
  "last_inspected_at" TIMESTAMP(3),
  "demo_session_id" TEXT,
  CONSTRAINT "asset_components_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "asset_components_pump_id_fkey" FOREIGN KEY ("pump_id") REFERENCES "pumps"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "asset_components_key_check" CHECK ("component_key" IN ('pump', 'valve', 'cooler', 'accumulator')),
  CONSTRAINT "asset_components_source_check" CHECK ("status_source" IN ('model', 'rule', 'technician'))
);
CREATE UNIQUE INDEX "asset_components_pump_id_component_key_key" ON "asset_components"("pump_id", "component_key");
CREATE INDEX "asset_components_pump_id_idx" ON "asset_components"("pump_id");

CREATE TABLE "component_part_compatibilities" (
  "id" TEXT NOT NULL,
  "pump_model" TEXT NOT NULL,
  "component_key" TEXT NOT NULL,
  "installed_part_number" TEXT NOT NULL,
  "spare_part_id" TEXT NOT NULL,
  "part_number" TEXT NOT NULL,
  "compatibility_spec" JSONB NOT NULL,
  "verification_status" TEXT NOT NULL DEFAULT 'verified',
  "source" TEXT NOT NULL,
  "approved" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "component_part_compatibilities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "component_part_compatibilities_spare_part_id_fkey" FOREIGN KEY ("spare_part_id") REFERENCES "inventory"("part_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "component_part_compat_status_check" CHECK ("verification_status" IN ('verified', 'provisional', 'unverified'))
);
CREATE UNIQUE INDEX "component_part_compat_unique" ON "component_part_compatibilities"("pump_model", "component_key", "spare_part_id");
CREATE INDEX "component_part_compat_model_key_idx" ON "component_part_compatibilities"("pump_model", "component_key");
CREATE INDEX "component_part_compat_part_idx" ON "component_part_compatibilities"("spare_part_id");

CREATE TABLE "suppliers" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IDR',
  "is_demo" BOOLEAN NOT NULL DEFAULT true,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "contact_label" TEXT NOT NULL,
  CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "suppliers_code_key" ON "suppliers"("code");

CREATE TABLE "supplier_offers" (
  "id" TEXT NOT NULL,
  "supplier_id" TEXT NOT NULL,
  "spare_part_id" TEXT NOT NULL,
  "part_number" TEXT NOT NULL,
  "spec_match" JSONB NOT NULL,
  "unit_price_idr" BIGINT NOT NULL,
  "shipping_cost_idr" BIGINT NOT NULL,
  "tax_rate_bps" INTEGER NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT 'IDR',
  "available_qty" INTEGER NOT NULL,
  "lead_time_days" INTEGER NOT NULL,
  "warranty_months" INTEGER,
  "is_demo" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "valid_until" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "supplier_offers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "supplier_offers_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_offers_spare_part_id_fkey" FOREIGN KEY ("spare_part_id") REFERENCES "inventory"("part_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_offers_price_check" CHECK ("unit_price_idr" >= 0 AND "shipping_cost_idr" >= 0 AND "available_qty" >= 0 AND "lead_time_days" >= 0)
);
CREATE INDEX "supplier_offers_part_valid_idx" ON "supplier_offers"("spare_part_id", "valid_until");
CREATE INDEX "supplier_offers_supplier_idx" ON "supplier_offers"("supplier_id");

CREATE TABLE "technical_verifications" (
  "id" TEXT NOT NULL,
  "case_id" TEXT,
  "pump_id" TEXT NOT NULL,
  "component_id" TEXT NOT NULL,
  "demo_session_id" TEXT,
  "status" TEXT NOT NULL,
  "severity_override" TEXT,
  "findings" TEXT NOT NULL,
  "confirmed_spare_part_id" TEXT,
  "confirmed_part_number" TEXT,
  "required_qty" INTEGER NOT NULL DEFAULT 1,
  "uncertainty_reason" TEXT,
  "verified_by" TEXT NOT NULL,
  "verified_role" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "technical_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "technical_verifications_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "technical_verifications_pump_id_fkey" FOREIGN KEY ("pump_id") REFERENCES "pumps"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "technical_verifications_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "asset_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "technical_verifications_part_id_fkey" FOREIGN KEY ("confirmed_spare_part_id") REFERENCES "inventory"("part_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "technical_verifications_status_check" CHECK ("status" IN ('pending', 'confirmed_part', 'needs_investigation', 'rejected_false_alarm')),
  CONSTRAINT "technical_verifications_qty_check" CHECK ("required_qty" > 0)
);
CREATE INDEX "technical_verifications_case_idx" ON "technical_verifications"("case_id");
CREATE INDEX "technical_verifications_component_idx" ON "technical_verifications"("component_id");
CREATE INDEX "technical_verifications_demo_idx" ON "technical_verifications"("demo_session_id");

CREATE TABLE "inventory_reservations" (
  "id" TEXT NOT NULL,
  "part_id" TEXT NOT NULL,
  "case_id" TEXT,
  "work_order_id" TEXT,
  "demo_session_id" TEXT,
  "qty" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'active',
  "actor" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "released_at" TIMESTAMP(3),
  CONSTRAINT "inventory_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_reservations_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "inventory"("part_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_work_order_id_fkey" FOREIGN KEY ("work_order_id") REFERENCES "work_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_reservations_qty_check" CHECK ("qty" > 0),
  CONSTRAINT "inventory_reservations_status_check" CHECK ("status" IN ('active', 'consumed', 'released'))
);
CREATE INDEX "inventory_reservations_part_status_idx" ON "inventory_reservations"("part_id", "status");
CREATE INDEX "inventory_reservations_demo_idx" ON "inventory_reservations"("demo_session_id");

CREATE TABLE "purchase_orders" (
  "id" TEXT NOT NULL,
  "po_number" TEXT NOT NULL,
  "case_id" TEXT,
  "work_order_id" TEXT,
  "pump_id" TEXT NOT NULL,
  "component_id" TEXT,
  "verification_id" TEXT,
  "supplier_id" TEXT NOT NULL,
  "demo_session_id" TEXT,
  "status" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "snapshot_hash" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IDR',
  "subtotal_idr" BIGINT NOT NULL,
  "shipping_idr" BIGINT NOT NULL,
  "tax_idr" BIGINT NOT NULL,
  "total_idr" BIGINT NOT NULL,
  "estimated_delivery_days" INTEGER NOT NULL,
  "offer_source" TEXT NOT NULL,
  "recommendation_reason" TEXT NOT NULL,
  "is_demo" BOOLEAN NOT NULL DEFAULT true,
  "idempotency_key" TEXT,
  "dispatch_idempotency_key" TEXT,
  "approved_by" TEXT,
  "approved_at" TIMESTAMP(3),
  "approved_version" INTEGER,
  "approved_snapshot_hash" TEXT,
  "dispatched_at" TIMESTAMP(3),
  "dispatch_status" TEXT NOT NULL DEFAULT 'not_sent',
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_orders_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_work_order_id_fkey" FOREIGN KEY ("work_order_id") REFERENCES "work_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_pump_id_fkey" FOREIGN KEY ("pump_id") REFERENCES "pumps"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "asset_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_verification_id_fkey" FOREIGN KEY ("verification_id") REFERENCES "technical_verifications"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_orders_status_check" CHECK ("status" IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'DISPATCHED', 'REJECTED', 'CANCELLED')),
  CONSTRAINT "purchase_orders_totals_check" CHECK ("subtotal_idr" >= 0 AND "shipping_idr" >= 0 AND "tax_idr" >= 0 AND "total_idr" >= 0 AND "version" >= 1)
);
CREATE UNIQUE INDEX "purchase_orders_po_number_key" ON "purchase_orders"("po_number");
CREATE UNIQUE INDEX "purchase_orders_idempotency_key_key" ON "purchase_orders"("idempotency_key");
CREATE UNIQUE INDEX "purchase_orders_dispatch_idempotency_key_key" ON "purchase_orders"("dispatch_idempotency_key");
CREATE INDEX "purchase_orders_case_idx" ON "purchase_orders"("case_id");
CREATE INDEX "purchase_orders_status_created_idx" ON "purchase_orders"("status", "created_at" DESC);
CREATE INDEX "purchase_orders_demo_idx" ON "purchase_orders"("demo_session_id");

CREATE TABLE "purchase_order_lines" (
  "id" TEXT NOT NULL,
  "purchase_order_id" TEXT NOT NULL,
  "offer_id" TEXT NOT NULL,
  "spare_part_id" TEXT NOT NULL,
  "part_number" TEXT NOT NULL,
  "part_name" TEXT NOT NULL,
  "qty" INTEGER NOT NULL,
  "unit_price_idr" BIGINT NOT NULL,
  "line_total_idr" BIGINT NOT NULL,
  "offer_valid_until" TIMESTAMP(3) NOT NULL,
  "offer_updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "purchase_order_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "purchase_order_lines_po_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "purchase_order_lines_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "supplier_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_order_lines_part_id_fkey" FOREIGN KEY ("spare_part_id") REFERENCES "inventory"("part_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "purchase_order_lines_qty_check" CHECK ("qty" > 0 AND "unit_price_idr" >= 0 AND "line_total_idr" >= 0)
);
CREATE INDEX "purchase_order_lines_po_idx" ON "purchase_order_lines"("purchase_order_id");
CREATE INDEX "purchase_order_lines_part_idx" ON "purchase_order_lines"("spare_part_id");

CREATE TABLE "po_approvals" (
  "id" TEXT NOT NULL,
  "purchase_order_id" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "snapshot_hash" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "actor" TEXT NOT NULL,
  "actor_role" TEXT NOT NULL,
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "po_approvals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "po_approvals_po_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "po_approvals_decision_check" CHECK ("decision" IN ('APPROVED', 'REJECTED'))
);
CREATE INDEX "po_approvals_po_created_idx" ON "po_approvals"("purchase_order_id", "created_at" DESC);

CREATE TABLE "goods_receipts" (
  "id" TEXT NOT NULL,
  "purchase_order_id" TEXT NOT NULL,
  "demo_session_id" TEXT,
  "idempotency_key" TEXT NOT NULL,
  "received_by" TEXT NOT NULL,
  "notes" TEXT,
  "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "goods_receipts_po_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "goods_receipts_idempotency_key_key" ON "goods_receipts"("idempotency_key");
CREATE INDEX "goods_receipts_po_idx" ON "goods_receipts"("purchase_order_id");
CREATE INDEX "goods_receipts_demo_idx" ON "goods_receipts"("demo_session_id");

CREATE TABLE "goods_receipt_lines" (
  "id" TEXT NOT NULL,
  "goods_receipt_id" TEXT NOT NULL,
  "po_line_id" TEXT NOT NULL,
  "spare_part_id" TEXT NOT NULL,
  "qty_received" INTEGER NOT NULL,
  CONSTRAINT "goods_receipt_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "goods_receipt_lines_gr_id_fkey" FOREIGN KEY ("goods_receipt_id") REFERENCES "goods_receipts"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_po_line_id_fkey" FOREIGN KEY ("po_line_id") REFERENCES "purchase_order_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_part_id_fkey" FOREIGN KEY ("spare_part_id") REFERENCES "inventory"("part_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "goods_receipt_lines_qty_check" CHECK ("qty_received" > 0)
);
CREATE INDEX "goods_receipt_lines_po_line_idx" ON "goods_receipt_lines"("po_line_id");

CREATE TABLE "notification_deliveries" (
  "id" TEXT NOT NULL,
  "entity_type" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "demo_session_id" TEXT,
  "channel" TEXT NOT NULL DEFAULT 'telegram',
  "destination_label" TEXT NOT NULL,
  "payload_summary" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "last_error" TEXT,
  "idempotency_key" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sent_at" TIMESTAMP(3),
  CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notification_deliveries_status_check" CHECK ("status" IN ('queued', 'sent', 'failed', 'simulated'))
);
CREATE UNIQUE INDEX "notification_deliveries_idempotency_key_key" ON "notification_deliveries"("idempotency_key");
CREATE INDEX "notification_deliveries_entity_idx" ON "notification_deliveries"("entity_type", "entity_id");
CREATE INDEX "notification_deliveries_demo_idx" ON "notification_deliveries"("demo_session_id");

CREATE TABLE "audit_events" (
  "id" BIGSERIAL NOT NULL,
  "actor" TEXT NOT NULL,
  "actor_role" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "entity_type" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "demo_session_id" TEXT,
  "version" INTEGER,
  "changes" JSONB,
  "outcome" TEXT NOT NULL,
  "reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_events_outcome_check" CHECK ("outcome" IN ('success', 'denied', 'failed'))
);
CREATE INDEX "audit_events_entity_idx" ON "audit_events"("entity_type", "entity_id", "created_at" DESC);
CREATE INDEX "audit_events_demo_idx" ON "audit_events"("demo_session_id", "created_at" DESC);

CREATE TABLE "demo_sessions" (
  "id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "scenario" TEXT NOT NULL,
  "active_role" TEXT NOT NULL DEFAULT 'teknisi',
  "reset_count" INTEGER NOT NULL DEFAULT 0,
  "call_count" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "demo_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "demo_sessions_role_check" CHECK ("active_role" IN ('teknisi', 'supervisor', 'procurement'))
);
CREATE UNIQUE INDEX "demo_sessions_token_hash_key" ON "demo_sessions"("token_hash");
CREATE INDEX "demo_sessions_expires_idx" ON "demo_sessions"("expires_at");

-- 3. Enable RLS on all new tables (consistent with v1 Supabase Data API posture)
ALTER TABLE "asset_components" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "component_part_compatibilities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "suppliers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "supplier_offers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "technical_verifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_reservations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "purchase_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "purchase_order_lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "po_approvals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "goods_receipts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "goods_receipt_lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_deliveries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "demo_sessions" ENABLE ROW LEVEL SECURITY;

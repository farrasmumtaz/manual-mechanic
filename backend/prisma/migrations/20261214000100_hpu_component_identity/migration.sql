BEGIN;

ALTER TABLE pumps
  ADD COLUMN manufacturer TEXT,
  ADD COLUMN configuration_code TEXT,
  ADD COLUMN identity_source TEXT,
  ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT false;

UPDATE pumps SET is_demo = true, identity_source = 'Simulator ManualMechanic'
WHERE (id, name, model) IN (
  ('Pump-01', 'HPU Press Line 1', 'HPU-75'),
  ('Pump-02', 'HPU Injeksi Plastik', 'HPU-75'),
  ('Pump-03', 'HPU Pengepres Logam', 'HPU-55'),
  ('Pump-04', 'HPU Conveyor Hidrolik', 'HPU-37'),
  ('Pump-05', 'HPU Press Line 3', 'HPU-75'),
  ('Pump-06', 'HPU Lift Table', 'HPU-37')
);

ALTER TABLE asset_components
  DROP CONSTRAINT asset_components_key_check,
  DROP CONSTRAINT asset_components_source_check,
  ALTER COLUMN installed_part_number DROP NOT NULL,
  ALTER COLUMN status_source SET DEFAULT 'unknown',
  ADD COLUMN position_code TEXT,
  ADD COLUMN component_role TEXT,
  ADD COLUMN ml_target TEXT,
  ADD COLUMN manufacturer TEXT,
  ADD COLUMN model TEXT,
  ADD COLUMN series TEXT,
  ADD COLUMN identity_source TEXT,
  ADD COLUMN identity_status TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN legacy_installed_part_number TEXT;

UPDATE asset_components AS c SET
  position_code = c.component_key,
  component_role = CASE c.component_key
    WHEN 'pump' THEN 'main_pump' WHEN 'valve' THEN 'control_valve'
    WHEN 'cooler' THEN 'oil_cooler' ELSE 'pressure_accumulator' END,
  ml_target = CASE WHEN p.is_demo AND c.id = p.id || ':' || c.component_key THEN c.component_key END,
  identity_source = CASE WHEN p.is_demo THEN 'Simulator ManualMechanic' END,
  identity_status = CASE WHEN p.is_demo THEN 'simulated' ELSE 'unknown' END,
  legacy_installed_part_number = c.installed_part_number,
  installed_part_number = NULL
FROM pumps p WHERE p.id = c.pump_id;

ALTER TABLE asset_components
  ALTER COLUMN position_code SET NOT NULL,
  ALTER COLUMN component_role SET NOT NULL;
DROP INDEX asset_components_pump_id_component_key_key;
CREATE UNIQUE INDEX asset_components_pump_id_position_code_key ON asset_components(pump_id, position_code);
CREATE UNIQUE INDEX asset_components_pump_id_ml_target_key ON asset_components(pump_id, ml_target);

ALTER TABLE component_part_compatibilities
  DROP CONSTRAINT component_part_compat_status_check,
  ALTER COLUMN pump_model DROP NOT NULL,
  ALTER COLUMN component_key DROP NOT NULL,
  ALTER COLUMN installed_part_number DROP NOT NULL,
  ALTER COLUMN verification_status SET DEFAULT 'pending',
  ALTER COLUMN approved SET DEFAULT false,
  ADD COLUMN component_id TEXT REFERENCES asset_components(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN reviewed_by TEXT,
  ADD COLUMN reviewed_at TIMESTAMP(3),
  ADD COLUMN review_note TEXT,
  ADD CONSTRAINT component_part_compat_status_check
    CHECK (verification_status IN ('pending', 'verified', 'rejected', 'simulated', 'provisional', 'unverified'));

UPDATE component_part_compatibilities SET
  review_note = 'Status lama: ' || verification_status || ', approved=' || approved::text || '. Perlu peninjauan per instance.',
  verification_status = 'pending', approved = false;

DROP INDEX component_part_compat_unique;
DROP INDEX component_part_compat_model_key_idx;
CREATE UNIQUE INDEX component_part_compatibilities_component_id_spare_part_id_key
  ON component_part_compatibilities(component_id, spare_part_id);
ALTER INDEX component_part_compat_part_idx RENAME TO component_part_compatibilities_spare_part_id_idx;

INSERT INTO component_part_compatibilities
  (id, component_id, spare_part_id, part_number, compatibility_spec, verification_status, source)
SELECT 'DEMO-COMPAT-' || c.id || '-' || old.spare_part_id, c.id, old.spare_part_id,
  old.part_number, old.compatibility_spec,
  CASE WHEN old.compatibility_spec @> '{"curated_demo":true}' THEN 'simulated' ELSE 'pending' END,
  old.source
FROM component_part_compatibilities old
JOIN pumps p ON p.is_demo AND p.model = old.pump_model
JOIN asset_components c ON c.pump_id = p.id AND c.ml_target = old.component_key
WHERE (old.compatibility_spec @> '{"curated_demo":true}' AND old.source = 'BOM Internal HPU (Kurasi Demo v2)')
   OR (old.spare_part_id = 'SP-006' AND old.id = 'COMPAT-' || p.model || '-pump-SP-006');

ALTER TABLE case_history
  ADD COLUMN component_id TEXT REFERENCES asset_components(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ALTER COLUMN verified SET DEFAULT false;

UPDATE case_history SET verified = false
WHERE verified AND (verified_by IS NULL OR verified_at IS NULL);

UPDATE case_history h SET component_id = c.id
FROM work_orders w
LEFT JOIN cases k ON k.id = w.case_id
JOIN asset_components c ON c.id = COALESCE(w.component_id, k.component_id) AND c.pump_id = w.pump_id
WHERE h.work_order_id = w.id AND h.pump_id = c.pump_id;

CREATE INDEX case_history_component_id_ts_idx ON case_history(component_id, ts DESC);

ALTER TABLE inventory_reservations
  ADD COLUMN component_id TEXT REFERENCES asset_components(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX inventory_reservations_component_id_idx ON inventory_reservations(component_id);
COMMIT;

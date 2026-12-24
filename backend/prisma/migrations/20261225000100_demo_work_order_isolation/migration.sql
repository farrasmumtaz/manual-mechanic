-- Satu work order aktif per judul dan per teknisi berlaku di dalam satu lingkup: data operasional, atau satu sesi demo.
-- Tanpa demo_session_id, persetujuan di satu sesi demo menggagalkan persetujuan yang sama di sesi lain.
DROP INDEX IF EXISTS one_active_order_per_title;
CREATE UNIQUE INDEX one_active_order_per_title ON work_orders(pump_id, title, COALESCE(demo_session_id, ''))
  WHERE status NOT IN ('selesai','dibatalkan');

DROP INDEX IF EXISTS one_active_order_per_technician;
CREATE UNIQUE INDEX one_active_order_per_technician ON work_orders(technician_id, COALESCE(demo_session_id, ''))
  WHERE status NOT IN ('selesai','dibatalkan') AND technician_id IS NOT NULL;

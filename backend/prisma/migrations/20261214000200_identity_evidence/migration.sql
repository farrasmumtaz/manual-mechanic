BEGIN;
ALTER TABLE pumps ADD COLUMN identity_evidence JSONB, ADD COLUMN public_evidence JSONB;
ALTER TABLE asset_components ADD COLUMN identity_evidence JSONB, ADD COLUMN public_evidence JSONB;
COMMIT;

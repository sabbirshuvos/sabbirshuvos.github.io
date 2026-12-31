-- Existing general tickets remain private to their owner and the front desk.
ALTER TABLE tickets ADD COLUMN vehicle_kind VARCHAR(10);
ALTER TABLE tickets ADD COLUMN assigned_id BIGINT;
ALTER TABLE tickets ADD COLUMN answered_id BIGINT;
ALTER TABLE tickets ADD COLUMN suggested_service INT;
ALTER TABLE tickets ADD COLUMN acknowledged BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tickets ADD CONSTRAINT fk_advice_assignee FOREIGN KEY (assigned_id) REFERENCES accounts(id);
ALTER TABLE tickets ADD CONSTRAINT fk_advice_author FOREIGN KEY (answered_id) REFERENCES accounts(id);
ALTER TABLE tickets ADD CONSTRAINT fk_advice_option FOREIGN KEY (suggested_service) REFERENCES services(id);

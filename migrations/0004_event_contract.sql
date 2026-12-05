-- Template analytics contract (owner-accounts.md): the conversion brief
-- reads shipsite_events by id prefix evt_, occurred_at, and a stored sid.
-- 0002 created the short table the custom receiver wrote. Additive columns
-- keep those rows; the receiver writes the contract columns from here on.
-- environment and project_id come from the Worker's deploy config, never
-- from the browser, so a preview visit is never stored as production.
ALTER TABLE shipsite_events ADD COLUMN occurred_at TEXT;
ALTER TABLE shipsite_events ADD COLUMN sid TEXT;
ALTER TABLE shipsite_events ADD COLUMN environment TEXT;
ALTER TABLE shipsite_events ADD COLUMN project_id TEXT;
UPDATE shipsite_events SET occurred_at = created_at WHERE occurred_at IS NULL;
CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at);

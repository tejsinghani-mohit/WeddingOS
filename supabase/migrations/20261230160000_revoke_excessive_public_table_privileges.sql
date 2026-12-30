-- Remove table-level privileges that bypass row-level security or are not
-- required by the WeddingOS browser client.
REVOKE TRUNCATE, REFERENCES, TRIGGER
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;

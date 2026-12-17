CREATE ROLE portfolio_auth NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD NULL;
CREATE SCHEMA portfolio_security;
REVOKE ALL ON SCHEMA portfolio_security FROM PUBLIC, anon, authenticated, service_role, portfolio_app, portfolio_admin;
CREATE TABLE portfolio_security.sessions (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  user_id uuid NOT NULL,
  encrypted_token bytea NOT NULL CHECK (octet_length(encrypted_token) > 28),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CHECK (last_seen_at >= created_at AND last_seen_at < expires_at),
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '8 hours')
);
CREATE INDEX sessions_expiry_idx ON portfolio_security.sessions (expires_at);
CREATE INDEX sessions_activity_idx ON portfolio_security.sessions (last_seen_at);
ALTER TABLE portfolio_security.sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON portfolio_security.sessions FROM PUBLIC, anon, authenticated, service_role, portfolio_app, portfolio_admin;
GRANT CONNECT ON DATABASE postgres TO portfolio_auth;
GRANT USAGE ON SCHEMA portfolio_security TO portfolio_auth;
GRANT SELECT, INSERT, DELETE ON portfolio_security.sessions TO portfolio_auth;
GRANT UPDATE (last_seen_at) ON portfolio_security.sessions TO portfolio_auth;
CREATE POLICY sessions_backend ON portfolio_security.sessions FOR ALL TO portfolio_auth USING (true) WITH CHECK (true);

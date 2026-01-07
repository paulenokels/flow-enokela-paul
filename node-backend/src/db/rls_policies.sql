-- Row Level Security Setup

CREATE SCHEMA IF NOT EXISTS app;
-- Create helper functions for RLS
CREATE OR REPLACE FUNCTION app.is_super_admin()
RETURNS boolean AS $$
BEGIN
  RETURN current_setting('app.is_super_admin', true) = 'true';
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app.current_user_id()
RETURNS integer AS $$
BEGIN
  RETURN current_setting('app.current_user_id', true);
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app.current_org_id()
RETURNS integer AS $$
BEGIN
  RETURN current_setting('app.current_org_id', true);
END;
$$ LANGUAGE plpgsql STABLE;

-- Enable Row Level Security on invoices table

DROP POLICY IF EXISTS invoices_tenant_isolation ON invoices;

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;


CREATE POLICY invoices_tenant_isolation ON invoices
  FOR ALL
  USING (
    app.is_super_admin() OR
    tenant_id::int = app.current_org_id()::int
  )
  WITH CHECK (
    app.is_super_admin() OR
    tenant_id::int = app.current_org_id()::int
  );

-- Enable Row Level Security on bank_transactions table

DROP POLICY IF EXISTS bank_transactions_tenant_isolation ON bank_transactions;
ALTER TABLE bank_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_transactions FORCE ROW LEVEL SECURITY;

CREATE POLICY bank_transactions_tenant_isolation ON bank_transactions
  FOR ALL
  USING (
    app.is_super_admin() OR
    tenant_id::int = app.current_org_id()::int
  )
  WITH CHECK (
    app.is_super_admin() OR
    tenant_id::int = app.current_org_id()::int
  );

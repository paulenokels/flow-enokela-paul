# Row Level Security (RLS) Implementation

This document describes the Row Level Security implementation for the NestJS application.

## Overview

RLS is implemented at the PostgreSQL database level to ensure data isolation between tenants. The implementation includes:

1. **RLS Interceptor**: Sets PostgreSQL session variables on every request
2. **RLS Policies**: Database-level policies that filter data based on tenant context
3. **Super Admin Bypass**: Super admins can bypass RLS to access all data

## Components

### 1. RLS Interceptor (`src/interceptors/rls.interceptor.ts`)

The interceptor extracts user/tenant context from request headers and sets PostgreSQL session variables:

- `app.current_user_id`: Current user ID
- `app.current_org_id`: Current organization/tenant ID
- `app.is_super_admin`: Whether the user is a super admin

**Headers:**

- `x-user-id`: User ID
- `x-org-id`: Organization/Tenant ID
- `x-is-super-admin`: "true" if super admin

### 2. RLS Policies (`drizzle/rls_policies.sql`)

PostgreSQL functions and policies:

- `app.is_super_admin()`: Checks if current user is super admin
- `app.current_user_id()`: Gets current user ID
- `app.current_org_id()`: Gets current organization ID
- `invoices_tenant_isolation`: RLS policy on invoices table

### 3. Database Client (`src/db/db.client.ts`)

Exports the PostgreSQL connection pool for raw SQL queries and RLS variable management.

## Setup

1. **Run the RLS setup script:**

   ```bash
   npx ts-node src/db/setup-rls.ts
   ```

   Or import and call `setupRls()` in your application initialization code.

2. **The interceptor is automatically registered** in `app.module.ts` as a global interceptor.

### RLS Policies Location

RLS policies are now defined in the respective schema files using Drizzle ORM:

- `src/db/schemas/rls-utils.ts` - Helper functions for RLS
- `src/db/schemas/invoices.schema.ts` - `setupInvoicesRls`
- `src/db/schemas/banktransactions.schema.ts` - `setupBankTransactionsRls`
- `src/db/schemas/matchedCandidates.schema.ts` - `setupMatchedCandidatesRls`
- `src/db/schemas/rls-setup.ts` - Main setup function that runs all policies

## Usage

### Setting Context via Headers

```bash
# Regular user
curl -H "x-org-id: 1" http://localhost:3000/tenants/1/invoices

# Super admin
curl -H "x-org-id: 1" -H "x-is-super-admin: true" http://localhost:3000/tenants/1/invoices
```

### Testing RLS

Run the e2e tests:

```bash
npm run test:e2e -- rls.e2e-spec.ts
```

## Important Notes

⚠️ **Connection Pooling Limitation**: With connection pooling, each query might use a different connection. The current implementation sets variables on a connection, but for production use, consider:

1. **Transaction-based approach**: Wrap requests in transactions that set variables
2. **Connection-scoped queries**: Use a dedicated connection per request
3. **Custom pool configuration**: Set variables when connections are checked out

The tests verify RLS works correctly when variables are properly set on the database connection.

## RLS Policy Logic

The `invoices_tenant_isolation` policy allows access if:

- User is a super admin (`app.is_super_admin() = true`), OR
- Invoice's `tenant_id` matches `app.current_org_id()`

This ensures tenants can only see their own data, while super admins can see everything.

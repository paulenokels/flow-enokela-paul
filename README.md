# Flow - Invoice Reconciliation System

A multi-backend system for invoice reconciliation with Node.js (NestJS) and Python (Strawberry GraphQL) backends.

## Prerequisites

- **Node.js** (v18 or higher)
- **Python** (v3.13 or higher)
- **PostgreSQL** (v12 or higher)
- **Yarn** or **npm**
- **npx**
- **pip** (Python package manager)

## Environment Setup

## Running the Node.js Backend

### 1. Install Dependencies

Open terminal and

```bash
cd node-backend
```

## Database Configuration

Both backends require a PostgreSQL database. Set up your database connection string:

Rename `env-example` file in `node-backend/` to `.env` and input your values

If using yarn

```bash
yarn start:app:yarn
```

If using npm

```bash
yarn start:app:npm
```

This installs packages, generate and run migrations and start the app.

The Node.js backend will be available at:

- **GraphQL Playground**: http://localhost:3000/graphql
- **REST API**: http://localhost:3000

## Running the Python Backend

Open another terminal

### 1. Install Dependencies

```bash
cd python-backend
```

### Database Configuration

Both backends require a PostgreSQL database. Set up your database connection string:

Rename `env-example` file in `python-backend/` to `.env` and input your values

# Create virtual environment (recommended)

```bash
python -m venv venv
```

# Active virtual environment

```bash
source venv/bin/activate
```

### 2. Start the Development Server

```bash
# Run the main script (installs package and starts server)
python src/main.py
```

The Python backend will be available at:

- **GraphQL Playground**: http://localhost:8000/graphql

## Reconcilliation Algorithm

The `MatcherScorer.score_pair()` method (`python-backend/src/services/scorer.py`) computes a heuristic match score (0-100) between an invoice and a bank transaction using three weighted components:

### Reconcilliation Components

1. **Amount Matching** (up to 60 points, configurable via `AMOUNT_MATCH_SCORE`)

   - Exact match: Full points (60)
   - Within tolerance (`AMOUNT_MATCH_TOLERANCE`, default ±5): Linear decay from full points to 0
   - Outside tolerance: 0 points

2. **Date Proximity** (up to 20 points, configurable via `DATE_MATCH_SCORE`)

   - Within ±3 days: Full points (20)
   - Between 3-7 days (`DATE_MATCH_WINDOW`, default 7): Linear decay
   - Beyond window: 0 points

3. **Description Similarity** (up to 20 points, configurable via `DESCRIPTION_MATCH_SCORE`)
   - Uses Jaccard similarity (token overlap ratio)
   - Calculated as: `(overlapping_tokens / total_unique_tokens) * max_score`

### Configuration

All reconcilliation parameters can be configured via environment variables:

- `AMOUNT_MATCH_SCORE` (default: 60) - Maximum points for amount matching
- `AMOUNT_MATCH_TOLERANCE` (default: 5) - Amount difference tolerance
- `DATE_MATCH_SCORE` (default: 20) - Maximum points for date matching
- `DATE_MATCH_WINDOW` (default: 7) - Maximum days for date matching
- `DESCRIPTION_MATCH_SCORE` (default: 20) - Maximum points for description matching
- `CANDIDATE_MATCH_THRESHOLD` (default: 50) - Minimum score to consider a match

## Idempotency Implementation

The system implements idempotency for bank transaction imports to ensure safe retries and prevent duplicate processing. This is critical for handling network failures, timeouts, and client retries.

### How It Works

The idempotency mechanism uses a database-backed approach with request payload hashing:

1. **Idempotency Key**: Each import request must include a unique `idempotency-key` (REST) or `idempotencyKey` (GraphQL) header/parameter
2. **Request Hashing**: The request payload is hashed using SHA-256 to detect payload changes
3. **State Tracking**: Idempotency records are stored in the `idempotency_keys` table with status tracking

### Flow Diagram

```
1. Client sends request with idempotency-key
   ↓
2. IdempotencyService.begin():
   - Hash the request payload (SHA-256)
   - Check if key exists in database
   ↓
3. If key exists:
   ├─ Status = COMPLETED → Return cached response
   ├─ Status = IN_PROGRESS → Throw ConflictException (prevent concurrent requests)
   └─ Payload hash differs → Throw ConflictException (key reused with different data)
   ↓
4. If key doesn't exist:
   - Create new record with status = IN_PROGRESS
   ↓
5. Process request (insert transactions)
   ↓
6. Update idempotency record:
   - Set status = COMPLETED
   - Store response in JSONB field
```

### Implementation Details

The idempotency check happens at the start of a database transaction

This ensures atomicity: either the entire operation succeeds (including idempotency update) or it rolls back completely.

## Row Level Security (RLS) Implementation

Row Level Security is implemented at the PostgreSQL database level to ensure multi-tenant data isolation. This provides defense-in-depth security by enforcing tenant boundaries directly in the database, preventing data leakage even if application-level checks are bypassed.

### Architecture Overview

The RLS implementation consists of three main components:

1. **Database Policies** - PostgreSQL RLS policies that filter rows based on tenant context
2. **RLS Interceptor** - NestJS interceptor that extracts tenant context from requests
3. **Connection Pool Wrapper** - Automatically sets PostgreSQL session variables on every connection

### Database Layer

#### RLS Helper Functions

PostgreSQL functions in the `app` schema read session variables:

```sql
-- Check if current user is super admin
app.is_super_admin() → boolean

-- Get current user ID
app.current_user_id() → integer

-- Get current organization/tenant ID
app.current_org_id() → integer
```

These functions read from PostgreSQL session variables set by the application:

- `app.is_super_admin` - "true" or "false"
- `app.current_user_id` - User ID as string
- `app.current_org_id` - Tenant/Organization ID as string

#### RLS Policies

Policies are applied to `invoices` and `bank_transactions` tables:

### Application Layer

#### RLS Interceptor (`src/interceptors/rls.interceptor.ts`)

The interceptor extracts tenant context from requests and stores it in `AsyncLocalStorage`

**Context Extraction:**

- **REST API**: Extracts `tenantId` from URL parameters (`/tenants/:tenantId/...`)
- **GraphQL**: Extracts `tenantId` from GraphQL arguments
- **User Context**: Extracts from request user object (if authentication is implemented)

#### Connection Pool Wrapper (`src/db/db.client.ts`)

The PostgreSQL connection pool is wrapped to automatically set RLS variables on every connection:

**How It Works:**

1. Request arrives → Interceptor stores context in `AsyncLocalStorage`
2. Drizzle ORM checks out connection → Pool wrapper intercepts
3. Pool wrapper reads context from `AsyncLocalStorage`
4. Sets PostgreSQL session variables on the connection
5. All queries on that connection automatically respect RLS policies

### Setup

RLS policies are automatically applied when running migrations

## Testing

Both backends include comprehensive test suites. Follow the instructions below to run tests.

### Node.js Backend Testing

#### Unit Tests

Unit tests test individual services and controllers in isolation with mocked dependencies.

````bash
cd node-backend

# Run all unit tests
npm test
# or
yarn test

#### End-to-End (E2E) Tests

E2E tests test the full application stack including database interactions and RLS enforcement.

```bash
cd node-backend

# Run all e2e tests
npm run test:e2e
# or
yarn test:e2e

````

### Python Backend Testing

#### Prerequisites

- Python 3.13 or higher
- Virtual environment activated (recommended)
- Dependencies installed: `pip install -e .`
- Database must be running (for integration tests)

#### Running Tests

```bash
# Run tests with verbose output
pytest -v

# Run specific test file
pytest tests/test_scoring.py
pytest tests/test_graphql_resolvers.py
```

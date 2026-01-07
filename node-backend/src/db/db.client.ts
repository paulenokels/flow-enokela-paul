import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, PoolClient } from 'pg';
import { AsyncLocalStorage } from 'async_hooks';
import * as schema from './schemas';

// RLS context stored per request using AsyncLocalStorage
export const rlsContext = new AsyncLocalStorage<{
  userId: number | null;
  orgId: number | null;
  isSuperAdmin: boolean;
}>();

// Create base pool
const basePool = new Pool({
  connectionString: process.env.DB_URL!,
});

// Store original connect method
const originalConnect = basePool.connect.bind(basePool);

// Override connect method to set RLS variables
basePool.connect = async function (
  callback?: (err: Error, client: PoolClient, done: () => void) => void,
): Promise<PoolClient | void> {
  if (callback) {
    // Callback style
    return originalConnect(
      (err: Error, client: PoolClient, done: () => void) => {
        if (err) {
          return callback(err, client, done);
        }

        const context = rlsContext.getStore();
        if (context) {
          // Set RLS variables synchronously via callback chain
          setRlsVariables(client, context)
            .then(() => callback(err, client, done))
            .catch((setErr) => callback(setErr as Error, client, done));
        } else {
          callback(err, client, done);
        }
      },
    );
  }

  // Promise style
  const client = await originalConnect();
  const context = rlsContext.getStore();

  if (context) {
    try {
      await setRlsVariables(client, context);
    } catch (error) {
      client.release();
      throw error;
    }
  }

  return client;
} as Pool['connect'];

// Helper function to set RLS variables on a client
async function setRlsVariables(
  client: PoolClient,
  context: {
    userId: number | null;
    orgId: number | null;
    isSuperAdmin: boolean;
  },
): Promise<void> {
  if (context.userId) {
    await client.query(`SET app.current_user_id = '${context.userId}'`);
  } else {
    await client.query(`SET app.current_user_id = ''`);
  }

  if (context.orgId) {
    await client.query(`SET app.current_org_id = '${context.orgId}'`);
  } else {
    await client.query(`SET app.current_org_id = ''`);
  }

  await client.query(
    `SET app.is_super_admin = ${context.isSuperAdmin ? 'true' : 'false'}`,
  );
}

// Export the modified pool
const pool = basePool;

// Create Drizzle instance with schema
const db = drizzle(pool, { schema });

export type DB = typeof db;

export { pool };

export default db;

#!/usr/bin/env ts-node
/**
 * Migration script that runs Drizzle migrations and then automatically
 * executes the RLS policies SQL file.
 *
 */

import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { readFileSync } from 'fs';
import { join } from 'path';
import { pool } from './db.client';
import db from './db.client';

async function main() {
  console.log('🔄 Running Drizzle migrations...');
  try {
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('✅ Migrations completed successfully\n');
  } catch (error) {
    console.error('❌ Migration error:', error);
    throw error;
  }

  console.log('🔒 Setting up Row Level Security policies...');
  try {
    // Read and execute RLS SQL file
    const rlsSqlPath = join(process.cwd(), 'src/db', 'rls_policies.sql');
    const rlsSql = readFileSync(rlsSqlPath, 'utf-8');

    // Execute SQL using raw client
    const client = await pool.connect();
    try {
      await client.query(rlsSql);
      console.log('✅ RLS policies set up successfully\n');
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('❌ RLS setup error:', error);
    throw error;
  }

  console.log('✨ All done!');
  await pool.end();
  process.exit(0);
}

main().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

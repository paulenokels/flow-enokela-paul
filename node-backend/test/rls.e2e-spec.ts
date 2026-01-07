import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { pool } from '../src/db/db.client';
import { invoicesTable } from '../src/db/schemas/invoices.schema';
import { tenantsTable } from '../src/db/schemas/tenants.schema';
import db from '../src/db/db.client';
import { eq, and, inArray } from 'drizzle-orm';
import { TestUserGuard } from './test-user.guard';

describe('Row Level Security (RLS) Tests', () => {
  let app: INestApplication;
  let tenant1Id: number;
  let tenant2Id: number;
  let invoice1Id: number;
  let invoice2Id: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // Add test guard to set request.user from headers
    // This guard runs before the RLS interceptor and sets request.user
    app.useGlobalGuards(new TestUserGuard());
    await app.init();

    // Create test tenants
    const [tenant1] = await db
      .insert(tenantsTable)
      .values({ name: 'Tenant 1' })
      .returning();
    tenant1Id = tenant1.id;

    const [tenant2] = await db
      .insert(tenantsTable)
      .values({ name: 'Tenant 2' })
      .returning();
    tenant2Id = tenant2.id;

    // Create test invoices for each tenant via controller (to respect RLS)
    const invoice1Response = await request(app.getHttpServer())
      .post(`/tenants/${tenant1Id}/invoices`)
      .send({
        amount: 100.0,
        currency: 'USD',
        invoiceNumber: 'INV-001',
      })
      .expect(201);

    expect(invoice1Response.body.success).toBe(true);
    invoice1Id = invoice1Response.body.data.id;

    const invoice2Response = await request(app.getHttpServer())
      .post(`/tenants/${tenant2Id}/invoices`)
      .send({
        amount: 200.0,
        currency: 'USD',
        invoiceNumber: 'INV-002',
      })
      .expect(201);

    expect(invoice2Response.body.success).toBe(true);
    invoice2Id = invoice2Response.body.data.id;
  });

  afterAll(async () => {
    // Cleanup test data
    // Use a direct database connection with super admin context to bypass RLS for cleanup
    const client = await pool.connect();
    try {
      await client.query(`SET app.current_org_id = 1`);
      // Set super admin context to bypass RLS for cleanup
      await client.query(`SET app.is_super_admin = 'true'`);

      // Delete invoices with super admin context
      await client.query(`DELETE FROM invoices WHERE id IN ($1, $2)`, [
        invoice1Id,
        invoice2Id,
      ]);

      // Delete tenants
      await client.query(`DELETE FROM tenants WHERE id IN ($1, $2)`, [
        tenant1Id,
        tenant2Id,
      ]);

      // Reset RLS context
      await client.query('RESET app.is_super_admin');
      await client.query('RESET app.current_org_id');
    } finally {
      client.release();
    }

    await app.close();
    await pool.end();
  });

  describe('RLS blocks cross-tenant access', () => {
    it('should only return invoices for tenant1 when tenant1 context is set', async () => {
      const response = await request(app.getHttpServer())
        .get(`/tenants/${tenant1Id}/invoices`)
        .expect(200);

      expect(response.body.success).toBe(true);
      const invoices = response.body.data;
      expect(invoices).toBeInstanceOf(Array);
      // Should only see tenant1's invoices
      expect(invoices.length).toBeGreaterThan(0);
      invoices.forEach((invoice: any) => {
        expect(invoice.tenantId).toBe(tenant1Id);
      });
      // Should contain the invoice we created
      const invoiceIds = invoices.map((inv: any) => inv.id);
      expect(invoiceIds).toContain(invoice1Id);
    });

    it('should only return invoices for tenant2 when tenant2 context is set', async () => {
      const response = await request(app.getHttpServer())
        .get(`/tenants/${tenant2Id}/invoices`)
        .expect(200);

      expect(response.body.success).toBe(true);
      const invoices = response.body.data;
      expect(invoices).toBeInstanceOf(Array);
      // Should only see tenant2's invoices
      expect(invoices.length).toBeGreaterThan(0);
      invoices.forEach((invoice: any) => {
        expect(invoice.tenantId).toBe(tenant2Id);
      });
      // Should contain the invoice we created
      const invoiceIds = invoices.map((inv: any) => inv.id);
      expect(invoiceIds).toContain(invoice2Id);
    });
  });

  describe('Super admin bypasses RLS', () => {
    it('should allow super admin to see all invoices', async () => {
      const response = await request(app.getHttpServer())
        .get(`/tenants/${tenant1Id}/invoices`)
        .set('x-is-super-admin', 'true')
        .expect(200);

      expect(response.body.success).toBe(true);
      const invoices = response.body.data;
      expect(invoices).toBeInstanceOf(Array);
      // Super admin should see invoices from both tenants
      const invoiceIds = invoices.map((inv: any) => inv.id);
      expect(invoiceIds).toContain(invoice1Id);
      expect(invoiceIds).toContain(invoice2Id);
    });
  });

  describe('RLS at database level', () => {
    it('should enforce RLS when querying directly with tenant context', async () => {
      const client = await pool.connect();
      try {
        // Set tenant1 context
        await client.query(`SET app.current_org_id = '${tenant1Id}'`);
        await client.query(`SET app.is_super_admin = 'false'`);

        // Query invoices - should only see tenant1's
        // Note: RLS policies will filter results at DB level
        const result = await client.query('SELECT id, tenant_id FROM invoices');
        const invoiceIds = result.rows.map((row: any) => row.id);
        const tenantIds = result.rows.map((row: any) => row.tenant_id);

        // Verify we only see tenant1's invoices
        expect(tenantIds.every((id: number) => id === tenant1Id)).toBe(true);
        expect(invoiceIds).toContain(invoice1Id);
        expect(invoiceIds).not.toContain(invoice2Id);
      } finally {
        await client.query('RESET app.current_org_id');
        await client.query('RESET app.is_super_admin');
        client.release();
      }
    });

    it('should allow super admin to bypass RLS at database level', async () => {
      const client = await pool.connect();
      try {
        await client.query(`SET app.current_org_id = '${tenant1Id}'`);
        await client.query(`SET app.is_super_admin = 'true'`);

        // Query invoices - should see all (RLS bypassed)
        const result = await client.query('SELECT id, tenant_id FROM invoices');
        const invoiceIds = result.rows.map((row: any) => row.id);

        // Super admin should see invoices from both tenants
        expect(invoiceIds).toContain(invoice1Id);
        expect(invoiceIds).toContain(invoice2Id);
      } finally {
        await client.query('RESET app.current_org_id');
        await client.query('RESET app.is_super_admin');
        client.release();
      }
    });

    it('should block tenant2 from seeing tenant1 invoices at DB level', async () => {
      const client = await pool.connect();
      try {
        // Set tenant2 context
        await client.query(`SET app.current_org_id = '${tenant2Id}'`);
        await client.query(`SET app.is_super_admin = 'false'`);

        // Query invoices - should only see tenant2's
        const result = await client.query('SELECT id, tenant_id FROM invoices');
        const invoiceIds = result.rows.map((row: any) => row.id);

        // Should not see tenant1's invoice
        expect(invoiceIds).not.toContain(invoice1Id);
        expect(invoiceIds).toContain(invoice2Id);
      } finally {
        await client.query('RESET app.current_org_id');
        await client.query('RESET app.is_super_admin');
        client.release();
      }
    });
  });
});

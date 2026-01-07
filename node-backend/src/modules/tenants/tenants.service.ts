import { Injectable } from '@nestjs/common';
import * as dbClient from 'src/db/db.client';
import { InjectDb } from 'src/db/db.provider';
import { tenantsTable } from 'src/db/schemas/tenants.schema';
import { CreateTenantDto } from './dtos/create-tenant.dto';

type Tenant = typeof tenantsTable.$inferSelect;

@Injectable()
export class TenantsService {
  constructor(@InjectDb() private readonly db: dbClient.DB) {}

  public async createTenant({ name }: CreateTenantDto): Promise<Tenant> {
    try {
      const [tenant] = await this.db
        .insert(tenantsTable)
        .values({ name })
        .returning();

      if (!tenant) {
        throw new Error('Failed to create tenant');
      }

      return tenant;
    } catch (error) {
      throw error;
    }
  }

  public async getTenants(): Promise<Tenant[]> {
    try {
      return await this.db.select().from(tenantsTable).execute();
    } catch (error) {
      throw error;
    }
  }
}

import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { TenantsService } from './tenants.service';
import { TenantModel } from './models/tenant.model';
import { CreateTenantInput } from './inputs/create-tenant.input';
import { SuccessResponse, ErrorResponse } from 'src/common/generic.response';

@Resolver(() => TenantModel)
export class TenantsResolver {
  constructor(private readonly tenantsService: TenantsService) {}

  @Query(() => [TenantModel], { name: 'tenants' })
  async tenants() {
    try {
      const result = await this.tenantsService.getTenants();
      return result;
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to fetch tenants');
    }
  }

  @Mutation(() => TenantModel)
  async createTenant(@Args('input') input: CreateTenantInput) {
    try {
      const result = await this.tenantsService.createTenant(input as any);
      return result;
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to create tenant');
    }
  }
}

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Observable } from 'rxjs';
import { rlsContext } from '../db/db.client';

export interface RequestWithUser {
  user?: {
    id?: number;
    orgId?: number;
    isSuperAdmin?: boolean;
  };
  params?: {
    tenantId?: string;
  };
}

export interface GraphQLArgs {
  tenantId: number;
}

/**
 * RLS Interceptor that sets PostgreSQL session variables on every request
 * Compatible with both REST and GraphQL requests.
 * Uses AsyncLocalStorage to propagate RLS context to all database connections
 * in the request lifecycle. This ensures Drizzle queries automatically get
 * connections with RLS variables set.
 */
@Injectable()
export class RlsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    // Check if this is a GraphQL request
    const contextType = context.getType<'http' | 'graphql'>();
    const isGraphQL = contextType === 'graphql';

    let userId: number | null = null;
    let orgId: number | null = null;
    let isSuperAdmin: boolean = false;

    const request = context.switchToHttp().getRequest<RequestWithUser>();

    if (isGraphQL) {
      // Extract from GraphQL context
      const gqlContext = GqlExecutionContext.create(context);
      const gqlArgs = gqlContext.getArgs<GraphQLArgs>();
      // Try multiple sources for GraphQL context
      orgId = Number(gqlArgs.tenantId) || null;
    } else {
      // Try request.user.orgId first, then fall back to URL params
      orgId =
        Number(request?.user?.orgId) ||
        Number(request.params?.tenantId) ||
        null;
    }
    userId = Number(request?.user?.id) || null;
    isSuperAdmin = request?.user?.isSuperAdmin === true || false;

    // Store RLS context in AsyncLocalStorage
    // This will be automatically available to all async operations in this request
    // The pool wrapper will read this and set variables on every connection
    return rlsContext.run(
      {
        userId,
        orgId,
        isSuperAdmin,
      },
      () => {
        // All database connections checked out during this request
        // will automatically have RLS variables set via the pool wrapper
        return next.handle();
      },
    );
  }
}

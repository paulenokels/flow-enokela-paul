import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';

/**
 * Test guard that sets request.user from headers for e2e tests
 * This allows tests to set user context via headers which are then
 * converted to request.user object for the RLS interceptor
 */
@Injectable()
export class TestUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    // Set user from headers if present (for testing)
    const orgIdHeader = request.headers['x-org-id'];
    const userIdHeader = request.headers['x-user-id'];
    const isSuperAdminHeader = request.headers['x-is-super-admin'];

    // Always set user object if any header is present
    if (orgIdHeader || userIdHeader || isSuperAdminHeader) {
      request.user = {
        // ...(request.user || {}),
        id: userIdHeader
          ? Number(Array.isArray(userIdHeader) ? userIdHeader[0] : userIdHeader)
          : request.user?.id,
        orgId: orgIdHeader
          ? Number(Array.isArray(orgIdHeader) ? orgIdHeader[0] : orgIdHeader)
          : request.user?.orgId,
        isSuperAdmin:
          isSuperAdminHeader === 'true' ||
          isSuperAdminHeader === true ||
          request.user?.isSuperAdmin === true,
      };
    }

    return true;
  }
}

import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';

export type RoleName = 'ADMIN' | 'MANAGER' | 'CASHIER' | 'KITCHEN_STAFF' | 'CUSTOMER';

/** Restrict a route to a set of role names. ANY of the listed roles passes. */
export const Roles = (...roles: RoleName[]): MethodDecorator & ClassDecorator => SetMetadata(ROLES_KEY, roles);

/** Require ALL of these permission keys to be present on the user's role. */
export const RequirePermissions = (
  ...permissions: string[]
): MethodDecorator & ClassDecorator => SetMetadata(PERMISSIONS_KEY, permissions);

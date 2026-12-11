import { AuthenticatedUser } from '../models/auth.models';

export const ADMIN_ONLY_ROLES: readonly string[] = ['Admin'];
export const WRITE_ROLES: readonly string[] = ['Admin', 'HR'];
export const MANAGEMENT_READ_ROLES: readonly string[] = ['Admin', 'HR', 'Manager'];
export const TEAM_LEAVE_ROLES: readonly string[] = ['Admin', 'Manager'];
export const TEAM_ATTENDANCE_ROLES: readonly string[] = TEAM_LEAVE_ROLES;
export const ALL_USER_ROLES: readonly string[] = ['Admin', 'HR', 'Manager', 'Employee'];
export type DashboardRole = 'Admin' | 'HR' | 'Manager' | 'Employee';

export function hasAnyRole(
  user: AuthenticatedUser | null,
  allowedRoles: readonly string[]
): boolean {
  if (!user?.roles || allowedRoles.length === 0) {
    return false;
  }

  return user.roles.some((role) => allowedRoles.includes(role));
}

export function hasWriteAccess(user: AuthenticatedUser | null): boolean {
  return hasAnyRole(user, WRITE_ROLES);
}

export function hasManagementAccess(user: AuthenticatedUser | null): boolean {
  return hasAnyRole(user, MANAGEMENT_READ_ROLES);
}

export function resolvePrimaryDashboardRole(
  user: AuthenticatedUser | null
): DashboardRole | null {
  if (!user?.roles?.length) {
    return null;
  }

  if (user.roles.includes('Admin')) {
    return 'Admin';
  }

  if (user.roles.includes('HR')) {
    return 'HR';
  }

  if (user.roles.includes('Manager')) {
    return 'Manager';
  }

  if (user.roles.includes('Employee')) {
    return 'Employee';
  }

  return null;
}

import { EmployeeStatus } from '../models/employee.models';

export function formatEmployeeStatus(status: EmployeeStatus): string {
  switch (status) {
    case 'OnLeave':
      return 'On Leave';
    default:
      return status;
  }
}

export function getStatusBadgeClass(status: EmployeeStatus): string {
  switch (status) {
    case 'Active':
      return 'badge-active';
    case 'Inactive':
      return 'badge-inactive';
    case 'OnLeave':
      return 'badge-on-leave';
    case 'Terminated':
      return 'badge-terminated';
  }
}

export function getInitials(fullName: string | null | undefined): string {
  if (!fullName) {
    return '?';
  }

  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

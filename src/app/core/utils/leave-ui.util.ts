import { AbstractControl, ValidationErrors } from '@angular/forms';
import { LeaveSortField, LeaveStatus, LeaveType } from '../models/leave.models';

export const LEAVE_SORT_FIELD_OPTIONS: ReadonlyArray<{ value: LeaveSortField; label: string }> = [
  { value: 'appliedAt', label: 'Applied Date' },
  { value: 'startDate', label: 'Start Date' },
  { value: 'endDate', label: 'End Date' },
  { value: 'totalDays', label: 'Total Days' },
  { value: 'status', label: 'Status' }
];

export function noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value as string | null | undefined;
  if (typeof value === 'string' && value.length > 0 && value.trim().length === 0) {
    return { whitespace: true };
  }

  return null;
}

export function formatLeaveType(type: LeaveType): string {
  switch (type) {
    case LeaveType.Annual:
      return 'Annual Leave';
    case LeaveType.Sick:
      return 'Sick Leave';
    case LeaveType.Casual:
      return 'Casual Leave';
    case LeaveType.Unpaid:
      return 'Unpaid Leave';
    case LeaveType.Other:
      return 'Other';
    default:
      return String(type);
  }
}

export function formatLeaveStatus(status: LeaveStatus): string {
  switch (status) {
    case LeaveStatus.Pending:
      return 'Pending';
    case LeaveStatus.Approved:
      return 'Approved';
    case LeaveStatus.Rejected:
      return 'Rejected';
    case LeaveStatus.Cancelled:
      return 'Cancelled';
    default:
      return String(status);
  }
}

export function getLeaveStatusBadgeClass(status: LeaveStatus): string {
  switch (status) {
    case LeaveStatus.Pending:
      return 'badge-on-leave';
    case LeaveStatus.Approved:
      return 'badge-active';
    case LeaveStatus.Rejected:
      return 'badge-terminated';
    case LeaveStatus.Cancelled:
      return 'badge-inactive';
  }
}

export function getUtcTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function calculateInclusiveCalendarDays(
  startDateIso: string | null | undefined,
  endDateIso: string | null | undefined
): number | null {
  if (!startDateIso || !endDateIso) {
    return null;
  }

  const startMs = Date.parse(`${startDateIso.slice(0, 10)}T00:00:00Z`);
  const endMs = Date.parse(`${endDateIso.slice(0, 10)}T00:00:00Z`);

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return null;
  }

  return Math.floor((endMs - startMs) / 86_400_000) + 1;
}

export function canCancelLeaveRequest(
  status: LeaveStatus,
  startDateIso: string
): boolean {
  if (status !== LeaveStatus.Pending || !startDateIso) {
    return false;
  }

  return startDateIso.slice(0, 10) > getUtcTodayIsoDate();
}

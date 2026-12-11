import {
  AttendanceResponse,
  AttendanceSortField,
  AttendanceStatus
} from '../models/attendance.models';

export const ATTENDANCE_TIME_ZONE = 'Asia/Kolkata';

export const ATTENDANCE_SORT_FIELD_OPTIONS: ReadonlyArray<{
  value: AttendanceSortField;
  label: string;
}> = [
  { value: 'attendanceDate', label: 'Attendance Date' },
  { value: 'checkInAt', label: 'Check-In Time' },
  { value: 'checkOutAt', label: 'Check-Out Time' },
  { value: 'totalWorkingMinutes', label: 'Working Hours' },
  { value: 'status', label: 'Status' },
  { value: 'createdAt', label: 'Created Date' },
  { value: 'employeeCode', label: 'Employee Code' }
];

export type TodayAttendanceState = 'NotCheckedIn' | 'CheckedIn' | 'CheckedOut';

export function getKolkataTodayIsoDate(referenceDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ATTENDANCE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(referenceDate);

  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';

  return `${year}-${month}-${day}`;
}

export function formatKolkataTodayHeading(referenceDate: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ATTENDANCE_TIME_ZONE,
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(referenceDate);
}

/**
 * AttendanceDate represents a calendar date already derived in Asia/Kolkata on the backend.
 * Parse the date portion in UTC so browser local offsets never shift the calendar day.
 */
export function formatAttendanceDate(dateValue: string | null | undefined): string {
  if (!dateValue) {
    return '—';
  }

  const datePart = dateValue.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return dateValue;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (Number.isNaN(utcDate.getTime())) {
    return dateValue;
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(utcDate);
}

/**
 * Normalizes backend UTC datetime2 strings (which may omit a trailing 'Z')
 * and formats them in Asia/Kolkata.
 */
export function formatKolkataTime(utcTimestamp: string | null | undefined): string {
  const parsed = parseUtcTimestamp(utcTimestamp);
  if (!parsed) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ATTENDANCE_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(parsed);
}

export function formatKolkataDateTime(utcTimestamp: string | null | undefined): string {
  const parsed = parseUtcTimestamp(utcTimestamp);
  if (!parsed) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ATTENDANCE_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(parsed);
}

export function formatWorkingDuration(totalMinutes: number | null | undefined): string {
  if (totalMinutes == null || !Number.isFinite(totalMinutes) || totalMinutes < 0) {
    return '—';
  }

  const wholeMinutes = Math.floor(totalMinutes);
  const hours = Math.floor(wholeMinutes / 60);
  const minutes = wholeMinutes % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }

  return `${hours}h ${minutes}m`;
}

export function formatAttendanceStatus(status: AttendanceStatus): string {
  switch (status) {
    case AttendanceStatus.Present:
      return 'Present';
    case AttendanceStatus.HalfDay:
      return 'Half Day';
    case AttendanceStatus.Absent:
      return 'Absent';
    default:
      return String(status);
  }
}

export function getAttendanceStatusBadgeClass(status: AttendanceStatus): string {
  switch (status) {
    case AttendanceStatus.Present:
      return 'badge-active';
    case AttendanceStatus.HalfDay:
      return 'badge-on-leave';
    case AttendanceStatus.Absent:
      return 'badge-terminated';
    default:
      return 'badge-inactive';
  }
}

export function resolveTodayAttendanceState(
  record: AttendanceResponse | null
): TodayAttendanceState {
  if (!record || !record.checkInAt) {
    return 'NotCheckedIn';
  }

  if (!record.checkOutAt) {
    return 'CheckedIn';
  }

  return 'CheckedOut';
}

export function formatTodayAttendanceState(state: TodayAttendanceState): string {
  switch (state) {
    case 'NotCheckedIn':
      return 'Not Checked In';
    case 'CheckedIn':
      return 'Checked In';
    case 'CheckedOut':
      return 'Checked Out';
  }
}

export function getTodayStateBadgeClass(state: TodayAttendanceState): string {
  switch (state) {
    case 'NotCheckedIn':
      return 'badge-inactive';
    case 'CheckedIn':
      return 'badge-on-leave';
    case 'CheckedOut':
      return 'badge-active';
  }
}

function parseUtcTimestamp(timestamp: string | null | undefined): Date | null {
  if (!timestamp?.trim()) {
    return null;
  }

  const trimmed = timestamp.trim();
  const hasOffset = /([zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed);
  const normalized = hasOffset ? trimmed : `${trimmed}Z`;
  const parsed = new Date(normalized);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

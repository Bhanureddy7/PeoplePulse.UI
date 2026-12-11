import { SortOrder } from './employee.models';

/**
 * Backend serializes enums as string names via JsonStringEnumConverter while
 * database values use the numeric constants mapped below.
 */
export enum AttendanceStatus {
  Present = 'Present',
  HalfDay = 'HalfDay',
  Absent = 'Absent'
}

export const ATTENDANCE_STATUS_NUMERIC_VALUES: Record<AttendanceStatus, number> = {
  [AttendanceStatus.Present]: 1,
  [AttendanceStatus.HalfDay]: 2,
  [AttendanceStatus.Absent]: 3
};

export const ATTENDANCE_STATUS_OPTIONS: ReadonlyArray<{ value: AttendanceStatus; label: string }> = [
  { value: AttendanceStatus.Present, label: 'Present' },
  { value: AttendanceStatus.HalfDay, label: 'Half Day' },
  { value: AttendanceStatus.Absent, label: 'Absent' }
];

export type AttendanceSortField =
  | 'attendanceDate'
  | 'checkInAt'
  | 'checkOutAt'
  | 'totalWorkingMinutes'
  | 'status'
  | 'createdAt'
  | 'employeeCode';

export interface CheckInRequest {
  remarks?: string | null;
}

export interface CheckOutRequest {
  remarks?: string | null;
}

export interface AttendanceResponse {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  designationTitle: string;
  attendanceDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  totalWorkingMinutes: number | null;
  status: AttendanceStatus;
  remarks: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface AttendanceQueryParameters {
  pageNumber?: number;
  pageSize?: number;
  status?: AttendanceStatus | null;
  fromDate?: string | null;
  toDate?: string | null;
  departmentId?: number | null;
  search?: string;
  sortBy?: AttendanceSortField;
  sortOrder?: SortOrder;
}

export interface AttendanceSummary {
  total: number;
  present: number;
  halfDay: number;
  absent: number;
  markedPresentForDate: number;
}

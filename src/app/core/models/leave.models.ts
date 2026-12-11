import { SortOrder } from './employee.models';

/**
 * Backend serializes enums as string names via JsonStringEnumConverter while
 * database values use the numeric constants mapped below.
 */
export enum LeaveType {
  Annual = 'Annual',
  Sick = 'Sick',
  Casual = 'Casual',
  Unpaid = 'Unpaid',
  Other = 'Other'
}

export enum LeaveStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected',
  Cancelled = 'Cancelled'
}

export const LEAVE_TYPE_NUMERIC_VALUES: Record<LeaveType, number> = {
  [LeaveType.Annual]: 1,
  [LeaveType.Sick]: 2,
  [LeaveType.Casual]: 3,
  [LeaveType.Unpaid]: 4,
  [LeaveType.Other]: 5
};

export const LEAVE_STATUS_NUMERIC_VALUES: Record<LeaveStatus, number> = {
  [LeaveStatus.Pending]: 1,
  [LeaveStatus.Approved]: 2,
  [LeaveStatus.Rejected]: 3,
  [LeaveStatus.Cancelled]: 4
};

export const LEAVE_TYPE_OPTIONS: ReadonlyArray<{ value: LeaveType; label: string }> = [
  { value: LeaveType.Annual, label: 'Annual Leave' },
  { value: LeaveType.Sick, label: 'Sick Leave' },
  { value: LeaveType.Casual, label: 'Casual Leave' },
  { value: LeaveType.Unpaid, label: 'Unpaid Leave' },
  { value: LeaveType.Other, label: 'Other' }
];

export const LEAVE_STATUS_OPTIONS: ReadonlyArray<{ value: LeaveStatus; label: string }> = [
  { value: LeaveStatus.Pending, label: 'Pending' },
  { value: LeaveStatus.Approved, label: 'Approved' },
  { value: LeaveStatus.Rejected, label: 'Rejected' },
  { value: LeaveStatus.Cancelled, label: 'Cancelled' }
];

export type LeaveSortField =
  | 'appliedAt'
  | 'startDate'
  | 'endDate'
  | 'totalDays'
  | 'status'
  | 'createdAt';

export interface ApplyLeaveRequest {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface ReviewLeaveRequest {
  reviewerComments?: string | null;
}

export interface LeaveRequestResponse {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  designationTitle: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  appliedAt: string;
  reviewedBy: number | null;
  reviewerName: string | null;
  reviewedAt: string | null;
  reviewerComments: string | null;
}

export interface LeaveQueryParameters {
  pageNumber?: number;
  pageSize?: number;
  status?: LeaveStatus | null;
  leaveType?: LeaveType | null;
  departmentId?: number | null;
  search?: string;
  fromDate?: string | null;
  toDate?: string | null;
  sortBy?: LeaveSortField;
  sortOrder?: SortOrder;
}

export interface LeaveSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  cancelled: number;
  activeOnLeave: number;
}

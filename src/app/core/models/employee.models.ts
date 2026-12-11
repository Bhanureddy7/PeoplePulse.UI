export type EmployeeStatus = 'Active' | 'Inactive' | 'OnLeave' | 'Terminated';

export const EMPLOYEE_STATUS_OPTIONS: ReadonlyArray<{ value: EmployeeStatus; label: string }> = [
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
  { value: 'OnLeave', label: 'On Leave' },
  { value: 'Terminated', label: 'Terminated' }
];

export type EmployeeSortField =
  | 'employeeCode'
  | 'firstName'
  | 'lastName'
  | 'dateOfJoining'
  | 'createdAt';

export type SortOrder = 'asc' | 'desc';

export interface Employee {
  id: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  dateOfJoining: string;
  status: EmployeeStatus;
  departmentId: number;
  departmentName: string | null;
  designationId: number;
  designationTitle: string | null;
  managerId: number | null;
  managerName: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateEmployeeRequest {
  employeeCode: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  dateOfJoining: string;
  status: EmployeeStatus;
  departmentId: number;
  designationId: number;
  managerId: number | null;
}

export type UpdateEmployeeRequest = CreateEmployeeRequest;

export interface EmployeeQueryParameters {
  search?: string;
  departmentId?: number | null;
  designationId?: number | null;
  status?: EmployeeStatus | null;
  sortBy?: EmployeeSortField;
  sortOrder?: SortOrder;
  pageNumber?: number;
  pageSize?: number;
}

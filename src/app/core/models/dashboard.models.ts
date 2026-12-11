import { EmployeeStatus } from './employee.models';

export interface DashboardSummary {
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  onLeaveEmployees: number;
  terminatedEmployees: number;
  newJoinersCount: number;
  totalDepartments: number;
  totalDesignations: number;
}

export interface DepartmentEmployeeCount {
  departmentId: number;
  departmentName: string;
  employeeCount: number;
}

export interface DesignationEmployeeCount {
  designationId: number;
  designationTitle: string;
  employeeCount: number;
}

export interface RecentEmployee {
  id: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  designationTitle: string;
  dateOfJoining: string;
}

export interface TeamMemberSummary {
  id: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  designationTitle: string;
  status: EmployeeStatus;
  dateOfJoining: string;
}

export interface ManagerDashboard {
  hasLinkedEmployee: boolean;
  teamSize: number;
  activeTeamMembers: number;
  onLeaveTeamMembers: number;
  inactiveTeamMembers: number;
  terminatedTeamMembers: number;
  teamMembers: TeamMemberSummary[];
  recentTeamJoiners: RecentEmployee[];
}

export interface EmployeeDashboard {
  hasLinkedEmployee: boolean;
  id: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  phoneNumber: string | null;
  departmentName: string;
  designationTitle: string;
  managerId: number | null;
  managerName: string | null;
  status: EmployeeStatus;
  dateOfJoining: string;
  dateOfBirth: string | null;
}

export interface DashboardOverview {
  summary: DashboardSummary;
  departmentSummary: DepartmentEmployeeCount[];
  designationSummary: DesignationEmployeeCount[];
  recentHires: RecentEmployee[];
}

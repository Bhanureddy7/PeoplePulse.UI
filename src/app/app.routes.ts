import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { mustChangePasswordGuard } from './core/guards/must-change-password.guard';
import { roleGuard } from './core/guards/role.guard';
import { selfOrManagementGuard } from './core/guards/self-or-management.guard';
import {
  ADMIN_ONLY_ROLES,
  ALL_USER_ROLES,
  MANAGEMENT_READ_ROLES,
  TEAM_ATTENDANCE_ROLES,
  TEAM_LEAVE_ROLES,
  WRITE_ROLES
} from './core/utils/role.util';
import { AppLayout } from './layout/app-layout/app-layout';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
    title: 'Sign In - Employee Management'
  },
  {
    path: '',
    component: AppLayout,
    canActivate: [authGuard],
    canActivateChild: [mustChangePasswordGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard/dashboard').then((m) => m.Dashboard),
        title: 'Dashboard - Employee Management'
      },
      {
        path: 'employees',
        loadComponent: () =>
          import('./features/employees/employee-list/employee-list').then((m) => m.EmployeeList),
        canActivate: [roleGuard],
        data: { roles: MANAGEMENT_READ_ROLES, fallbackRoute: '/dashboard' },
        title: 'Employees - Employee Management'
      },
      {
        path: 'employees/new',
        loadComponent: () =>
          import('./features/employees/employee-form/employee-form').then((m) => m.EmployeeForm),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/employees' },
        title: 'Add Employee - Employee Management'
      },
      {
        path: 'employees/:id',
        loadComponent: () =>
          import('./features/employees/employee-details/employee-details').then(
            (m) => m.EmployeeDetails
          ),
        canActivate: [selfOrManagementGuard],
        title: 'Employee Details - Employee Management'
      },
      {
        path: 'employees/:id/edit',
        loadComponent: () =>
          import('./features/employees/employee-form/employee-form').then((m) => m.EmployeeForm),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/employees' },
        title: 'Edit Employee - Employee Management'
      },
      {
        path: 'departments',
        loadComponent: () =>
          import('./features/departments/department-list/department-list').then(
            (m) => m.DepartmentList
          ),
        canActivate: [roleGuard],
        data: { roles: MANAGEMENT_READ_ROLES, fallbackRoute: '/dashboard' },
        title: 'Departments - Employee Management'
      },
      {
        path: 'departments/new',
        loadComponent: () =>
          import('./features/departments/department-form/department-form').then(
            (m) => m.DepartmentForm
          ),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/departments' },
        title: 'Add Department - Employee Management'
      },
      {
        path: 'departments/:id',
        loadComponent: () =>
          import('./features/departments/department-details/department-details').then(
            (m) => m.DepartmentDetails
          ),
        canActivate: [roleGuard],
        data: { roles: MANAGEMENT_READ_ROLES, fallbackRoute: '/dashboard' },
        title: 'Department Details - Employee Management'
      },
      {
        path: 'departments/:id/edit',
        loadComponent: () =>
          import('./features/departments/department-form/department-form').then(
            (m) => m.DepartmentForm
          ),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/departments' },
        title: 'Edit Department - Employee Management'
      },
      {
        path: 'designations',
        loadComponent: () =>
          import('./features/designations/designation-list/designation-list').then(
            (m) => m.DesignationList
          ),
        canActivate: [roleGuard],
        data: { roles: MANAGEMENT_READ_ROLES, fallbackRoute: '/dashboard' },
        title: 'Designations - Employee Management'
      },
      {
        path: 'designations/new',
        loadComponent: () =>
          import('./features/designations/designation-form/designation-form').then(
            (m) => m.DesignationForm
          ),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/designations' },
        title: 'Add Designation - Employee Management'
      },
      {
        path: 'designations/:id',
        loadComponent: () =>
          import('./features/designations/designation-details/designation-details').then(
            (m) => m.DesignationDetails
          ),
        canActivate: [roleGuard],
        data: { roles: MANAGEMENT_READ_ROLES, fallbackRoute: '/dashboard' },
        title: 'Designation Details - Employee Management'
      },
      {
        path: 'designations/:id/edit',
        loadComponent: () =>
          import('./features/designations/designation-form/designation-form').then(
            (m) => m.DesignationForm
          ),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/designations' },
        title: 'Edit Designation - Employee Management'
      },
      {
        path: 'leaves/my',
        loadComponent: () =>
          import('./features/leaves/my-leaves/my-leaves').then((m) => m.MyLeaves),
        canActivate: [roleGuard],
        data: { roles: ALL_USER_ROLES, fallbackRoute: '/dashboard' },
        title: 'My Leaves - Employee Management'
      },
      {
        path: 'leaves/team',
        loadComponent: () =>
          import('./features/leaves/team-leaves/team-leaves').then((m) => m.TeamLeaves),
        canActivate: [roleGuard],
        data: { roles: TEAM_LEAVE_ROLES, fallbackRoute: '/dashboard' },
        title: 'Team Leaves - Employee Management'
      },
      {
        path: 'leaves/all',
        loadComponent: () =>
          import('./features/leaves/all-leaves/all-leaves').then((m) => m.AllLeaves),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/dashboard' },
        title: 'All Leaves - Employee Management'
      },
      {
        path: 'attendance/my',
        loadComponent: () =>
          import('./features/attendance/my-attendance/my-attendance').then(
            (m) => m.MyAttendanceComponent
          ),
        canActivate: [roleGuard],
        data: { roles: ALL_USER_ROLES, fallbackRoute: '/dashboard' },
        title: 'My Attendance - Employee Management'
      },
      {
        path: 'attendance/team',
        loadComponent: () =>
          import('./features/attendance/team-attendance/team-attendance').then(
            (m) => m.TeamAttendanceComponent
          ),
        canActivate: [roleGuard],
        data: { roles: TEAM_ATTENDANCE_ROLES, fallbackRoute: '/dashboard' },
        title: 'Team Attendance - Employee Management'
      },
      {
        path: 'attendance/all',
        loadComponent: () =>
          import('./features/attendance/all-attendance/all-attendance').then(
            (m) => m.AllAttendanceComponent
          ),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/dashboard' },
        title: 'All Attendance - Employee Management'
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/users/user-list/user-list').then((m) => m.UserListComponent),
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY_ROLES, fallbackRoute: '/dashboard' },
        title: 'User Management - Employee Management'
      },
      {
        path: 'users/new',
        loadComponent: () =>
          import('./features/users/user-form/user-form').then((m) => m.UserFormComponent),
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY_ROLES, fallbackRoute: '/users' },
        title: 'Create User - Employee Management'
      },
      {
        path: 'users/:id/edit',
        loadComponent: () =>
          import('./features/users/user-form/user-form').then((m) => m.UserFormComponent),
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY_ROLES, fallbackRoute: '/users' },
        title: 'Edit User - Employee Management'
      },
      {
        path: 'payroll',
        loadComponent: () => import('./features/payroll/payroll-management/payroll-management').then((m) => m.PayrollManagementComponent),
        canActivate: [roleGuard],
        data: { roles: WRITE_ROLES, fallbackRoute: '/dashboard' },
        title: 'Payroll Management - Employee Management'
      },
      {
        path: 'my-payslips',
        loadComponent: () => import('./features/payroll/my-payslips/my-payslips').then((m) => m.MyPayslipsComponent),
        title: 'My Payslips - Employee Management'
      },
      {
        path: 'audit-logs',
        loadComponent: () => import('./features/audit-logs/audit-logs/audit-logs').then((m) => m.AuditLogsComponent),
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY_ROLES, fallbackRoute: '/dashboard' },
        title: 'Audit Logs - Employee Management'
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings').then((m) => m.Settings),
        title: 'Settings - Employee Management'
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];

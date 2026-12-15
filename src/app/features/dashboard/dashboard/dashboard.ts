import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, map, switchMap } from 'rxjs';
import {
  DashboardOverview,
  DashboardSummary,
  DepartmentEmployeeCount,
  DesignationEmployeeCount,
  EmployeeDashboard as EmployeeDashboardData,
  ManagerDashboard as ManagerDashboardData,
  RecentEmployee
} from '../../../core/models/dashboard.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import { DashboardRole, resolvePrimaryDashboardRole } from '../../../core/utils/role.util';
import { AdminDashboard } from '../components/admin-dashboard/admin-dashboard';
import { EmployeeDashboard } from '../components/employee-dashboard/employee-dashboard';
import { HrDashboard } from '../components/hr-dashboard/hr-dashboard';
import { ManagerDashboard } from '../components/manager-dashboard/manager-dashboard';
import { HolidaysAnnouncementsComponent } from '../components/holidays-announcements/holidays-announcements';

type DashboardLoadResult =
  | { kind: 'overview'; data: DashboardOverview }
  | { kind: 'manager'; data: ManagerDashboardData }
  | { kind: 'employee'; data: EmployeeDashboardData };

@Component({
  selector: 'app-dashboard',
  imports: [AdminDashboard, HrDashboard, ManagerDashboard, EmployeeDashboard, HolidaysAnnouncementsComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadTrigger$ = new Subject<void>();

  protected readonly dashboardRole = computed<DashboardRole | null>(() =>
    resolvePrimaryDashboardRole(this.authService.currentUser())
  );

  protected readonly displayName = computed(() => {
    if (this.dashboardRole() === 'Employee') {
      const employeeData = this.employeeDashboard();
      if (employeeData?.hasLinkedEmployee && employeeData.firstName.trim()) {
        return employeeData.firstName.trim();
      }
    }

    const username = this.authService.currentUser()?.username?.trim();
    if (username) {
      return username;
    }

    return this.dashboardRole() ?? 'User';
  });

  protected readonly pageSubtitle = computed(() => {
    switch (this.dashboardRole()) {
      case 'Admin':
        return "Here's an overview of your organization";
      case 'HR':
        return 'Manage your workforce efficiently';
      case 'Manager':
        return "Here's your team overview";
      case 'Employee':
        return 'Your profile, assignment and workplace information';
      default:
        return 'Role-based workspace overview';
    }
  });

  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly departmentSummary = signal<DepartmentEmployeeCount[]>([]);
  protected readonly designationSummary = signal<DesignationEmployeeCount[]>([]);
  protected readonly recentHires = signal<RecentEmployee[]>([]);
  protected readonly managerDashboard = signal<ManagerDashboardData | null>(null);
  protected readonly employeeDashboard = signal<EmployeeDashboardData | null>(null);

  protected readonly hasLoadedData = computed(() => {
    switch (this.dashboardRole()) {
      case 'Manager':
        return this.managerDashboard() !== null;
      case 'Employee':
        return this.employeeDashboard() !== null;
      default:
        return this.summary() !== null;
    }
  });

  ngOnInit(): void {
    this.reloadTrigger$
      .pipe(
        switchMap(() => {
          const role = this.dashboardRole();
          if (!role) {
            this.resetAllData();
            this.isLoading.set(false);
            this.errorMessage.set('Your account does not have an assigned dashboard role.');
            return EMPTY;
          }

          this.isLoading.set(true);
          this.errorMessage.set(null);

          if (role === 'Manager') {
            return this.dashboardService.getManagerDashboard(5).pipe(
              map((data): DashboardLoadResult => ({ kind: 'manager', data })),
              catchError((error: HttpErrorResponse) =>
                this.handleLoadError(error, 'Failed to load manager dashboard data. Please try again.')
              )
            );
          }

          if (role === 'Employee') {
            return this.dashboardService.getEmployeeDashboard().pipe(
              map((data): DashboardLoadResult => ({ kind: 'employee', data })),
              catchError((error: HttpErrorResponse) =>
                this.handleLoadError(error, 'Failed to load employee dashboard data. Please try again.')
              )
            );
          }

          return this.dashboardService.getDashboardOverview(5).pipe(
            map((data): DashboardLoadResult => ({ kind: 'overview', data })),
            catchError((error: HttpErrorResponse) =>
              this.handleLoadError(error, 'Failed to load dashboard data. Please try again.')
            )
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        if (result.kind === 'manager') {
          this.managerDashboard.set(result.data);
          this.clearCompanyOverviewData();
          this.employeeDashboard.set(null);
        } else if (result.kind === 'employee') {
          this.employeeDashboard.set(result.data);
          this.clearCompanyOverviewData();
          this.managerDashboard.set(null);
        } else {
          this.summary.set(result.data.summary);
          this.departmentSummary.set(result.data.departmentSummary);
          this.designationSummary.set(result.data.designationSummary);
          this.recentHires.set(result.data.recentHires);
          this.managerDashboard.set(null);
          this.employeeDashboard.set(null);
        }

        this.isLoading.set(false);
      });

    this.loadDashboard();
  }

  protected loadDashboard(): void {
    this.reloadTrigger$.next();
  }

  private handleLoadError(error: HttpErrorResponse, fallbackMessage: string) {
    this.isLoading.set(false);
    this.errorMessage.set(extractApiErrorMessage(error, fallbackMessage));
    return EMPTY;
  }

  private clearCompanyOverviewData(): void {
    this.summary.set(null);
    this.departmentSummary.set([]);
    this.designationSummary.set([]);
    this.recentHires.set([]);
  }

  private resetAllData(): void {
    this.clearCompanyOverviewData();
    this.managerDashboard.set(null);
    this.employeeDashboard.set(null);
  }
}
